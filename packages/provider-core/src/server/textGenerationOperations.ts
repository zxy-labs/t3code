import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { type ChatAttachment, type ModelSelection, TextGenerationError } from "@t3tools/contracts";
import { formatGeneratedBranchName, sanitizeFeatureBranchName } from "@t3tools/shared/git";
import { extractJsonObject } from "@t3tools/shared/schemaJson";

import type {
  PromptOptimizeGenerationResult,
  PromptPredictGenerationResult,
  ProviderTextGeneration,
} from "./textGeneration.ts";
import {
  buildBranchNamePrompt,
  buildCommitMessagePrompt,
  buildPrContentPrompt,
  buildPromptOptimizePrompt,
  buildPromptPredictPrompt,
  buildReviewGuidePrompt,
  buildThreadTitlePrompt,
} from "./textGenerationPrompts.ts";
import {
  sanitizeCommitSubject,
  sanitizePrTitle,
  sanitizeThreadTitle,
} from "./textGenerationUtils.ts";

export const TranscriptionPostProcessingOutput = Schema.Struct({ transcription: Schema.String });

// Only for runners that decode JSON from plain text: with an enforced schema, also asking for
// a JSON object makes some models put a JSON string inside the "transcription" field.
const TRANSCRIPTION_JSON_REPLY_INSTRUCTION =
  'Return only a JSON object with a single "transcription" string containing the cleaned transcript. This response format overrides any output-format instructions above. Do not include Markdown fences or commentary.';

export type Operation = keyof ProviderTextGeneration;

export interface Request<S extends Schema.Top> {
  readonly operation: Operation;
  readonly cwd: string;
  readonly prompt: string;
  readonly outputSchema: S;
  readonly modelSelection: ModelSelection;
  readonly attachments?: ReadonlyArray<ChatAttachment> | undefined;
  /** Bounds the model's answer; a runner that times it itself excludes its provider's startup. */
  readonly responseTimeout?: `${number} ${Duration.Unit}` | undefined;
  /** Investigate cwd with read-only tools across turns; fail if the runner cannot guarantee read-only access. */
  readonly investigate?:
    | {
        readonly timeoutMs: number;
        /** cwd holds the content under review; paths the user configured resolve here instead. */
        readonly projectCwd: string;
      }
    | undefined;
}

const INVESTIGATION_TIMEOUT_MS = 15 * 60_000;
/** Rewriting a draft can take a short turn; prediction has to stay out of the way of typing. */
export const OPTIMIZE_PROMPT_RESPONSE_TIMEOUT = "20 seconds" as const;
export const PREDICT_PROMPT_RESPONSE_TIMEOUT = "6 seconds" as const;

const requireModelSelection = (
  operation: "optimizePrompt" | "predictPrompt",
  modelSelection: ModelSelection | undefined,
) =>
  modelSelection === undefined
    ? Effect.fail(
        new TextGenerationError({
          operation,
          detail: "No model is selected.",
        }),
      )
    : Effect.succeed(modelSelection);

export const normalizeOptimizedPrompt = (generated: {
  readonly optimizedPrompt: string;
  readonly summary: string;
  readonly improvements: ReadonlyArray<string>;
}): Effect.Effect<PromptOptimizeGenerationResult, TextGenerationError> => {
  const optimizedPrompt = generated.optimizedPrompt.trim();
  if (optimizedPrompt.length === 0) {
    return Effect.fail(
      new TextGenerationError({
        operation: "optimizePrompt",
        detail: "The model returned an empty optimized prompt.",
      }),
    );
  }
  const improvements = [
    ...new Set(
      generated.improvements
        .map((improvement) => improvement.trim())
        .filter((improvement) => improvement.length > 0),
    ),
  ].slice(0, 6);
  const summary = generated.summary.trim();
  return Effect.succeed({
    optimizedPrompt,
    summary: summary.length > 0 ? summary : "Updated the prompt.",
    improvements,
  });
};

export const normalizePredictedPrompt = (
  draft: string,
  generated: {
    readonly inlineCompletion?: string | null | undefined;
    readonly suggestions: ReadonlyArray<{ readonly label: string; readonly prompt: string }>;
  },
): PromptPredictGenerationResult => {
  const trimmedDraft = draft.trim();
  let inlineCompletion = generated.inlineCompletion?.trim() ?? "";
  if (
    inlineCompletion.length > 0 &&
    trimmedDraft.length > 0 &&
    inlineCompletion.startsWith(trimmedDraft)
  ) {
    inlineCompletion = inlineCompletion.slice(trimmedDraft.length).trimStart();
  }
  if (inlineCompletion === trimmedDraft) inlineCompletion = "";
  const suggestions = generated.suggestions.flatMap((suggestion) => {
    const label = suggestion.label.trim().slice(0, 80);
    const prompt = suggestion.prompt.trim();
    return label.length > 0 && prompt.length > 0 ? [{ label, prompt }] : [];
  });
  return {
    suggestions: suggestions.slice(0, 4),
    ...(inlineCompletion.length > 0 ? { inlineCompletion } : {}),
  };
};

export const investigationUnsupported = (operation: Operation, provider: string) =>
  new TextGenerationError({
    operation,
    detail: `${provider} cannot investigate a checkout read-only. Choose another review guide model, or source control writer model when none is set.`,
  });

export type Runner = <S extends Schema.Top>(
  request: Request<S>,
) => Effect.Effect<S["Type"], TextGenerationError, S["DecodingServices"]>;

export const withoutInvestigation =
  (provider: string, run: Runner): Runner =>
  (request) =>
    request.investigate
      ? Effect.fail(investigationUnsupported(request.operation, provider))
      : run(request);

export const timeoutResponse =
  (request: Pick<Request<Schema.Top>, "operation" | "responseTimeout">) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E | TextGenerationError, R> => {
    const duration = request.responseTimeout;
    return duration === undefined
      ? effect
      : effect.pipe(
          Effect.timeoutOrElse({
            duration,
            orElse: () =>
              Effect.fail(
                new TextGenerationError({
                  operation: request.operation,
                  detail: `Timed out after ${duration}.`,
                }),
              ),
          }),
        );
  };

export const decodeJsonReply = <S extends Schema.Top>(
  request: Pick<Request<S>, "operation" | "outputSchema">,
  provider: string,
  text: string,
) => {
  const decodeOutput = Schema.decodeEffect(Schema.fromJsonString(request.outputSchema));
  return decodeOutput(extractJsonObject(text)).pipe(
    Effect.mapError(
      (cause) =>
        new TextGenerationError({
          operation: request.operation,
          detail: `${provider} returned invalid structured output.`,
          cause,
        }),
    ),
  );
};

export const generatedThreadTitle = (raw: string) => {
  const title = sanitizeThreadTitle(raw);
  // Some models echo the output schema's key instead of a title.
  return title.toLowerCase() === "title"
    ? Effect.fail(
        new TextGenerationError({
          operation: "generateThreadTitle",
          detail: 'The model returned the placeholder title "title".',
        }),
      )
    : Effect.succeed(title);
};

export function fromRunner(
  name: string,
  runner: Runner,
  options?: {
    readonly timesResponse?: boolean;
    /** The runner makes the model reply in `outputSchema`, so prompts need not ask for JSON. */
    readonly enforcesOutputSchema?: boolean;
  },
): ProviderTextGeneration {
  const run: Runner = options?.timesResponse
    ? runner
    : (request) => runner(request).pipe(timeoutResponse(request));

  const generateCommitMessage: ProviderTextGeneration["generateCommitMessage"] = Effect.fn(
    `${name}.generateCommitMessage`,
  )(function* (input) {
    const generated = yield* run({
      operation: "generateCommitMessage",
      cwd: input.cwd,
      modelSelection: input.modelSelection,
      ...buildCommitMessagePrompt({
        branch: input.branch,
        stagedSummary: input.stagedSummary,
        stagedPatch: input.stagedPatch,
        includeBranch: input.includeBranch === true,
        policy: input.policy,
      }),
    });
    return {
      subject: sanitizeCommitSubject(generated.subject),
      body: generated.body.trim(),
      ...("branch" in generated && typeof generated.branch === "string"
        ? { branch: sanitizeFeatureBranchName(generated.branch) }
        : {}),
    };
  });

  const generatePrContent: ProviderTextGeneration["generatePrContent"] = Effect.fn(
    `${name}.generatePrContent`,
  )(function* (input) {
    const generated = yield* run({
      operation: "generatePrContent",
      cwd: input.cwd,
      modelSelection: input.modelSelection,
      ...buildPrContentPrompt({
        baseBranch: input.baseBranch,
        headBranch: input.headBranch,
        commitSummary: input.commitSummary,
        diffSummary: input.diffSummary,
        diffPatch: input.diffPatch,
        policy: input.policy,
        changeRequestTemplate: input.changeRequestTemplate,
        threadContext: input.threadContext,
        producedBy: input.producedBy,
      }),
    });
    return { title: sanitizePrTitle(generated.title), body: generated.body.trim() };
  });

  const generateBranchName: ProviderTextGeneration["generateBranchName"] = Effect.fn(
    `${name}.generateBranchName`,
  )(function* (input) {
    const generated = yield* run({
      operation: "generateBranchName",
      cwd: input.cwd,
      modelSelection: input.modelSelection,
      attachments: input.attachments,
      responseTimeout: input.responseTimeout,
      ...buildBranchNamePrompt({
        message: input.message,
        attachments: input.attachments,
        naming: input.naming,
      }),
    });
    return { branch: formatGeneratedBranchName(generated.branch, input.naming) };
  });

  const generateThreadTitle: ProviderTextGeneration["generateThreadTitle"] = Effect.fn(
    `${name}.generateThreadTitle`,
  )(function* (input) {
    const generated = yield* run({
      operation: "generateThreadTitle",
      cwd: input.cwd,
      modelSelection: input.modelSelection,
      attachments: input.attachments,
      ...buildThreadTitlePrompt({
        message: input.message,
        projectTitle: input.projectTitle,
        previousTitle: input.previousTitle,
        forkSource: input.forkSource,
        linkedContext: input.linkedContext,
        attachments: input.attachments,
        instructions: input.instructions,
      }),
    });
    return {
      title: yield* generatedThreadTitle(generated.title),
      ...(generated.needsRefinement ? { needsRefinement: true } : {}),
    };
  });

  const generateTranscriptionPostProcessing: ProviderTextGeneration["generateTranscriptionPostProcessing"] =
    Effect.fn(`${name}.generateTranscriptionPostProcessing`)(function* (input) {
      return yield* run({
        operation: "generateTranscriptionPostProcessing",
        cwd: input.cwd,
        prompt: options?.enforcesOutputSchema
          ? input.prompt
          : `${input.prompt}\n\n${TRANSCRIPTION_JSON_REPLY_INSTRUCTION}`,
        outputSchema: TranscriptionPostProcessingOutput,
        modelSelection: input.modelSelection,
      });
    });

  const generateReviewGuide: ProviderTextGeneration["generateReviewGuide"] = Effect.fn(
    `${name}.generateReviewGuide`,
  )(function* (input) {
    return yield* run({
      operation: "generateReviewGuide",
      cwd: input.cwd,
      modelSelection: input.modelSelection,
      investigate: { timeoutMs: INVESTIGATION_TIMEOUT_MS, projectCwd: input.projectCwd },
      ...buildReviewGuidePrompt(input),
    });
  });

  const optimizePrompt: ProviderTextGeneration["optimizePrompt"] = Effect.fn(
    `${name}.optimizePrompt`,
  )(function* (input) {
    const modelSelection = yield* requireModelSelection("optimizePrompt", input.modelSelection);
    const generated = yield* run({
      operation: "optimizePrompt",
      cwd: input.cwd,
      modelSelection,
      responseTimeout: OPTIMIZE_PROMPT_RESPONSE_TIMEOUT,
      ...buildPromptOptimizePrompt(input),
    });
    return yield* normalizeOptimizedPrompt(generated);
  });

  const predictPrompt: ProviderTextGeneration["predictPrompt"] = Effect.fn(`${name}.predictPrompt`)(
    function* (input) {
      const modelSelection = yield* requireModelSelection("predictPrompt", input.modelSelection);
      const generated = yield* run({
        operation: "predictPrompt",
        cwd: input.cwd,
        modelSelection,
        responseTimeout: PREDICT_PROMPT_RESPONSE_TIMEOUT,
        ...buildPromptPredictPrompt(input),
      });
      return normalizePredictedPrompt(input.draft, generated);
    },
  );

  return {
    generateCommitMessage,
    generatePrContent,
    generateBranchName,
    generateThreadTitle,
    generateReviewGuide,
    generateTranscriptionPostProcessing,
    optimizePrompt,
    predictPrompt,
  } satisfies ProviderTextGeneration;
}
