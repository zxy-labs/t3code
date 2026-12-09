import {
  ProviderDriverKind,
  ProviderInstanceId,
  type AgentTeamDefinition,
  type AgentTeamMember,
  type TeamMemberRunState,
  type TeamRoutingPlan,
  type TeamRunSnapshot,
} from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import {
  applyExplicitInvocation,
  assignmentEditorDraft,
  assignmentOverrides,
  canCancelMember,
  canReassignMember,
  cloneTeamDraft,
  executionStages,
  explicitInvocationSuggestions,
  findExplicitInvocationQuery,
  isTerminalTeamRun,
  memberElapsedLabel,
  mergeTeamRuns,
  normalizeTeamDraft,
  resolveInvocationTarget,
  slugifyTeamName,
  teamDraftIssue,
  teamRunProgress,
} from "./teamLayout.logic";

const provider = ProviderInstanceId.make("omp");
const driver = ProviderDriverKind.make("omp");

function member(id: string, dependsOn: readonly string[] = []): TeamMemberRunState {
  return {
    subtaskId: id,
    memberId: id,
    memberName: id,
    memberRole: id,
    title: id,
    status: "pending",
    providerInstanceId: provider,
    model: "local",
    thinkingLevel: "medium",
    workspaceIsolation: "shared",
    dependsOn,
  };
}

function definition(members: readonly AgentTeamMember[]): AgentTeamDefinition {
  return {
    id: "fullstack-squad",
    slug: "fullstack-squad",
    name: "Fullstack Squad",
    description: "Ship a change",
    executionMode: "approval",
    builtIn: true,
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:00:00.000Z",
    members,
  };
}

const architect: AgentTeamMember = {
  id: "architect",
  name: "Architect",
  role: "architect",
  specialty: "architecture",
  description: "Plans the change",
  systemPrompt: "Plan only",
  defaultThinkingLevel: "high",
  workspaceIsolation: "shared",
  enabled: true,
};

function plan(): TeamRoutingPlan {
  return {
    planId: "plan-1",
    teamId: "fullstack-squad",
    objective: "Ship the panel",
    summary: "Frontend then review",
    executionMode: "approval",
    routerSource: "heuristic",
    createdAt: "2026-12-09T00:00:00.000Z",
    assignments: [
      {
        subtaskId: "build",
        title: "Build",
        prompt: "Build the panel",
        memberId: "frontend",
        memberName: "Frontend",
        memberRole: "frontend",
        dependsOn: [],
        providerInstanceId: provider,
        driverKind: driver,
        model: "local",
        thinkingLevel: "medium",
        workspaceIsolation: "shared",
        rationale: "The work is in the client.",
      },
    ],
  };
}

describe("executionStages", () => {
  it("keeps independent work in one stage and dependents in the next", () => {
    const stages = executionStages([
      member("review", ["build", "test"]),
      member("build"),
      member("test"),
    ]);
    expect(stages.map((stage) => stage.members.map((item) => item.subtaskId))).toEqual([
      ["build", "test"],
      ["review"],
    ]);
  });

  it("places a cycle after the acyclic stages", () => {
    const stages = executionStages([
      member("ready"),
      member("left", ["right"]),
      member("right", ["left"]),
    ]);
    expect(stages.map((stage) => stage.members.map((item) => item.subtaskId))).toEqual([
      ["ready"],
      ["left", "right"],
    ]);
  });
});

describe("teamRunProgress", () => {
  it("counts statuses and completed work", () => {
    const progress = teamRunProgress([
      { status: "completed" },
      { status: "running" },
      { status: "failed" },
      { status: "completed" },
    ]);
    expect(progress.completed).toBe(2);
    expect(progress.percent).toBe(50);
    expect(progress.counts.running).toBe(1);
    expect(progress.counts.failed).toBe(1);
  });

  it("is empty at zero", () => {
    expect(teamRunProgress([]).percent).toBe(0);
  });
});

describe("explicit team invocation", () => {
  const teams = [
    definition([
      architect,
      {
        ...architect,
        id: "reviewer",
        name: "Code Reviewer",
        role: "code reviewer",
        specialty: "review",
        enabled: true,
      },
      { ...architect, id: "quiet", name: "Quiet", role: "quiet", enabled: false },
    ]),
  ];

  it("matches a team or agent mention at the end of the draft", () => {
    expect(findExplicitInvocationQuery("please @team:full")?.filter).toBe("full");
    expect(findExplicitInvocationQuery("ship it")).toBeNull();
    const teamMatch = explicitInvocationSuggestions("@team:full", teams);
    expect(teamMatch?.suggestions.map((suggestion) => suggestion.insert)).toEqual([
      "@team:fullstack-squad ",
    ]);
    const agentMatch = explicitInvocationSuggestions('@agent:"code', teams);
    expect(agentMatch?.suggestions.map((suggestion) => suggestion.label)).toEqual([
      "Code Reviewer",
    ]);
    expect(explicitInvocationSuggestions("@agent:quiet", teams)?.suggestions).toEqual([]);
  });

  it("routes a selected member of a cloned team to its own run", () => {
    const clone = {
      ...definition([{ ...architect, id: "clone-architect" }]),
      id: "clone",
      slug: "clone",
    };
    const catalog = [...teams, clone];
    const suggestion = explicitInvocationSuggestions("@agent:architect", catalog)?.suggestions.at(
      -1,
    );
    expect(suggestion?.insert).toBe("@agent:clone-architect ");
    expect(
      resolveInvocationTarget(
        { kind: "agent", target: "clone-architect", prompt: "Review" },
        catalog,
      ),
    ).toEqual({ teamId: "clone", explicitMemberId: "clone-architect" });
    expect(
      resolveInvocationTarget({ kind: "agent", target: "quiet", prompt: "Review" }, catalog),
    ).toBeNull();
  });

  it("replaces only the mention being typed", () => {
    const match = explicitInvocationSuggestions("note @team:full", teams);
    expect(match).not.toBeNull();
    const suggestion = match?.suggestions[0];
    if (match === null || suggestion === undefined) return;
    expect(applyExplicitInvocation("note @team:full", match.query, suggestion)).toBe(
      "note @team:fullstack-squad ",
    );
  });
});

describe("team drafts and overrides", () => {
  it("normalizes a slug and rejects a blank member", () => {
    expect(slugifyTeamName("Full Stack Squad")).toBe("full-stack-squad");
    const draft = normalizeTeamDraft({
      name: " Squad ",
      slug: "squad",
      description: "  ",
      executionMode: "auto",
      members: [{ ...architect, name: "  ", preferredModel: "  " }],
    });
    expect(draft.description).toBe("");
    expect(draft.members[0]?.preferredModel).toBeUndefined();
    expect(teamDraftIssue(draft)).toBe("member");
  });

  it("clones a team onto a new slug and new member ids", () => {
    const cloned = cloneTeamDraft(definition([architect]), () => "member-2");
    expect(cloned.slug).toBe("fullstack-squad-copy");
    expect(cloned.members[0]?.id).toBe("member-2");
  });

  it("sends only the assignment fields the user changed", () => {
    const routed = plan();
    const assignment = routed.assignments[0];
    if (assignment === undefined) throw new Error("missing assignment");
    const draft = assignmentEditorDraft(assignment);
    expect(assignmentOverrides(routed, [draft])).toEqual([]);
    expect(
      assignmentOverrides(routed, [
        { ...draft, model: "other", thinkingLevel: "high", prompt: "  Narrower prompt  " },
      ]),
    ).toEqual([
      {
        subtaskId: "build",
        model: "other",
        thinkingLevel: "high",
        prompt: "Narrower prompt",
      },
    ]);
  });
});

describe("run timing", () => {
  it("freezes elapsed time when the member finishes", () => {
    expect(
      memberElapsedLabel(
        {
          status: "completed",
          startedAt: "2026-12-09T00:00:00.000Z",
          completedAt: "2026-12-09T00:00:12.000Z",
        },
        Date.parse("2026-12-09T00:10:00.000Z"),
      ),
    ).toBe("12s");
    expect(isTerminalTeamRun("running")).toBe(false);
    expect(isTerminalTeamRun("cancelled")).toBe(true);
    expect(canCancelMember("running")).toBe(true);
    expect(canReassignMember("failed")).toBe(true);
    expect(canReassignMember("running")).toBe(false);
  });

  it("keeps the newer snapshot when a list and a stream disagree", () => {
    const older = {
      runId: "run-1",
      updatedAt: "2026-12-09T00:00:00.000Z",
    } as TeamRunSnapshot;
    const newer = { ...older, updatedAt: "2026-12-09T00:00:05.000Z" };
    expect(mergeTeamRuns([newer], [older])).toEqual([newer]);
  });
});
