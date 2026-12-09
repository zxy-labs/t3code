import { describe, expect, it } from "vite-plus/test";
import * as Schema from "effect/Schema";

import { OmpSettings } from "../settings.ts";
import { buildOmpRpcArgs, OMP_THINKING_LEVELS, resolveOmpLaunchArgs } from "./launch.ts";

const decode = Schema.decodeUnknownSync(OmpSettings);
const session = { id: "02a25ad2-b24b-725f-86bd-49ce82a5558b" };

describe("OMP launch configuration", () => {
  it("decodes an empty or partially configured provider", () => {
    expect(decode({})).toEqual({
      enabled: false,
      binaryPath: "omp",
      launchArgs: "",
      prewalk: false,
      planYolo: false,
      customModels: [],
    });
    expect(decode({ preset: " review ", prewalk: true })).toMatchObject({
      preset: "review",
      prewalk: true,
      planYolo: false,
    });
    expect(() => decode({ planYolo: "false" })).toThrow();
  });

  it("forwards preset, role models, thinking and native plan switches", () => {
    const settings = decode({
      preset: "my preset",
      smolModel: "small/model",
      slowModel: "reasoning/model",
      planModel: "planner/model",
      prewalk: true,
      planYolo: true,
    });
    expect(
      buildOmpRpcArgs({
        settings,
        launchArgs: ["--profile=work profile"],
        runtimeMode: "approval-required",
        modelSelection: { model: "test/model", options: [{ id: "thinking", value: "auto" }] },
        session,
      }),
    ).toEqual([
      "--profile=work profile",
      "--mode=rpc-ui",
      "--allow-home",
      "--no-title",
      "--approval-mode=always-ask-cached",
      "--session-id=" + session.id,
      "--preset=my preset",
      "--smol=small/model",
      "--slow=reasoning/model",
      "--plan=planner/model",
      "--prewalk",
      "--plan-yolo",
      "--model=test/model",
      "--thinking=auto",
    ]);
  });

  it.each(OMP_THINKING_LEVELS)("preserves the native %s thinking level when resuming", (level) => {
    const result = buildOmpRpcArgs({
      settings: decode({}),
      launchArgs: [],
      runtimeMode: "auto-accept-edits",
      modelSelection: { model: "default", options: [{ id: "thinking", value: level }] },
      session: { path: "C:/OMP Sessions/saved.jsonl" },
    });
    expect(result).toContain("--thinking=" + level);
    expect(result).toContain("--resume=C:/OMP Sessions/saved.jsonl");
    expect(result).toContain("--approval-mode=write");
    expect(result.some((arg) => arg.startsWith("--model="))).toBe(false);
  });

  it("keeps the RPC protocol, runtime policy and persisted session under T3 control", () => {
    expect(resolveOmpLaunchArgs('--profile "test profile" --thinking auto')).toEqual([
      "--profile=test profile",
      "--thinking=auto",
    ]);
    for (const value of [
      "--approval-mode=yolo",
      "--auto-approve",
      "--yolo",
      "--api-key=secret-token",
      "--mode=acp",
      "--cwd=C:/somewhere",
      "--no-ui",
      "--no-session",
      "--resume=old",
      "prompt",
      "--profile --offline",
    ]) {
      expect(resolveOmpLaunchArgs(value)).toBeNull();
    }
  });
});
