import {
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  type ModelSelection,
  type ServerProvider,
} from "@t3tools/contracts";
import type { ProviderInstance } from "@t3tools/provider-core/server/driver";
import { it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { expect } from "vite-plus/test";

import * as ProviderInstallationGate from "../provider/ProviderInstallationGate.ts";
import * as ProviderInstanceRegistry from "../provider/ProviderInstanceRegistry.ts";
import * as ServerSettings from "../serverSettings.ts";
import * as SourceControlProviderRegistry from "../sourceControl/SourceControlProviderRegistry.ts";
import * as TextGeneration from "./TextGeneration.ts";
import * as TextGenerators from "./TextGenerators.ts";

const codex = ProviderInstanceId.make("codex");
const claude = ProviderInstanceId.make("claudeAgent");
const projectId = ProjectId.make("project-a");
const modelIdentity = (selection: ModelSelection) => ({
  instanceId: selection.instanceId,
  model: selection.model,
});
const textModel: ModelSelection = { instanceId: codex, model: "gpt-text" };
const promptModel: ModelSelection = { instanceId: claude, model: "claude-haiku" };
const projectModel: ModelSelection = { instanceId: codex, model: "gpt-project" };

const snapshot = (instanceId: ProviderInstanceId, enabled: boolean): ServerProvider => ({
  instanceId,
  driver: ProviderDriverKind.make(instanceId === claude ? "claudeAgent" : "codex"),
  enabled,
  installed: true,
  status: enabled ? "ready" : "disabled",
  auth: { status: "authenticated" },
  version: null,
  checkedAt: "1970-01-01T00:00:00Z",
  models: [],
  slashCommands: [],
  skills: [],
});

const serviceWith = (
  calls: ModelSelection[],
  settings: Parameters<typeof ServerSettings.layerTest>[0],
) => {
  const instance = (instanceId: ProviderInstanceId, enabled: boolean): ProviderInstance => ({
    instanceId,
    driverKind: ProviderDriverKind.make(instanceId === claude ? "claudeAgent" : "codex"),
    continuationIdentity: {
      driverKind: ProviderDriverKind.make("codex"),
      continuationKey: instanceId,
    },
    displayName: undefined,
    enabled,
    snapshot: {
      getSnapshot: Effect.succeed(snapshot(instanceId, enabled)),
    } as ProviderInstance["snapshot"],
    orchestrationAdapter: {} as ProviderInstance["orchestrationAdapter"],
    textGeneration: TextGeneration.TextGeneration.of({
      generateCommitMessage: () => Effect.die("unused"),
      generatePrContent: () => Effect.die("unused"),
      generateBranchName: () => Effect.die("unused"),
      generateThreadTitle: () => Effect.die("unused"),
      generateReviewGuide: () => Effect.die("unused"),
      generateTranscriptionPostProcessing: () => Effect.die("unused"),
      optimizePrompt: (input) =>
        Effect.sync(() => {
          calls.push(input.modelSelection!);
          return {
            optimizedPrompt: "Ship the login fix.",
            summary: "Named the outcome.",
            improvements: ["Named the outcome"],
          };
        }),
      predictPrompt: (input) =>
        Effect.sync(() => {
          calls.push(input.modelSelection!);
          return { suggestions: [{ label: "Tests", prompt: "Add a login test." }] };
        }),
    }),
  });
  return TextGeneration.make.pipe(
    Effect.provide(
      Layer.mergeAll(
        Layer.mock(ProviderInstanceRegistry.ProviderInstanceRegistry)({
          listInstances: Effect.succeed([instance(codex, true), instance(claude, true)]),
          getInstance: (id) =>
            Effect.succeed(
              id === claude
                ? instance(claude, true)
                : id === codex
                  ? instance(codex, true)
                  : undefined,
            ),
        }),
        ServerSettings.layerTest({
          textGenerationModelSelection: textModel,
          ...settings,
        }),
        Layer.mock(TextGenerators.TextGenerators)({ runner: () => Effect.undefined }),
        Layer.mock(SourceControlProviderRegistry.SourceControlProviderRegistry)({
          resolveLink: () => Effect.die("unused"),
        }),
        ProviderInstallationGate.layer,
      ),
    ),
  );
};

it.effect("optimizePrompt uses the text generation model when no prompt model is set", () =>
  Effect.gen(function* () {
    const calls: ModelSelection[] = [];
    const service = yield* serviceWith(calls, { promptOptimizationModelSelection: null });
    const result = yield* service.optimizePrompt({
      cwd: "/repo",
      draft: "fix login",
      style: "engineering",
    });
    expect(result.optimizedPrompt).toBe("Ship the login fix.");
    expect(calls.map(modelIdentity)).toEqual([modelIdentity(textModel)]);
  }),
);

it.effect("optimizePrompt keeps a usable prompt model and falls back when it is missing", () =>
  Effect.gen(function* () {
    const calls: ModelSelection[] = [];
    const pinned = yield* serviceWith(calls, { promptOptimizationModelSelection: promptModel });
    yield* pinned.optimizePrompt({ cwd: "/repo", draft: "fix login", style: "architect" });
    const missing = ProviderInstanceId.make("missing");
    const fallenBack = yield* serviceWith(calls, {
      promptOptimizationModelSelection: { instanceId: missing, model: "gone" },
    });
    yield* fallenBack.optimizePrompt({ cwd: "/repo", draft: "fix login", style: "concise" });
    expect(calls.map(modelIdentity)).toEqual([
      modelIdentity(promptModel),
      modelIdentity(textModel),
    ]);
  }),
);

it.effect("an explicit optimize model beats the configured prompt model", () =>
  Effect.gen(function* () {
    const calls: ModelSelection[] = [];
    const explicit: ModelSelection = { instanceId: codex, model: "gpt-explicit" };
    const service = yield* serviceWith(calls, { promptOptimizationModelSelection: promptModel });
    yield* service.optimizePrompt({
      cwd: "/repo",
      draft: "fix login",
      style: "ui-design",
      modelSelection: explicit,
    });
    expect(calls).toEqual([explicit]);
  }),
);

it.effect("predictPrompt follows its model unless prediction is off", () =>
  Effect.gen(function* () {
    const calls: ModelSelection[] = [];
    const enabled = yield* serviceWith(calls, {
      enablePromptPrediction: true,
      promptPredictionModelSelection: promptModel,
    });
    const predicted = yield* enabled.predictPrompt({
      cwd: "/repo",
      draft: "add",
      mode: "next-steps",
    });
    expect(predicted.suggestions).toEqual([{ label: "Tests", prompt: "Add a login test." }]);
    const disabled = yield* serviceWith(calls, { enablePromptPrediction: false });
    const empty = yield* disabled.predictPrompt({
      cwd: "/repo",
      draft: "add",
      mode: "inline",
      projectId,
    });
    expect(empty).toEqual({ suggestions: [] });
    expect(calls).toEqual([promptModel]);
  }),
);

it.effect("predictPrompt uses the project text model when its own model is unset", () =>
  Effect.gen(function* () {
    const calls: ModelSelection[] = [];
    const service = yield* serviceWith(calls, {
      promptPredictionModelSelection: null,
      projectSettingsOverrides: {
        [projectId]: { textGenerationModelSelection: projectModel },
      },
    });
    yield* service.predictPrompt({
      cwd: "/repo",
      draft: "",
      mode: "inline",
      projectId,
    });
    expect(calls).toEqual([projectModel]);
  }),
);
