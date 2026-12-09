import { makeProviderFailure } from "@t3tools/provider-core/server/failure";
import { field, stringField, type OmpRecord } from "./rpc.ts";

export function ompContentText(content: unknown, kind = "text") {
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((block) => (field(block, "type") === kind ? [stringField(block, kind) ?? ""] : []))
    .join("");
}

export function readOmpDelta(frame: OmpRecord) {
  const event = frame["assistantMessageEvent"];
  const type = stringField(event, "type");
  const index = field(event, "contentIndex");
  const delta = stringField(event, "delta");
  if (
    (type !== "text_delta" && type !== "thinking_delta") ||
    typeof index !== "number" ||
    !Number.isSafeInteger(index) ||
    index < 0 ||
    delta === undefined
  )
    return undefined;
  return { index, kind: type === "text_delta" ? ("text" as const) : ("thinking" as const), delta };
}

export function readOmpPromptOutcome(frame: OmpRecord, promptId: string) {
  if (frame["id"] !== promptId) return undefined;
  if (frame["type"] === "response" && frame["command"] === "prompt") {
    if (frame["success"] === false) {
      return {
        status: "failed",
        failure: makeProviderFailure({
          message: stringField(frame, "error") ?? "OMP rejected the prompt.",
        }),
        settled: true,
      } as const;
    }
    if (field(frame["data"], "agentInvoked") === false)
      return { status: "completed", settled: true } as const;
  }
  if (frame["type"] !== "prompt_result") return undefined;
  const settled = frame["sessionSettled"] !== false;
  switch (frame["status"]) {
    case "completed":
      return { status: "completed", settled } as const;
    case "aborted":
      return { status: "interrupted", settled } as const;
    case "error": {
      const error = frame["error"];
      const code = stringField(error, "code");
      const status = field(error, "httpStatus");
      const retryable = field(error, "retryable");
      return {
        status: "failed",
        settled,
        failure: makeProviderFailure({
          message: stringField(error, "message") ?? "OMP could not complete the prompt.",
          code,
          class: status === 429 || code === "cost_cap" ? "usage_limit" : "unknown",
          retryable: typeof retryable === "boolean" ? retryable : null,
        }),
      } as const;
    }
  }
}
