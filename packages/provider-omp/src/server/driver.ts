import { TextGenerationError } from "@t3tools/contracts";
import {
  defaultProviderContinuationIdentity,
  type ProviderDriver,
  type ProviderInstance,
} from "@t3tools/provider-core/server/driver";
import { ProviderDriverError } from "@t3tools/provider-core/server/errors";
import { mergeProviderInstanceEnvironment } from "@t3tools/provider-core/server/instanceEnvironment";
import { makeManagedServerProvider } from "@t3tools/provider-core/server/managedProvider";
import { makeManualOnlyProviderMaintenanceCapabilities } from "@t3tools/provider-core/server/maintenanceResolver";
import { expandHomePath } from "@t3tools/provider-core/server/pathExpansion";
import * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import type { ServerProviderDraft } from "@t3tools/provider-core/server/snapshotProbe";
import {
  haveProviderSnapshotSettingsChanged,
  makeProviderSnapshotSettingsSource,
  type ProviderSnapshotSettings,
} from "@t3tools/provider-core/server/snapshotSettings";
import { fromRunner } from "@t3tools/provider-core/server/textGenerationOperations";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { OmpSettings } from "../settings.ts";
import { makeOmpAdapter } from "./adapter.ts";
import { checkOmpProviderStatus, initialOmpProviderSnapshot, OMP_DRIVER_KIND } from "./status.ts";

const decodeSettings = Schema.decodeSync(OmpSettings);
const textGeneration = fromRunner("OMP", (request) =>
  Effect.fail(
    new TextGenerationError({
      operation: request.operation,
      detail: "OMP does not provide application text generation.",
    }),
  ),
);

export type OmpDriverEnv =
  | Effect.Services<ReturnType<typeof makeOmpAdapter>>
  | ChildProcessSpawner.ChildProcessSpawner
  | FileSystem.FileSystem
  | Path.Path
  | ProviderHost.ProviderHost;

export const OmpDriver: ProviderDriver<OmpSettings, OmpDriverEnv> = {
  driverKind: OMP_DRIVER_KIND,
  metadata: { displayName: "OMP", supportsMultipleInstances: true },
  configSchema: OmpSettings,
  defaultConfig: () => decodeSettings({}),
  create: Effect.fn("OmpDriver.create")(function* ({
    instanceId,
    displayName,
    accentColor,
    enabled,
    environment,
    config,
  }) {
    const host = yield* ProviderHost.ProviderHost;
    const path = yield* Path.Path;
    const fs = yield* FileSystem.FileSystem;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const continuationIdentity = defaultProviderContinuationIdentity({
      driverKind: OMP_DRIVER_KIND,
      instanceId,
    });
    const settings = {
      ...config,
      enabled,
      binaryPath: expandHomePath(config.binaryPath, yield* HostProcess.HomeDirectory),
    };
    const env = yield* mergeProviderInstanceEnvironment(environment);
    const probeCwd = path.join(host.paths.providerStatusCacheDir, "omp-status-probe");
    const orchestrationAdapter = yield* makeOmpAdapter({ instanceId, settings, env });
    const source = yield* makeProviderSnapshotSettingsSource(settings);
    const stamp = (snapshot: ServerProviderDraft) => ({
      ...snapshot,
      instanceId,
      driver: OMP_DRIVER_KIND,
      ...(displayName ? { displayName } : {}),
      ...(accentColor ? { accentColor } : {}),
      continuation: { groupKey: continuationIdentity.continuationKey },
    });
    const maintenance = makeManualOnlyProviderMaintenanceCapabilities({
      provider: OMP_DRIVER_KIND,
      packageName: "@oh-my-pi/pi-coding-agent",
    });
    const snapshot = yield* makeManagedServerProvider<ProviderSnapshotSettings<OmpSettings>>({
      resolveMaintenance: () => Effect.succeed(maintenance),
      getSettings: source.getSettings,
      streamSettings: source.streamSettings,
      haveSettingsChanged: haveProviderSnapshotSettingsChanged,
      initialSnapshot: ({ provider }) =>
        initialOmpProviderSnapshot(provider).pipe(Effect.map(stamp)),
      checkProvider: fs
        .makeDirectory(probeCwd, { recursive: true })
        .pipe(
          Effect.ignore,
          Effect.andThen(checkOmpProviderStatus(settings, env, probeCwd, host.compatibility)),
          Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
          Effect.map(stamp),
        ),
    }).pipe(
      Effect.mapError(
        (cause) =>
          new ProviderDriverError({
            driver: OMP_DRIVER_KIND,
            instanceId,
            detail: "Failed to build the OMP provider snapshot.",
            cause,
          }),
      ),
    );
    return {
      instanceId,
      driverKind: OMP_DRIVER_KIND,
      displayName,
      accentColor,
      enabled,
      continuationIdentity,
      snapshot,
      orchestrationAdapter,
      textGeneration,
    } satisfies ProviderInstance;
  }),
};
