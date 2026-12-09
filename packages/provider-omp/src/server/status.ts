import { ProviderDriverKind, type ServerProviderModel } from "@t3tools/contracts";
import {
  brokenVersionDetail,
  noCompatibilityPolicy,
  type ProviderCompatibilityLookup,
} from "@t3tools/provider-core/server/compatibility";
import {
  buildServerProvider,
  isCommandMissingCause,
  parseCliVersionResult,
  providerModelsFromSettings,
  providerProbeEnvironment,
  resolveProviderProbeTimeoutMs,
  spawnAndCollect,
  type ProviderProbeResult,
} from "@t3tools/provider-core/server/snapshotProbe";
import { createModelCapabilities } from "@t3tools/shared/model";
import { resolveSpawnCommand } from "@t3tools/shared/shell";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as ChildProcess from "effect/process/ChildProcess";

import type { OmpSettings } from "../settings.ts";
import {
  OMP_DEFAULT_MODEL,
  OMP_RUNTIME_MODES,
  OMP_THINKING_LEVELS,
  resolveOmpLaunchArgs,
} from "./launch.ts";

export const OMP_DRIVER_KIND = ProviderDriverKind.make("omp");
const presentation = {
  displayName: "OMP",
  showInteractionModeToggle: false,
  supportedRuntimeModes: OMP_RUNTIME_MODES,
  supportsConversationRollback: false,
};

const emptyCapabilities = createModelCapabilities({ optionDescriptors: [] });
const defaultModel: ServerProviderModel = {
  slug: OMP_DEFAULT_MODEL,
  name: "Default",
  isCustom: false,
  capabilities: emptyCapabilities,
  supportsTextGeneration: false,
};

const decodeCatalog = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      models: Schema.Array(Schema.Unknown),
    }),
  ),
);

export function parseOmpModelCatalog(stdout: string) {
  return Option.map(decodeCatalog(stdout), ({ models }) =>
    models.flatMap((row): ServerProviderModel[] => {
      if (
        !Predicate.isObject(row) ||
        typeof row.selector !== "string" ||
        !row.selector.trim() ||
        typeof row.provider !== "string"
      )
        return [];
      const available: ReadonlyArray<unknown> = Array.isArray(row.thinking) ? row.thinking : [];
      const choices = OMP_THINKING_LEVELS.filter(
        (level) =>
          available.includes(level) ||
          (available.length > 0 && (level === "off" || level === "auto")),
      );
      return [
        {
          slug: row.selector,
          name: typeof row.name === "string" && row.name.trim() ? row.name : row.selector,
          isCustom: false,
          subProvider: row.provider,
          capabilities: createModelCapabilities({
            optionDescriptors:
              choices.length === 0
                ? []
                : [
                    {
                      id: "thinking",
                      label: "Thinking",
                      type: "select",
                      options: choices.map((id) => ({
                        id,
                        label: id === "xhigh" ? "Extra High" : id[0]!.toUpperCase() + id.slice(1),
                      })),
                    },
                  ],
          }),
          supportsTextGeneration: false,
        },
      ];
    }),
  );
}

const snapshot = (
  settings: OmpSettings,
  checkedAt: string,
  probe: ProviderProbeResult,
  models: ReadonlyArray<ServerProviderModel> = [],
) => ({
  ...buildServerProvider({
    presentation,
    enabled: settings.enabled,
    checkedAt,
    probe,
    models: providerModelsFromSettings(
      [defaultModel, ...models],
      settings.customModels,
      emptyCapabilities,
    ),
  }),
  supportsTextGeneration: false,
});

export const initialOmpProviderSnapshot = Effect.fn("OmpStatus.initial")(function* (
  settings: OmpSettings,
) {
  return snapshot(settings, DateTime.formatIso(yield* DateTime.now), {
    installed: settings.enabled,
    version: null,
    status: "warning",
    auth: { status: "unknown" },
    message: settings.enabled
      ? "Checking OMP CLI availability..."
      : "OMP is disabled in T3 Code settings.",
  });
});

export const checkOmpProviderStatus = Effect.fn("OmpStatus.check")(function* (
  settings: OmpSettings,
  environment: NodeJS.ProcessEnv,
  cwd: string,
  compatibility: ProviderCompatibilityLookup = noCompatibilityPolicy,
) {
  if (!settings.enabled) return yield* initialOmpProviderSnapshot(settings);
  const checkedAt = DateTime.formatIso(yield* DateTime.now);
  const env = providerProbeEnvironment(environment);
  const command = settings.binaryPath || "omp";
  const run = (args: ReadonlyArray<string>) =>
    resolveSpawnCommand(command, [...args], { env }).pipe(
      Effect.flatMap((resolved) =>
        spawnAndCollect(
          command,
          ChildProcess.make(resolved.command, resolved.args, {
            cwd,
            env,
            extendEnv: false,
            shell: resolved.shell,
          }),
        ),
      ),
      Effect.timeoutOption(resolveProviderProbeTimeoutMs("omp", 8_000, environment)),
      Effect.result,
    );

  const versionOutput = yield* run(["--version"]);
  if (Result.isFailure(versionOutput)) {
    const missing = isCommandMissingCause(versionOutput.failure);
    return snapshot(settings, checkedAt, {
      installed: !missing,
      version: null,
      status: "error",
      auth: { status: "unknown" },
      message: missing
        ? "OMP CLI is missing. Install Oh My Pi or set its binary path in T3 Code."
        : "Failed to execute the OMP CLI health check.",
    });
  }
  const result = Option.getOrUndefined(versionOutput.success);
  const version = result ? parseCliVersionResult(result) : null;
  if (!result || result.code !== 0 || version === null) {
    return snapshot(settings, checkedAt, {
      installed: true,
      version,
      status: "error",
      auth: { status: "unknown" },
      message: "Could not read the OMP CLI version.",
    });
  }
  const broken = brokenVersionDetail({
    name: "OMP",
    version,
    advisory: yield* compatibility(OMP_DRIVER_KIND, version),
  });
  const launchArgs = resolveOmpLaunchArgs(settings.launchArgs);
  if (broken !== undefined || launchArgs === null) {
    return snapshot(settings, checkedAt, {
      installed: true,
      version,
      status: "error",
      auth: { status: "unknown" },
      message: broken ?? "OMP launch arguments contain an unsupported option or missing value.",
    });
  }
  // Only pass inventory options. Session flags, extensions and hooks belong to live launches.
  const inventoryArgs = launchArgs.filter(
    (arg) => arg.startsWith("--profile=") || arg.startsWith("--config="),
  );
  const catalogOutput = yield* run([
    ...inventoryArgs,
    "models",
    "ls",
    "--kind=chat",
    "--json",
    "--no-extensions",
  ]);
  const catalog = Result.isSuccess(catalogOutput)
    ? Option.getOrUndefined(catalogOutput.success)
    : undefined;
  const models =
    catalog?.code === 0 ? Option.getOrUndefined(parseOmpModelCatalog(catalog.stdout)) : undefined;
  return snapshot(
    settings,
    checkedAt,
    {
      installed: true,
      version,
      status: "ready",
      auth: { status: models?.length ? "authenticated" : "unknown" },
      ...(models === undefined
        ? { message: "OMP is available. Its passive model catalog could not be read." }
        : models.length === 0
          ? {
              message:
                "OMP reported no models. Run omp in a terminal to configure a provider, or use a custom model.",
            }
          : {}),
    },
    models,
  );
});
