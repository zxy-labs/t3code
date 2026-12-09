import {
  trimUnescapedCliArgEdges,
  type ModelSelection,
  type RuntimeMode,
} from "@t3tools/contracts";
import { tokenizeCliArgs } from "@t3tools/shared/cliArgs";

import type { OmpSettings } from "../settings.ts";

export const OMP_DEFAULT_MODEL = "default";
export const OMP_THINKING_LEVELS = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "auto",
] as const;
export const OMP_RUNTIME_MODES = ["approval-required", "auto-accept-edits", "full-access"] as const;

export function ompThinkingLevel(value: unknown) {
  return OMP_THINKING_LEVELS.find((level) => level === value);
}

const VALUE_FLAGS = new Set([
  "--config",
  "--profile",
  "--provider",
  "--model",
  "--api-key",
  "--append-system-prompt",
  "--system-prompt",
  "--system-prompt-template",
  "--thinking",
  "--service-tier",
  "--preset",
  "--smol",
  "--slow",
  "--plan",
  "--prewalk-into",
  "--plan-yolo-into",
  "--extension",
  "-e",
  "--hook",
  "--skill",
  "--tools",
  "--only-mcp",
  "--max-time",
  "--max-cost",
  "--warn-cost",
]);
const BOOLEAN_FLAGS = new Set([
  "--prewalk",
  "--no-prewalk",
  "--plan-yolo",
  "--no-tools",
  "--no-lsp",
  "--no-pty",
  "--no-extensions",
  "--no-skills",
  "--no-rules",
  "--no-context-files",
  "--offline",
  "--no-judge",
  "--no-spotlight",
  "--hide-thinking",
]);

export function resolveOmpLaunchArgs(value: string): ReadonlyArray<string> | null {
  const args = tokenizeCliArgs(trimUnescapedCliArgEdges(value));
  const normalized: string[] = [];
  for (let index = 0; index < args.length; index++) {
    const token = args[index]!;
    const equals = token.indexOf("=");
    const flag = equals === -1 ? token : token.slice(0, equals);
    if (VALUE_FLAGS.has(flag)) {
      const argument = equals === -1 ? args[++index] : token.slice(equals + 1);
      if (
        argument === undefined ||
        argument.length === 0 ||
        (equals === -1 && argument.startsWith("-"))
      ) {
        return null;
      }
      normalized.push(flag === "-e" ? "--extension=" + argument : flag + "=" + argument);
    } else if (equals === -1 && BOOLEAN_FLAGS.has(flag)) {
      normalized.push(flag);
    } else {
      return null;
    }
  }
  return normalized;
}

export function buildOmpRpcArgs(input: {
  readonly settings: OmpSettings;
  readonly launchArgs: ReadonlyArray<string>;
  readonly modelSelection: Pick<ModelSelection, "model" | "options">;
  readonly runtimeMode: RuntimeMode;
  readonly session: { readonly id: string } | { readonly path: string };
}) {
  const { settings, modelSelection, session } = input;
  const approvalMode =
    input.runtimeMode === "full-access"
      ? "yolo"
      : input.runtimeMode === "auto-accept-edits"
        ? "write"
        : "always-ask-cached";
  const model = modelSelection.model === OMP_DEFAULT_MODEL ? undefined : modelSelection.model;
  const thinking = ompThinkingLevel(
    modelSelection.options?.find((option) => option.id === "thinking")?.value,
  );
  return [
    ...input.launchArgs,
    "--mode=rpc-ui",
    "--allow-home",
    "--no-title",
    "--approval-mode=" + approvalMode,
    ...("path" in session ? ["--resume=" + session.path] : ["--session-id=" + session.id]),
    ...(settings.preset ? ["--preset=" + settings.preset] : []),
    ...(settings.smolModel ? ["--smol=" + settings.smolModel] : []),
    ...(settings.slowModel ? ["--slow=" + settings.slowModel] : []),
    ...(settings.planModel ? ["--plan=" + settings.planModel] : []),
    ...(settings.prewalk ? ["--prewalk"] : []),
    ...(settings.planYolo ? ["--plan-yolo"] : []),
    ...(model ? ["--model=" + model] : []),
    ...(thinking ? ["--thinking=" + thinking] : []),
  ];
}
