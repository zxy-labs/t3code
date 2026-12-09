import { expect, it } from "@effect/vitest";
import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ServerProvider,
  type ServerProviderModel,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";

import { builtInTeams } from "./builtInTeams.ts";
import * as Router from "./TaskAutoRouter.ts";

function model(
  slug: string,
  id: string,
  levels: ReadonlyArray<string>,
  declared = false,
): ServerProviderModel {
  return {
    slug,
    name: slug,
    isCustom: false,
    capabilities: {
      optionDescriptors: [
        {
          id,
          label: "Reasoning",
          type: "select",
          ...(declared ? { role: "reasoning" } : {}),
          options: levels.map((level) => ({ id: level, label: level })),
        },
      ],
    },
  };
}

const codexModel = model("gpt-6.2-sol", "reasoningEffort", ["low", "medium", "high", "xhigh"]);
const haiku = model("claude-haiku", "effort", ["low", "medium"]);
const opus = model("claude-opus", "effort", ["low", "medium", "high"]);
const ompModel = model("local/slow", "thinking", ["off", "low", "medium", "high", "max", "auto"]);
const makeProvider = (
  driver: string,
  models: ReadonlyArray<ServerProviderModel>,
): ServerProvider => ({
  driver: ProviderDriverKind.make(driver),
  instanceId: ProviderInstanceId.make(driver),
  models,
  enabled: true,
  installed: true,
  version: null,
  status: "ready",
  auth: { status: "authenticated" },
  checkedAt: "2026-12-09T00:00:00.000Z",
  slashCommands: [],
  skills: [],
});
const codex = makeProvider("codex", [codexModel]);
const claude = makeProvider("claudeAgent", [haiku, opus]);
const omp = { ...makeProvider("omp", [ompModel]), supportsTextGeneration: false };

const fullstack = builtInTeams[0]!;
const refactor = builtInTeams[1]!;
const ui = builtInTeams[2]!;
const availableProviders = [codex, claude, omp];

it.effect(
  "routes trivial edits to a single fast model and leaves review-only requests read-focused",
  () =>
    Effect.gen(function* () {
      const router = yield* Router.TaskAutoRouter;
      const quick = yield* router.route({
        objective: "Fix a README typo",
        team: fullstack,
        availableProviders,
        projectCwd: "/repo",
      });
      expect(quick.assignments).toEqual([
        expect.objectContaining({ model: "claude-haiku", thinkingLevel: "low", dependsOn: [] }),
      ]);
      const review = yield* router.route({
        objective: "Review the frontend and backend patch for regressions.",
        team: refactor,
        availableProviders,
        projectCwd: "/repo",
      });
      expect(review.assignments).toEqual([
        expect.objectContaining({ memberRole: "strict-reviewer", thinkingLevel: "high" }),
      ]);
    }).pipe(Effect.provide(Router.layer)),
);

it.effect("builds planning and review dependencies around parallel frontend and backend work", () =>
  Effect.gen(function* () {
    const router = yield* Router.TaskAutoRouter;
    const input = {
      objective: "Implement a React UI and backend API for a distributed migration.",
      team: fullstack,
      availableProviders,
      projectCwd: "/repo",
    };
    const { assignments } = yield* router.route(input);
    const [planning, backend, frontend, review] = assignments;
    expect(planning).toMatchObject({
      memberRole: "architect",
      dependsOn: [],
      thinkingLevel: "high",
    });
    expect(new Set([backend?.memberRole, frontend?.memberRole])).toEqual(
      new Set(["backend-engineer", "frontend-engineer"]),
    );
    expect(backend).toMatchObject({
      dependsOn: [planning!.subtaskId],
      workspaceIsolation: "worktree",
    });
    expect(frontend).toMatchObject({
      dependsOn: [planning!.subtaskId],
      workspaceIsolation: "worktree",
    });
    expect(review).toMatchObject({
      memberRole: "code-reviewer",
      dependsOn: [planning!.subtaskId, backend!.subtaskId, frontend!.subtaskId],
    });
    const plainFolder = yield* router.route({ ...input, canCreateWorktrees: false });
    expect(plainFolder.assignments.every((entry) => entry.workspaceIsolation === "shared")).toBe(
      true,
    );
  }).pipe(Effect.provide(Router.layer)),
);

it.effect("runs a UI design, implementation and QA sequence for a focused interface change", () =>
  Effect.gen(function* () {
    const router = yield* Router.TaskAutoRouter;
    const { assignments } = yield* router.route({
      objective: "Build a React settings page",
      team: ui,
      availableProviders,
      projectCwd: "/repo",
    });
    expect(assignments.map((entry) => entry.memberRole)).toEqual([
      "design-architect",
      "ui-engineer",
      "qa-verifier",
    ]);
    expect(assignments[2]?.dependsOn).toContain(assignments[1]?.subtaskId);
  }).pipe(Effect.provide(Router.layer)),
);

it.effect(
  "uses only enabled and available provider snapshots and honors explicit specialists",
  () =>
    Effect.gen(function* () {
      const router = yield* Router.TaskAutoRouter;
      const input = {
        objective: "Implement a complex backend API and UI",
        team: fullstack,
        explicitMemberId: "Frontend/UI Engineer",
        availableProviders: [
          { ...claude, enabled: false },
          { ...codex, availability: "unavailable" as const },
          omp,
        ],
        projectCwd: "/repo",
      };
      const plan = yield* router.route(input);
      expect(plan.assignments).toEqual([
        expect.objectContaining({
          memberRole: "frontend-engineer",
          driverKind: "omp",
          model: "local/slow",
          dependsOn: [],
          rationale: expect.stringContaining("explicitly selected"),
        }),
      ]);
      const absent = yield* router
        .route({ ...input, availableProviders: input.availableProviders.slice(0, 2) })
        .pipe(Effect.result);
      expect(Result.isFailure(absent) && absent.failure.reason).toBe("no_available_model");
      const disabled = yield* router
        .route({
          ...input,
          team: {
            ...fullstack,
            members: fullstack.members.map((member) => ({
              ...member,
              enabled: member.role !== "frontend-engineer",
            })),
          },
        })
        .pipe(Effect.result);
      expect(Result.isFailure(disabled) && disabled.failure.reason).toBe("member_not_found");
    }).pipe(Effect.provide(Router.layer)),
);

it("maps abstract thinking levels to advertised provider options and leaves mode controls alone", () => {
  const antigravityModel = model("gemini", "thought_level", ["speed", "deep", "Normal"], true);
  const antigravity = makeProvider("antigravity", [antigravityModel]);
  expect(Router.teamModelSelection(codex, codexModel, "max").options).toEqual([
    { id: "reasoningEffort", value: "xhigh" },
  ]);
  expect(Router.teamModelSelection(claude, opus, "high").options).toEqual([
    { id: "effort", value: "high" },
  ]);
  expect(Router.teamModelSelection(omp, ompModel, "off").options).toEqual([
    { id: "thinking", value: "off" },
  ]);
  expect(Router.teamModelSelection(omp, ompModel, "auto").options).toEqual([
    { id: "thinking", value: "auto" },
  ]);
  expect(Router.teamModelSelection(antigravity, antigravityModel, "high").options).toEqual([
    { id: "thought_level", value: "deep" },
  ]);
  const modeOnly: ServerProviderModel = {
    ...antigravityModel,
    capabilities: {
      optionDescriptors: [
        {
          id: "thinking",
          role: "mode",
          label: "Mode",
          type: "select",
          options: [{ id: "high", label: "High" }],
        },
      ],
    },
  };
  expect(Router.teamModelSelection(antigravity, modeOnly, "high").options).toBeUndefined();
});
