import * as Schema from "effect/Schema";

import { NonBlankString, ProjectId } from "./baseSchemas.ts";
import { ModelSelection } from "./modelSelection.ts";

export const PromptOptimizeStyle = Schema.Literals([
  "engineering",
  "architect",
  "concise",
  "ui-design",
]);
export type PromptOptimizeStyle = typeof PromptOptimizeStyle.Type;

export const PromptOptimizeInput = Schema.Struct({
  cwd: NonBlankString,
  draft: Schema.String,
  style: PromptOptimizeStyle,
  threadContext: Schema.optionalKey(Schema.String),
  referencedFiles: Schema.optionalKey(Schema.Array(Schema.String)),
  modelSelection: Schema.optionalKey(ModelSelection),
  projectId: Schema.optionalKey(Schema.NullOr(ProjectId)),
});
export type PromptOptimizeInput = typeof PromptOptimizeInput.Type;

export const PromptOptimizeResult = Schema.Struct({
  optimizedPrompt: Schema.String,
  summary: Schema.String,
  improvements: Schema.Array(Schema.String),
});
export type PromptOptimizeResult = typeof PromptOptimizeResult.Type;

export const PromptPredictMode = Schema.Literals(["inline", "next-steps"]);
export type PromptPredictMode = typeof PromptPredictMode.Type;

export const PromptPredictInput = Schema.Struct({
  cwd: NonBlankString,
  draft: Schema.String,
  mode: PromptPredictMode,
  recentMessages: Schema.optionalKey(Schema.Array(Schema.String)),
  changedFiles: Schema.optionalKey(Schema.Array(Schema.String)),
  modelSelection: Schema.optionalKey(ModelSelection),
  projectId: Schema.optionalKey(Schema.NullOr(ProjectId)),
});
export type PromptPredictInput = typeof PromptPredictInput.Type;

export const PromptPredictSuggestion = Schema.Struct({
  label: Schema.String,
  prompt: Schema.String,
});
export type PromptPredictSuggestion = typeof PromptPredictSuggestion.Type;

export const PromptPredictResult = Schema.Struct({
  inlineCompletion: Schema.optionalKey(Schema.String),
  suggestions: Schema.Array(PromptPredictSuggestion),
});
export type PromptPredictResult = typeof PromptPredictResult.Type;
