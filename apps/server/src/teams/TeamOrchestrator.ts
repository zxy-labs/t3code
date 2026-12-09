import { randomUuidV4 } from "@t3tools/provider-core/server/randomUuid";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import {
  parseExplicitTeamInvocation,
  type TeamAssignmentChanges,
  type TeamAssignmentOverride,
  type TeamHandoffRecord,
  type TeamMemberRunState,
  type TeamRoutingPlan,
  type TeamRunInput,
  type TeamRunSnapshot,
  type TeamSubtaskAssignment,
} from "../../../../packages/contracts/src/agentTeam.ts";
import * as TaskAutoRouter from "./TaskAutoRouter.ts";
import * as TeamStore from "./TeamStore.ts";
import * as TeamSubtaskExecutor from "./TeamSubtaskExecutor.ts";

export class TeamRunError extends Schema.TaggedError<TeamRunError>()("TeamRunError", {
  reason: Schema.Literals([
    "team_not_found",
    "run_not_found",
    "subtask_not_found",
    "invalid_invocation",
    "invalid_state",
    "invalid_overrides",
  ]),
}) {
  override get message() {
    switch (this.reason) {
      case "team_not_found":
        return "Team not found.";
      case "run_not_found":
        return "Team run not found.";
      case "subtask_not_found":
        return "Subtask not found.";
      case "invalid_invocation":
        return "Provide a team or specialist and a task prompt.";
      case "invalid_state":
        return "The team run or subtask cannot make that transition.";
      case "invalid_overrides":
        return "Each override must identify a different subtask in the plan.";
    }
  }
}

type TeamOrchestrationError =
  | TeamRunError
  | TeamStore.TeamStoreError
  | TaskAutoRouter.TeamRoutingError
  | TeamSubtaskExecutor.TeamWorkspaceError
  | TeamSubtaskExecutor.TeamExecutionError;

type StartRun = (
  runId: string,
  overrides?: ReadonlyArray<TeamAssignmentOverride>,
) => Effect.Effect<TeamRunSnapshot, TeamOrchestrationError>;

export class TeamOrchestrator extends Context.Service<
  TeamOrchestrator,
  {
    readonly previewPlan: (
      input: TeamRunInput,
    ) => Effect.Effect<TeamRoutingPlan, TeamOrchestrationError>;
    readonly planRun: (
      input: TeamRunInput,
    ) => Effect.Effect<TeamRunSnapshot, TeamOrchestrationError>;
    readonly startRun: StartRun;
    readonly approveRun: StartRun;
    readonly listRuns: () => Effect.Effect<
      ReadonlyArray<TeamRunSnapshot>,
      TeamStore.TeamStoreError
    >;
    readonly getRun: (
      runId: string,
    ) => Effect.Effect<TeamRunSnapshot, TeamRunError | TeamStore.TeamStoreError>;
    readonly cancelRun: (
      runId: string,
    ) => Effect.Effect<TeamRunSnapshot, TeamRunError | TeamStore.TeamStoreError>;
    readonly cancelSubtask: (
      runId: string,
      subtaskId: string,
    ) => Effect.Effect<TeamRunSnapshot, TeamRunError | TeamStore.TeamStoreError>;
    readonly reassignSubtask: (
      runId: string,
      subtaskId: string,
      changes: TeamAssignmentChanges,
    ) => Effect.Effect<TeamRunSnapshot, TeamOrchestrationError>;
    readonly events: (
      runId: string,
    ) => Stream.Stream<TeamRunSnapshot, TeamRunError | TeamStore.TeamStoreError>;
  }
>()("t3/teams/TeamOrchestrator") {}

const now = DateTime.now.pipe(Effect.map(DateTime.formatIso));
const INITIAL_SUBTASK_STATUS = "waiting_approval";

function memberRun(
  assignment: TeamSubtaskAssignment,
  status: TeamMemberRunState["status"],
): TeamMemberRunState {
  const {
    subtaskId,
    memberId,
    memberName,
    memberRole,
    title,
    providerInstanceId,
    model,
    thinkingLevel,
    workspaceIsolation,
    dependsOn,
  } = assignment;
  return {
    subtaskId,
    memberId,
    memberName,
    memberRole,
    title,
    providerInstanceId,
    model,
    thinkingLevel,
    workspaceIsolation,
    dependsOn,
    status,
  };
}

function isUnstarted(subtask: TeamMemberRunState) {
  return (
    subtask.status === "pending" ||
    subtask.status === "blocked" ||
    subtask.status === INITIAL_SUBTASK_STATUS
  );
}

function replaceSubtask(run: TeamRunSnapshot, subtask: TeamMemberRunState) {
  return run.memberRuns.map((entry) => (entry.subtaskId === subtask.subtaskId ? subtask : entry));
}

const make = Effect.gen(function* () {
  const store = yield* TeamStore.TeamStore;
  const router = yield* TaskAutoRouter.TaskAutoRouter;
  const executor = yield* TeamSubtaskExecutor.TeamSubtaskExecutor;
  const scope = yield* Scope.make("parallel");
  const lock = yield* Semaphore.make(1);
  const updates = yield* PubSub.sliding<TeamRunSnapshot>(256);
  const active = new Map<string, Map<string, Fiber.Fiber<void>>>();
  let initialized = false;
  let closing = false;
  yield* Effect.addFinalizer((exit) => {
    closing = true;
    return Scope.close(scope, exit);
  });

  const publish = Effect.fn("TeamOrchestrator.publish")(function* (run: TeamRunSnapshot) {
    yield* store.saveRun(run);
    yield* PubSub.publish(updates, run);
    return run;
  });

  const initialize = Effect.fn("TeamOrchestrator.initialize")(function* () {
    if (initialized) return;
    const runs = yield* store.listRuns();
    const ended = yield* now;
    // A server restart loses the team scheduler. Existing child threads retain their own history.
    for (const run of runs) {
      if (run.status !== "planning" && run.status !== "running") continue;
      yield* publish({
        ...run,
        status: "failed",
        updatedAt: ended,
        completedAt: ended,
        memberRuns: run.memberRuns.map((subtask) =>
          subtask.status === "running" || isUnstarted(subtask)
            ? {
                ...subtask,
                status: subtask.status === "blocked" ? "blocked" : "failed",
                completedAt: ended,
                error: "The team run was interrupted by a server restart.",
              }
            : subtask,
        ),
      });
    }
    initialized = true;
  }, Effect.uninterruptible);

  const readRun = Effect.fn("TeamOrchestrator.readRun")(function* (runId: string) {
    yield* initialize();
    const run = yield* store.getRun(runId);
    if (run === undefined) return yield* new TeamRunError({ reason: "run_not_found" });
    return run;
  });

  const prepare = Effect.fn("TeamOrchestrator.prepare")(function* (input: TeamRunInput) {
    const invocation = parseExplicitTeamInvocation(input.objective);
    if (invocation === undefined && /^\s*@(team|agent):/iu.test(input.objective)) {
      return yield* new TeamRunError({ reason: "invalid_invocation" });
    }
    const objective = invocation?.prompt ?? input.objective;
    const explicitMemberId =
      invocation?.kind === "agent" ? invocation.target : input.explicitMemberId;
    const selector = invocation?.kind === "team" ? invocation.target.toLowerCase() : input.teamId;
    let team = yield* store.getTeam(selector ?? TaskAutoRouter.defaultTeamSlug(objective));
    if (
      selector === undefined &&
      explicitMemberId !== undefined &&
      (team === undefined ||
        TaskAutoRouter.matchingTeamMember(team, explicitMemberId) === undefined)
    ) {
      team = (yield* store.listTeams()).find(
        (candidate) => TaskAutoRouter.matchingTeamMember(candidate, explicitMemberId) !== undefined,
      );
      if (team === undefined)
        return yield* new TaskAutoRouter.TeamRoutingError({ reason: "member_not_found" });
    }
    if (team === undefined) return yield* new TeamRunError({ reason: "team_not_found" });
    const workspace = yield* executor.resolveWorkspace(input);
    const plan = yield* router.route({
      objective,
      team:
        input.executionMode === undefined ? team : { ...team, executionMode: input.executionMode },
      availableProviders: workspace.availableProviders,
      projectCwd: workspace.cwd,
      canCreateWorktrees: workspace.canCreateWorktrees,
      ...(explicitMemberId === undefined ? {} : { explicitMemberId }),
    });
    return { team, workspace, plan };
  });

  const patchAssignment = Effect.fn("TeamOrchestrator.patchAssignment")(function* (
    assignment: TeamSubtaskAssignment,
    changes: TeamAssignmentChanges,
    providers: TeamSubtaskExecutor.TeamExecutionWorkspace["availableProviders"],
  ) {
    const id = changes.providerInstanceId ?? assignment.providerInstanceId;
    const provider = providers.find(
      (candidate) => candidate.instanceId === id && TaskAutoRouter.isRoutableProvider(candidate),
    );
    const matching = provider?.models.find(
      (candidate) => candidate.slug === (changes.model ?? assignment.model),
    );
    const model =
      matching ??
      (changes.model === undefined && id !== assignment.providerInstanceId
        ? (provider?.models.find((candidate) => candidate.isDefault) ?? provider?.models[0])
        : undefined);
    if (provider === undefined || model === undefined) {
      return yield* new TaskAutoRouter.TeamRoutingError({ reason: "model_unavailable" });
    }
    const thinking = TaskAutoRouter.resolveTeamThinking(
      model,
      changes.thinkingLevel ?? assignment.thinkingLevel,
    );
    const reasoning =
      thinking.option === undefined
        ? "the provider's default thinking"
        : `${thinking.level} thinking via ${thinking.option.id}`;
    return {
      ...assignment,
      ...changes,
      providerInstanceId: id,
      model: model.slug,
      driverKind: provider.driver,
      thinkingLevel: thinking.level,
      rationale: `${assignment.memberName} will use ${model.name} on ${provider.displayName ?? provider.driver} with ${reasoning}.`,
    };
  });

  const reportStarted = Effect.fn("TeamOrchestrator.reportStarted")(
    function* (
      runId: string,
      subtaskId: string,
      threadId: NonNullable<TeamMemberRunState["childThreadId"]>,
    ) {
      const run = yield* store.getRun(runId);
      const subtask = run?.memberRuns.find((entry) => entry.subtaskId === subtaskId);
      if (
        run === undefined ||
        subtask === undefined ||
        (subtask.status !== "running" && subtask.status !== "cancelled")
      )
        return;
      yield* publish({
        ...run,
        memberRuns: replaceSubtask(run, { ...subtask, childThreadId: threadId }),
        updatedAt: yield* now,
      });
    },
    Effect.uninterruptible,
    lock.withPermit,
  );

  const finish = Effect.fn("TeamOrchestrator.finish")(
    function* (
      runId: string,
      subtaskId: string,
      exit: Exit.Exit<
        TeamSubtaskExecutor.TeamSubtaskResult,
        TeamSubtaskExecutor.TeamWorkspaceError | TeamSubtaskExecutor.TeamExecutionError
      >,
    ): Effect.fn.Return<void, TeamStore.TeamStoreError> {
      if (closing) return;
      const running = active.get(runId);
      running?.delete(subtaskId);
      if (running?.size === 0) active.delete(runId);
      const run = yield* store.getRun(runId);
      if (run?.status !== "running") return;
      const subtask = run.memberRuns.find((entry) => entry.subtaskId === subtaskId);
      if (subtask === undefined) return;
      if (subtask.status !== "running") {
        yield* schedule(run);
        return;
      }
      const stamp = yield* now;
      let next: TeamMemberRunState;
      let handoffs = run.handoffs;
      if (Exit.isSuccess(exit) && exit.value.status === "completed") {
        const { summary, artifacts, toolCallsCount } = exit.value;
        next = {
          ...subtask,
          status: "completed",
          summary,
          completedAt: stamp,
          ...(toolCallsCount === undefined ? {} : { toolCallsCount }),
        };
        const downstream = run.memberRuns.filter((entry) => entry.dependsOn.includes(subtaskId));
        const destinations =
          downstream.length > 0 ? downstream.map((entry) => entry.subtaskId) : [undefined];
        const delivered = yield* Effect.forEach(destinations, (toSubtaskId) =>
          Effect.map(randomUuidV4, (id): TeamHandoffRecord => ({
            id,
            fromSubtaskId: subtaskId,
            fromMemberName: subtask.memberName,
            ...(toSubtaskId === undefined ? {} : { toSubtaskId }),
            summary,
            artifacts,
            createdAt: stamp,
          })),
        );
        handoffs = [...handoffs, ...delivered];
      } else {
        const outcome = Exit.isSuccess(exit) ? exit.value : undefined;
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          yield* Effect.logWarning("Team subtask failed.", { cause: exit.cause, runId, subtaskId });
        }
        const error =
          outcome !== undefined && outcome.status !== "completed"
            ? outcome.error
            : Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)
              ? "The team subtask was interrupted."
              : "The team subtask could not complete. See the server logs or child thread.";
        next = {
          ...subtask,
          status: outcome?.status === "cancelled" ? "cancelled" : "failed",
          error,
          completedAt: stamp,
        };
      }
      yield* schedule({ ...run, memberRuns: replaceSubtask(run, next), handoffs });
    },
    Effect.uninterruptible,
    lock.withPermit,
  );

  const schedule = Effect.fn("TeamOrchestrator.schedule")(function* (
    run: TeamRunSnapshot,
  ): Effect.fn.Return<TeamRunSnapshot, TeamStore.TeamStoreError> {
    const stamp = yield* now;
    const running = active.get(run.runId) ?? new Map<string, Fiber.Fiber<void>>();
    const byId = new Map(run.memberRuns.map((subtask) => [subtask.subtaskId, subtask]));
    const ready = run.memberRuns.filter(
      (subtask) =>
        isUnstarted(subtask) &&
        subtask.dependsOn.every((id) => byId.get(id)?.status === "completed"),
    );
    const sharedActive = run.memberRuns.some(
      (entry) => running.has(entry.subtaskId) && entry.workspaceIsolation === "shared",
    );
    const first = ready[0];
    const start =
      first === undefined || sharedActive
        ? []
        : first.workspaceIsolation === "shared"
          ? running.size === 0
            ? [first]
            : []
          : ready.filter((subtask) => subtask.workspaceIsolation === "worktree");
    const started = new Set(start.map((subtask) => subtask.subtaskId));

    const settling = ready.length === 0 && running.size === 0;
    const status = settling
      ? run.memberRuns.every((entry) => entry.status === "completed")
        ? "completed"
        : "failed"
      : "running";
    const next = yield* publish({
      ...run,
      status,
      updatedAt: stamp,
      ...(settling ? { completedAt: stamp } : {}),
      memberRuns: run.memberRuns.map((entry) => {
        if (started.has(entry.subtaskId)) return { ...entry, status: "running", startedAt: stamp };
        if (!isUnstarted(entry)) return entry;
        const reset = memberRun(
          run.plan.assignments.find((assignment) => assignment.subtaskId === entry.subtaskId)!,
          entry.dependsOn.some((id) => byId.get(id)?.status !== "completed")
            ? "blocked"
            : "pending",
        );
        return settling
          ? { ...reset, completedAt: stamp, error: "An upstream dependency did not complete." }
          : reset;
      }),
    });

    for (const subtask of start) {
      const assignment = run.plan.assignments.find(
        (entry) => entry.subtaskId === subtask.subtaskId,
      )!;
      const fiber = yield* executor
        .execute({
          workspace: run,
          assignment,
          handoffs: run.handoffs.filter((handoff) => handoff.toSubtaskId === subtask.subtaskId),
          onStarted: (threadId) => reportStarted(run.runId, assignment.subtaskId, threadId),
        })
        .pipe(
          Effect.interruptible,
          Effect.onExit((exit) =>
            finish(run.runId, subtask.subtaskId, exit).pipe(
              Effect.catch((cause) =>
                Effect.logError("Failed to save the team subtask outcome.", {
                  cause,
                  runId: run.runId,
                }),
              ),
            ),
          ),
          Effect.ignore,
          Effect.forkIn(scope, { startImmediately: true }),
        );
      running.set(subtask.subtaskId, fiber);
      active.set(run.runId, running);
    }
    return next;
  });

  const startRun: TeamOrchestrator["Service"]["startRun"] = Effect.fn("TeamOrchestrator.startRun")(
    function* (runId, overrides = []) {
      const run = yield* readRun(runId);
      if (run.status === "running" || run.status === "completed") {
        if (overrides.length === 0) return run;
        return yield* new TeamRunError({ reason: "invalid_state" });
      }
      if (run.status !== "awaiting_approval")
        return yield* new TeamRunError({ reason: "invalid_state" });
      const byId = new Map(overrides.map(({ subtaskId, ...changes }) => [subtaskId, changes]));
      if (
        byId.size !== overrides.length ||
        overrides.some(
          ({ subtaskId }) =>
            !run.plan.assignments.some((assignment) => assignment.subtaskId === subtaskId),
        )
      )
        return yield* new TeamRunError({ reason: "invalid_overrides" });
      const workspace = yield* executor.resolveWorkspace(run);
      const assignments = yield* Effect.forEach(run.plan.assignments, (assignment) => {
        if (
          run.memberRuns.some(
            (entry) => entry.subtaskId === assignment.subtaskId && entry.status === "cancelled",
          )
        ) {
          return Effect.succeed(assignment);
        }
        const changes = byId.get(assignment.subtaskId);
        if (changes !== undefined)
          return patchAssignment(assignment, changes, workspace.availableProviders);
        const provider = workspace.availableProviders.find(
          (entry) => entry.instanceId === assignment.providerInstanceId,
        );
        return provider?.models.some((entry) => entry.slug === assignment.model)
          ? Effect.succeed(assignment)
          : Effect.fail(new TaskAutoRouter.TeamRoutingError({ reason: "model_unavailable" }));
      });
      return yield* schedule({
        ...run,
        plan: { ...run.plan, assignments },
        memberRuns: assignments.map(
          (assignment) =>
            run.memberRuns.find(
              (entry) => entry.subtaskId === assignment.subtaskId && entry.status === "cancelled",
            ) ?? memberRun(assignment, "pending"),
        ),
      });
    },
    Effect.uninterruptible,
    lock.withPermit,
  );

  const cancel = Effect.fn("TeamOrchestrator.cancel")(function* (
    runId: string,
    subtaskId?: string,
  ) {
    const result = yield* Effect.gen(function* () {
      const run = yield* readRun(runId);
      const selected =
        subtaskId === undefined
          ? undefined
          : run.memberRuns.find((entry) => entry.subtaskId === subtaskId);
      if (subtaskId !== undefined && selected === undefined)
        return yield* new TeamRunError({ reason: "subtask_not_found" });
      const children = active.get(runId);
      const toStop =
        selected === undefined
          ? [...(children?.values() ?? [])]
          : [...(children?.entries() ?? [])]
              .filter(([id]) => id === selected.subtaskId)
              .map(([, fiber]) => fiber);
      if (
        TeamStore.isTerminalTeamRun(run) ||
        selected?.status === "completed" ||
        selected?.status === "failed" ||
        selected?.status === "cancelled"
      ) {
        return { run, toStop };
      }
      const stamp = yield* now;
      const memberRuns = run.memberRuns.map((entry): TeamMemberRunState =>
        (selected === undefined || entry.subtaskId === selected.subtaskId) &&
        (entry.status === "running" || isUnstarted(entry))
          ? { ...entry, status: "cancelled", completedAt: stamp }
          : entry,
      );
      const next = { ...run, memberRuns, updatedAt: stamp };
      const saved =
        subtaskId === undefined
          ? yield* publish({ ...next, status: "cancelled", completedAt: stamp })
          : run.status === "running"
            ? yield* schedule(next)
            : yield* publish(next);
      return { run: saved, toStop };
    }).pipe(lock.withPermit);
    if (result.toStop.length === 0) return result.run;
    yield* Effect.forEach(result.toStop, Fiber.interrupt, {
      concurrency: "unbounded",
      discard: true,
    });
    return yield* readRun(runId).pipe(lock.withPermit);
  }, Effect.uninterruptible);

  return TeamOrchestrator.of({
    previewPlan: Effect.fn("TeamOrchestrator.previewPlan")((input) =>
      prepare(input).pipe(Effect.map(({ plan }) => plan)),
    ),
    planRun: Effect.fn("TeamOrchestrator.planRun")(function* (input) {
      const { team, workspace, plan } = yield* prepare(input);
      const stamp = yield* now;
      const run: TeamRunSnapshot = {
        runId: yield* randomUuidV4,
        teamId: team.id,
        teamName: team.name,
        ...(input.parentThreadId === undefined ? {} : { parentThreadId: input.parentThreadId }),
        projectId: workspace.projectId,
        cwd: workspace.cwd,
        objective: plan.objective,
        status: "awaiting_approval",
        plan,
        handoffs: [],
        memberRuns: plan.assignments.map((assignment) =>
          memberRun(assignment, INITIAL_SUBTASK_STATUS),
        ),
        createdAt: stamp,
        updatedAt: stamp,
      };
      return yield* Effect.gen(function* () {
        yield* initialize();
        return plan.executionMode === "approval" ? yield* publish(run) : yield* schedule(run);
      }).pipe(Effect.uninterruptible, lock.withPermit);
    }),
    startRun,
    approveRun: startRun,
    listRuns: Effect.fn("TeamOrchestrator.listRuns")(() =>
      initialize().pipe(Effect.andThen(store.listRuns()), lock.withPermit),
    ),
    getRun: Effect.fn("TeamOrchestrator.getRun")(readRun, lock.withPermit),
    cancelRun: Effect.fn("TeamOrchestrator.cancelRun")((runId) => cancel(runId)),
    cancelSubtask: Effect.fn("TeamOrchestrator.cancelSubtask")((runId, subtaskId) =>
      cancel(runId, subtaskId),
    ),
    reassignSubtask: Effect.fn("TeamOrchestrator.reassignSubtask")(
      function* (runId, subtaskId, changes) {
        const run = yield* readRun(runId);
        const subtask = run.memberRuns.find((entry) => entry.subtaskId === subtaskId);
        if (subtask === undefined) return yield* new TeamRunError({ reason: "subtask_not_found" });
        if (
          run.status === "cancelled" ||
          run.status === "awaiting_approval" ||
          active.get(runId)?.has(subtaskId) ||
          (subtask.status !== "failed" && subtask.status !== "cancelled")
        )
          return yield* new TeamRunError({ reason: "invalid_state" });
        const workspace = yield* executor.resolveWorkspace(run);
        const original = run.plan.assignments.find(
          (assignment) => assignment.subtaskId === subtaskId,
        )!;
        const assignment = yield* patchAssignment(original, changes, workspace.availableProviders);
        const { completedAt: _completedAt, ...remaining } = run;
        return yield* schedule({
          ...remaining,
          status: "running",
          plan: {
            ...run.plan,
            assignments: run.plan.assignments.map((entry) =>
              entry.subtaskId === subtaskId ? assignment : entry,
            ),
          },
          memberRuns: replaceSubtask(run, memberRun(assignment, "pending")),
        });
      },
      Effect.uninterruptible,
      lock.withPermit,
    ),
    events: (runId) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const run = yield* readRun(runId);
          const isTerminal = (status: TeamRunSnapshot["status"]) => status === "completed";
          if (isTerminal(run.status)) {
            return Stream.succeed(run);
          }
          const subscription = yield* PubSub.subscribe(updates);
          return Stream.concat(
            Stream.succeed(run),
            Stream.fromSubscription(subscription).pipe(
              Stream.filter((item) => item.runId === runId),
            ),
          ).pipe(Stream.takeUntil((item) => isTerminal(item.status)));
        }).pipe(lock.withPermit),
      ),
  });
});

export const layer = Layer.effect(TeamOrchestrator, make);
