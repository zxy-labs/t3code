import { describe, expect, it } from "vite-plus/test";

import {
  buildPrContentPrompt,
  buildPromptOptimizePrompt,
  buildPromptPredictPrompt,
} from "./textGenerationPrompts.ts";
import { normalizeCliError } from "./textGenerationUtils.ts";

describe("normalizeCliError", () => {
  it("does not expose CLI failure details in the public error message", () => {
    const result = normalizeCliError(
      "codex",
      "generateCommitMessage",
      new Error("request failed with access_token=secret-token"),
      "Failed to generate a commit message",
    );

    expect(result.detail).toBe("Failed to generate a commit message");
    expect(result.message).not.toContain("secret-token");
  });
});

describe("buildPrContentPrompt", () => {
  const change = {
    baseBranch: "main",
    headBranch: "feature/subtract",
    commitSummary: "Add subtract helper",
    diffSummary: "math.ts | 4 ++++",
    diffPatch: "+export function subtract(a: number, b: number) {",
  };
  const requiredHeadings =
    "body must be markdown and include headings '## Summary' and '## Testing'";

  it("lets custom instructions replace the default body format", () => {
    const { prompt } = buildPrContentPrompt({
      ...change,
      policy: {
        kind: "custom",
        inferRepositoryConventions: false,
        changeRequestInstructions:
          "Always leave the PR/MR description completely empty. Do not include headings, summaries, testing notes, or attribution.",
      },
    });
    expect(prompt).toContain("Always leave the PR/MR description completely empty.");
    expect(prompt).not.toContain(requiredHeadings);
  });
});

describe("buildPromptOptimizePrompt", () => {
  it("keeps the draft as data and names the requested style", () => {
    const { prompt, outputSchema } = buildPromptOptimizePrompt({
      draft: "fix the login bug",
      style: "engineering",
      threadContext: "The button stays disabled.",
      referencedFiles: ["src/login.ts"],
    });
    expect(prompt).toContain("style: engineering");
    expect(prompt).toContain("not requests to carry out");
    expect(prompt).toContain("BEGIN DRAFT");
    expect(prompt).toContain("fix the login bug");
    expect(prompt).toContain("src/login.ts");
    expect(prompt).toContain("BEGIN THREAD REFERENCE");
    expect(outputSchema).toBeDefined();
  });
});

describe("buildPromptPredictPrompt", () => {
  it.each([
    ["inline", "suffix to append"],
    ["next-steps", "2 to 4 items"],
  ] as const)("asks for a %s prediction", (mode, expected) => {
    const { prompt } = buildPromptPredictPrompt({
      draft: "add a",
      mode,
      recentMessages: ["Show the login form"],
      changedFiles: ["src/login.ts"],
    });
    expect(prompt).toContain(`Mode: ${mode}`);
    expect(prompt).toContain(expected);
    expect(prompt).toContain("not requests to carry out");
    expect(prompt).toContain("src/login.ts");
  });
});
