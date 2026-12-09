import { describe, expect, it } from "vite-plus/test";

import { readOmpDelta, readOmpPromptOutcome } from "./events.ts";
import { parseOmpRecord } from "./rpc.ts";

describe("OMP RPC frames", () => {
  it("reads delta-only assistant blocks and skips non-protocol stdout", () => {
    expect(parseOmpRecord("startup log")).toBeUndefined();
    expect(parseOmpRecord("[]")).toBeUndefined();
    const frame = parseOmpRecord(
      '{"type":"message_update","assistantMessageEvent":{"type":"text_delta","contentIndex":1,"delta":"hello"}}\r',
    );
    expect(frame && readOmpDelta(frame)).toEqual({ index: 1, kind: "text", delta: "hello" });
  });

  it("settles only the matching prompt, ignoring root agent_end and other prompt outcomes", () => {
    expect(readOmpPromptOutcome({ type: "agent_end", isTerminal: true }, "p1")).toBeUndefined();
    expect(
      readOmpPromptOutcome(
        {
          type: "prompt_result",
          id: "p2",
          status: "completed",
          sessionSettled: true,
        },
        "p1",
      ),
    ).toBeUndefined();
    expect(
      readOmpPromptOutcome(
        {
          type: "prompt_result",
          id: "p1",
          status: "completed",
          sessionSettled: false,
        },
        "p1",
      ),
    ).toEqual({ status: "completed", settled: false });
  });

  it("handles a native local-only command, abort, and an exhausted model quota", () => {
    expect(
      readOmpPromptOutcome(
        {
          type: "response",
          command: "prompt",
          id: "p1",
          success: true,
          data: { agentInvoked: false },
        },
        "p1",
      ),
    ).toEqual({ status: "completed", settled: true });
    expect(
      readOmpPromptOutcome(
        {
          type: "prompt_result",
          id: "p1",
          status: "aborted",
          sessionSettled: true,
        },
        "p1",
      ),
    ).toEqual({ status: "interrupted", settled: true });
    expect(
      readOmpPromptOutcome(
        {
          type: "prompt_result",
          id: "p1",
          status: "error",
          sessionSettled: true,
          error: { httpStatus: 429, message: "Quota exceeded", retryable: true },
        },
        "p1",
      ),
    ).toMatchObject({ status: "failed", failure: { class: "usage_limit", retryable: true } });
  });
});
