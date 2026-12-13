import { ProviderInstanceId, TextGenerationError } from "@t3tools/contracts";
import { assert, describe, expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  decodeJsonReply,
  fromRunner,
  OPTIMIZE_PROMPT_RESPONSE_TIMEOUT,
  PREDICT_PROMPT_RESPONSE_TIMEOUT,
  type Runner,
} from "./textGenerationOperations.ts";

const isTextGenerationError = Schema.is(TextGenerationError);

const selection = {
  instanceId: ProviderInstanceId.make("codex"),
  model: "gpt-test",
};

const replying =
  (replies: Partial<Record<string, string>>): Runner =>
  (request) =>
    decodeJsonReply(request, "test", replies[request.operation] ?? "");

it.effect("fromRunner decodes an optimized prompt", () =>
  Effect.gen(function* () {
    const seen: Array<string | undefined> = [];
    const generation = fromRunner("Test", (request) => {
      seen.push(request.responseTimeout);
      return decodeJsonReply(
        request,
        "test",
        '```json\n{"optimizedPrompt":" Fix the login redirect. ","summary":" Named the bug. ","improvements":[" Named the bug ",""," Named the bug "]}\n```',
      );
    });
    const result = yield* generation.optimizePrompt({
      cwd: "/repo",
      draft: "fix login",
      style: "concise",
      modelSelection: selection,
    });
    assert.deepStrictEqual(result, {
      optimizedPrompt: "Fix the login redirect.",
      summary: "Named the bug.",
      improvements: ["Named the bug"],
    });
    assert.deepStrictEqual(seen, [OPTIMIZE_PROMPT_RESPONSE_TIMEOUT]);
  }),
);

it.effect("fromRunner decodes a prediction and strips a repeated draft", () =>
  Effect.gen(function* () {
    const seen: Array<string | undefined> = [];
    const generation = fromRunner("Test", (request) => {
      seen.push(request.responseTimeout);
      return replying({
        predictPrompt:
          '{"inlineCompletion":"add a logout button","suggestions":[{"label":" Tests ","prompt":"Add a logout test."},{"label":"","prompt":"skip"}]}',
      })(request);
    });
    const result = yield* generation.predictPrompt({
      cwd: "/repo",
      draft: "add a",
      mode: "inline",
      modelSelection: selection,
    });
    assert.deepStrictEqual(result, {
      inlineCompletion: "logout button",
      suggestions: [{ label: "Tests", prompt: "Add a logout test." }],
    });
    assert.deepStrictEqual(seen, [PREDICT_PROMPT_RESPONSE_TIMEOUT]);
  }),
);

it.effect("fromRunner fails when optimized JSON is not the expected object", () =>
  Effect.gen(function* () {
    const generation = fromRunner(
      "Test",
      replying({ optimizePrompt: '{"summary":"missing the prompt"}' }),
    );
    const result = yield* generation
      .optimizePrompt({
        cwd: "/repo",
        draft: "fix login",
        style: "engineering",
        modelSelection: selection,
      })
      .pipe(Effect.flip);
    assert.isTrue(isTextGenerationError(result));
    assert.strictEqual(result.operation, "optimizePrompt");
  }),
);

const cleanupPromptSentBy = (options?: { readonly enforcesOutputSchema?: boolean }) => {
  let prompt = "";
  const textGeneration = fromRunner(
    "test",
    (request) => {
      prompt = request.prompt;
      return decodeJsonReply(request, "test", '{"transcription":"Hello world."}');
    },
    options,
  );
  return textGeneration
    .generateTranscriptionPostProcessing({
      cwd: "/",
      prompt: "Clean up the transcript.",
      modelSelection: { instanceId: ProviderInstanceId.make("test"), model: "test" },
    })
    .pipe(
      Effect.map(() => prompt),
      Effect.runPromise,
    );
};

describe("generateTranscriptionPostProcessing", () => {
  it("asks prompt-only runners for the JSON reply they decode", async () => {
    expect(await cleanupPromptSentBy()).toContain(
      'Return only a JSON object with a single "transcription"',
    );
  });

  it("does not ask for JSON when the runner enforces the output schema", async () => {
    expect(await cleanupPromptSentBy({ enforcesOutputSchema: true })).toBe(
      "Clean up the transcript.",
    );
  });
});
