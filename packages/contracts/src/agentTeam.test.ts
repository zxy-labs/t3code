import * as Schema from "effect/Schema";
import { describe, expect, it } from "vite-plus/test";

import { AgentTeamMember, parseExplicitTeamInvocation, TeamRunInput } from "./agentTeam.ts";

const isMember = Schema.is(AgentTeamMember);
const isRunInput = Schema.is(TeamRunInput);

describe("team invocation", () => {
  it("parses a leading team slug and preserves multiline task text", () => {
    expect(
      parseExplicitTeamInvocation("  @team:fullstack-squad Build the API.\nShip the UI.  "),
    ).toEqual({
      kind: "team",
      target: "fullstack-squad",
      prompt: "Build the API.\nShip the UI.",
    });
  });

  it("accepts a role and quoted display names", () => {
    expect(parseExplicitTeamInvocation("@agent:code-reviewer Review the patch")).toEqual({
      kind: "agent",
      target: "code-reviewer",
      prompt: "Review the patch",
    });
    expect(parseExplicitTeamInvocation('@AGENT:"Frontend/UI Engineer" 调整布局')).toEqual({
      kind: "agent",
      target: "Frontend/UI Engineer",
      prompt: "调整布局",
    });
  });

  it.each([
    "See @team:fullstack-squad for details",
    "@team: Replace the page",
    "@agent:architecture ",
    '@agent:"Architect Plan a migration',
  ])("rejects incomplete or non-leading invocations (%s)", (input) => {
    expect(parseExplicitTeamInvocation(input)).toBeUndefined();
  });
});

it("validates team settings and refuses unsupported execution values", () => {
  const member = {
    id: "m",
    name: "Member",
    role: "reviewer",
    specialty: "review",
    description: "",
    systemPrompt: "Review the work.",
    defaultThinkingLevel: "xhigh",
    workspaceIsolation: "worktree",
    enabled: true,
  };
  expect(isMember(member)).toBe(true);
  expect(isMember({ ...member, defaultThinkingLevel: "ultra" })).toBe(false);
  expect(isMember({ ...member, workspaceIsolation: "remote" })).toBe(false);
  expect(isRunInput({ objective: "   " })).toBe(false);
  expect(isRunInput({ objective: "Check it", executionMode: "automatic" })).toBe(false);
});
