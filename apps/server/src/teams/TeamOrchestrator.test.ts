import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import {
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  ThreadId,
  type ServerProvider,
} from "@t3tools/contracts";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Result from "effect/Result";
import * as Stream from "effect/Stream";

import type { TeamRunSnapshot } from "../../../../packages/contracts/src/agentTeam.ts";
import * as ServerConfig from "../config.ts";
import * as TaskAutoRouter from "./TaskAutoRouter.ts";
import * as Orchestrator from "./TeamOrchestrator.ts";
import * as Store from "./TeamStore.ts";
import * as Executor from "./TeamSubtaskExecutor.ts";

const provider: ServerProvider = {
  driver: ProviderDriverKind.make("omp"),
  instanceId: ProviderInstanceId.make("team-omp"),
  enabled: true,
  installed: true,
  status: "ready",
  version: null,
  auth: { status: "authenticated" },
  checkedAt: "2026-12-09T00:00:00.000Z",
  models: [
    {
      slug: "team-model",
      name: "Team Model",
      isCustom: false,
      isDefault: true,
      capabilities: null,
    },
    {
      slug: "alternate",
      name: "Alternate",
      isCustom: false,
      capabilities: {
        optionDescriptors: [
          {
            id: "thinking",
            label: "Thinking",
            type: "select",
            options: [{ id: "max", label: "Max" }],
          },
        ],
      },
    },
  ],
  skills: [],
  slashCommands: [],
};
const objective =
  "@team:fullstack-squad Implement a React UI and backend API for a distributed migration.";
const projectId = ProjectId.make("test-project");

type ExecutionInput = Parameters<Executor.TeamSubtaskExecutor["Service"]["execute"]>[0];
type Attempt = Pick<ExecutionInput, "assignment" | "handoffs"> & {
  readonly result: Deferred.Deferred<Executor.TeamSubtaskResult>;
  readonly stopped: Deferred.Deferred<void>;
};

const makeHarness = Effect.fn("TeamOrchestrator.test.makeHarness")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const home = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-orchestrator-" });
  const starts = yield* Queue.unbounded<Attempt>();
  let child = 0;
  const executor = Layer.succeed(Executor.TeamSubtaskExecutor, {
    resolveWorkspace: () =>
      Effect.succeed({
        projectId,
        cwd: home,
        availableProviders: [provider],
        canCreateWorktrees: true,
      }),
    execute: Effect.fn("TeamSubtaskExecutor.test.execute")(function* (input: ExecutionInput) {
      const result = yield* Deferred.make<Executor.TeamSubtaskResult>();
      const stopped = yield* Deferred.make<void>();
      yield* input.onStarted(ThreadId.make(`team:child-${++child}`)).pipe(Effect.orDie);
      yield* Queue.offer(starts, {
        assignment: input.assignment,
        handoffs: input.handoffs,
        result,
        stopped,
      });
      return yield* Deferred.await(result).pipe(
        Effect.onInterrupt(() => Deferred.succeed(stopped, undefined)),
      );
    }),
  });
  const store = Store.layer.pipe(Layer.provide(ServerConfig.layerTest(home, home)));
  const layer = Orchestrator.layer.pipe(
    Layer.provide(Layer.mergeAll(executor, store, TaskAutoRouter.layer)),
  );
  return { starts, layer, store };
});

function complete(attempt: Attempt, summary: string) {
  return Deferred.succeed(attempt.result, {
    status: "completed",
    summary,
    artifacts: [`/worktrees/${attempt.assignment.memberRole}`],
    toolCallsCount: 1,
  });
}

const observe = Effect.fn("TeamOrchestrator.test.observe")(function* (
  service: Orchestrator.TeamOrchestrator["Service"],
  runId: string,
) {
  const events = yield* Queue.unbounded<TeamRunSnapshot>();
  yield* service.events(runId).pipe(
    Stream.runForEach((snapshot) => Queue.offer(events, snapshot)),
    Effect.forkScoped,
  );
  return (condition: (snapshot: TeamRunSnapshot) => boolean) =>
    Effect.gen(function* () {
      while (true) {
        const snapshot = yield* Queue.take(events);
        if (condition(snapshot)) return snapshot;
      }
    });
});

it.effect(
  "holds approval, applies overrides, runs parallel worktrees, and streams downstream handoffs",
  () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness();
      yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.TeamOrchestrator;
        const run = yield* orchestrator.planRun({ objective, projectId });
        expect(run.status).toBe("awaiting_approval");
        expect(run.memberRuns.every((entry) => entry.status === "waiting_approval")).toBe(true);
        const next = yield* observe(orchestrator, run.runId);
        expect(yield* next(() => true)).toEqual(run);

        const backend = run.plan.assignments.find(
          (entry) => entry.memberRole === "backend-engineer",
        )!;
        const invalid = yield* orchestrator
          .approveRun(run.runId, [{ subtaskId: backend.subtaskId, model: "missing" }])
          .pipe(Effect.result);
        expect(Result.isFailure(invalid) && invalid.failure).toMatchObject({
          reason: "model_unavailable",
        });
        expect((yield* orchestrator.getRun(run.runId)).status).toBe("awaiting_approval");
        yield* orchestrator.approveRun(run.runId, [
          {
            subtaskId: backend.subtaskId,
            model: "alternate",
            thinkingLevel: "max",
            prompt: "Use the approved brief.",
          },
        ]);
        const architect = yield* Queue.take(harness.starts);
        expect(architect.assignment.memberRole).toBe("architect");
        expect(architect.handoffs).toHaveLength(0);
        yield* complete(architect, "API and UI contract");

        const implementers = [yield* Queue.take(harness.starts), yield* Queue.take(harness.starts)];
        expect(new Set(implementers.map(({ assignment }) => assignment.memberRole))).toEqual(
          new Set(["backend-engineer", "frontend-engineer"]),
        );
        expect(
          implementers.every(
            ({ assignment, handoffs }) =>
              assignment.workspaceIsolation === "worktree" &&
              handoffs[0]?.summary === "API and UI contract",
          ),
        ).toBe(true);
        expect(
          implementers.find(({ assignment }) => assignment.subtaskId === backend.subtaskId)
            ?.assignment,
        ).toMatchObject({
          model: "alternate",
          thinkingLevel: "max",
          prompt: "Use the approved brief.",
        });
        const running = yield* next(
          (snapshot) =>
            snapshot.memberRuns.filter(
              (entry) => entry.status === "running" && entry.childThreadId !== undefined,
            ).length === 2,
        );
        expect(
          running.memberRuns.find((entry) => entry.memberRole === "code-reviewer")?.status,
        ).toBe("blocked");
        for (const implementer of implementers)
          yield* complete(implementer, `${implementer.assignment.memberRole} delivered`);

        const reviewer = yield* Queue.take(harness.starts);
        expect(reviewer.assignment.memberRole).toBe("code-reviewer");
        expect(reviewer.handoffs.map((entry) => entry.summary)).toEqual(
          expect.arrayContaining([
            "API and UI contract",
            "backend-engineer delivered",
            "frontend-engineer delivered",
          ]),
        );
        yield* complete(reviewer, "Review complete");
        const ended = yield* next((snapshot) => snapshot.status === "completed");
        expect(
          ended.memberRuns.every((entry) => entry.status === "completed" && entry.childThreadId),
        ).toBe(true);
        expect(yield* orchestrator.getRun(run.runId)).toEqual(ended);
      }).pipe(Effect.provide(harness.layer));
    }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect(
  "keeps unaffected branches running, then unblocks dependents after a failed member is reassigned",
  () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness();
      yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.TeamOrchestrator;
        const run = yield* orchestrator.planRun({ objective, executionMode: "auto", projectId });
        expect(run.status).toBe("running");
        const next = yield* observe(orchestrator, run.runId);
        yield* complete(yield* Queue.take(harness.starts), "Architecture");
        const attempts = [yield* Queue.take(harness.starts), yield* Queue.take(harness.starts)];
        const backend = attempts.find(
          ({ assignment }) => assignment.memberRole === "backend-engineer",
        )!;
        const frontend = attempts.find(
          ({ assignment }) => assignment.memberRole === "frontend-engineer",
        )!;
        yield* Deferred.succeed(backend.result, {
          status: "failed",
          error: "Provider rejected the request",
        });
        const failedBranch = yield* next((snapshot) =>
          snapshot.memberRuns.some(
            (entry) =>
              entry.subtaskId === backend.assignment.subtaskId && entry.status === "failed",
          ),
        );
        expect(failedBranch.status).toBe("running");
        expect(
          failedBranch.memberRuns.find((entry) => entry.subtaskId === frontend.assignment.subtaskId)
            ?.status,
        ).toBe("running");
        yield* complete(frontend, "UI complete");
        const failed = yield* next((snapshot) => snapshot.status === "failed");
        expect(
          failed.memberRuns.find((entry) => entry.memberRole === "code-reviewer"),
        ).toMatchObject({
          status: "blocked",
          error: "An upstream dependency did not complete.",
        });
        yield* orchestrator.reassignSubtask(run.runId, backend.assignment.subtaskId, {
          model: "alternate",
          thinkingLevel: "max",
        });
        const retry = yield* Queue.take(harness.starts);
        expect(retry.assignment).toMatchObject({
          subtaskId: backend.assignment.subtaskId,
          model: "alternate",
          thinkingLevel: "max",
        });
        yield* complete(retry, "API complete");
        const reviewer = yield* Queue.take(harness.starts);
        expect(reviewer.handoffs.map((entry) => entry.summary)).toEqual(
          expect.arrayContaining(["UI complete", "API complete"]),
        );
        yield* complete(reviewer, "Review complete");
        expect((yield* next((snapshot) => snapshot.status === "completed")).handoffs).toHaveLength(
          6,
        );
      }).pipe(Effect.provide(harness.layer));
    }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect(
  "interrupts a cancelled subtask, supports retry, and cancels the whole run without starting dependents",
  () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness();
      yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.TeamOrchestrator;
        const run = yield* orchestrator.planRun({ objective, executionMode: "auto", projectId });
        const first = yield* Queue.take(harness.starts);
        const cancelled = yield* orchestrator.cancelSubtask(run.runId, first.assignment.subtaskId);
        yield* Deferred.await(first.stopped);
        expect(cancelled.memberRuns[0]?.status).toBe("cancelled");
        expect(cancelled.memberRuns.slice(1).every((entry) => entry.status === "blocked")).toBe(
          true,
        );
        yield* orchestrator.reassignSubtask(run.runId, first.assignment.subtaskId, {
          prompt: "Retry with a smaller plan",
        });
        const retry = yield* Queue.take(harness.starts);
        expect(retry.assignment.prompt).toBe("Retry with a smaller plan");
        const ended = yield* orchestrator.cancelRun(run.runId);
        yield* Deferred.await(retry.stopped);
        expect(ended.status).toBe("cancelled");
        expect(ended.memberRuns.every((entry) => entry.status === "cancelled")).toBe(true);
      }).pipe(Effect.provide(harness.layer));
    }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect(
  "retains an approval across restart and settles interrupted execution from persisted history",
  () =>
    Effect.gen(function* () {
      const harness = yield* makeHarness();
      const { waitingId, runningId } = yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.TeamOrchestrator;
        const waiting = yield* orchestrator.planRun({
          objective: "@agent:qa-verifier Verify the layout",
          projectId,
        });
        const running = yield* orchestrator.planRun({
          objective,
          projectId,
          executionMode: "auto",
        });
        yield* Queue.take(harness.starts);
        return { waitingId: waiting.runId, runningId: running.runId };
      }).pipe(Effect.provide(harness.layer));

      yield* Effect.gen(function* () {
        const orchestrator = yield* Orchestrator.TeamOrchestrator;
        expect(yield* orchestrator.getRun(waitingId)).toMatchObject({
          status: "awaiting_approval",
          teamId: "rapid-ui-sprint",
        });
        expect(yield* orchestrator.getRun(runningId)).toMatchObject({
          status: "failed",
          memberRuns: expect.arrayContaining([
            expect.objectContaining({
              status: "failed",
              error: expect.stringContaining("server restart"),
            }),
          ]),
        });
      }).pipe(Effect.provide(Layer.fresh(harness.layer)));
    }).pipe(Effect.provide(NodeServices.layer)),
);
