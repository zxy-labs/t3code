import {
  CommandId,
  MessageId,
  ProjectId,
  PROVIDER_SEND_TURN_MAX_INPUT_CHARS,
  ThreadId,
  type OrchestrationV2TurnItem,
  type ServerProvider,
} from "@t3tools/contracts";
import {
  SUBAGENT_RESULT_TURN_ITEM_TYPES,
  subagentResultForRun,
} from "@t3tools/provider-core/server/subagentProjection";
import { randomUuidV4 } from "@t3tools/provider-core/server/randomUuid";
import { normalizeProjectPathForComparison } from "@t3tools/shared/path";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type {
  TeamHandoffRecord,
  TeamRunInput,
  TeamSubtaskAssignment,
} from "../../../../packages/contracts/src/agentTeam.ts";
import * as Threads from "../orchestration-v2/ThreadManagementService.ts";
import * as ThreadLaunch from "../orchestration-v2/ThreadLaunchService.ts";
import * as ProjectService from "../project/ProjectService.ts";
import * as ProviderRegistry from "../provider/ProviderRegistry.ts";
import * as Git from "../vcs/GitVcsDriver.ts";
import { isRoutableProvider, teamModelSelection } from "./TaskAutoRouter.ts";
import type { TeamStoreError } from "./TeamStore.ts";

export class TeamWorkspaceError extends Schema.TaggedError<TeamWorkspaceError>()(
  "TeamWorkspaceError",
  {
    reason: Schema.Literals([
      "project_required",
      "project_not_found",
      "parent_not_found",
      "workspace_mismatch",
    ]),
  },
) {
  override get message() {
    switch (this.reason) {
      case "project_required":
        return "Select a registered project or a parent thread.";
      case "project_not_found":
        return "Team project not found.";
      case "parent_not_found":
        return "Team parent thread not found.";
      case "workspace_mismatch":
        return "The requested workspace does not match the team project or parent thread.";
    }
  }
}

export class TeamExecutionError extends Schema.TaggedError<TeamExecutionError>()(
  "TeamExecutionError",
  {
    stage: Schema.Literals(["workspace", "provider", "launch", "result"]),
    cause: Schema.Defect(),
  },
) {
  override get message() {
    switch (this.stage) {
      case "workspace":
        return "Could not resolve the subtask workspace.";
      case "provider":
        return "The assigned provider or model is no longer available in this project.";
      case "launch":
        return "Could not start the subtask thread.";
      case "result":
        return "Could not read the subtask result.";
    }
  }
}

export interface TeamExecutionWorkspace {
  readonly projectId: ProjectId;
  readonly cwd: string;
  readonly availableProviders: ReadonlyArray<ServerProvider>;
  readonly canCreateWorktrees: boolean;
}

export type TeamSubtaskResult =
  | {
      readonly status: "completed";
      readonly summary: string;
      readonly artifacts: ReadonlyArray<string>;
      readonly toolCallsCount?: number;
    }
  | { readonly status: "failed" | "cancelled"; readonly error: string };

export class TeamSubtaskExecutor extends Context.Service<
  TeamSubtaskExecutor,
  {
    readonly resolveWorkspace: (
      input: Pick<TeamRunInput, "projectId" | "parentThreadId" | "cwd">,
    ) => Effect.Effect<TeamExecutionWorkspace, TeamWorkspaceError | TeamExecutionError>;
    readonly execute: (input: {
      readonly workspace: Pick<TeamRunInput, "projectId" | "parentThreadId" | "cwd">;
      readonly assignment: TeamSubtaskAssignment;
      readonly handoffs: ReadonlyArray<TeamHandoffRecord>;
      readonly onStarted: (childThreadId: ThreadId) => Effect.Effect<void, TeamStoreError>;
    }) => Effect.Effect<TeamSubtaskResult, TeamWorkspaceError | TeamExecutionError>;
  }
>()("t3/teams/TeamSubtaskExecutor") {}

const samePath = (a: string, b: string) =>
  normalizeProjectPathForComparison(a) === normalizeProjectPathForComparison(b);

const toolItemTypes = new Set<OrchestrationV2TurnItem["type"]>([
  "command_execution",
  "dynamic_tool",
  "file_change",
  "file_search",
  "web_search",
  "subagent",
]);

const make = Effect.gen(function* () {
  const threads = yield* Threads.ThreadManagementService;
  const launches = yield* ThreadLaunch.ThreadLaunchService;
  const projects = yield* ProjectService.ProjectService;
  const providers = yield* ProviderRegistry.ProviderRegistry;
  const git = yield* Git.GitVcsDriver;

  const resolveLocation = Effect.fn("TeamSubtaskExecutor.resolveLocation")(function* (
    input: Pick<TeamRunInput, "projectId" | "parentThreadId" | "cwd">,
  ) {
    const workspaceError = (cause: unknown) =>
      new TeamExecutionError({ stage: "workspace", cause });
    const parent =
      input.parentThreadId === undefined
        ? null
        : yield* threads.getThreadShell(input.parentThreadId).pipe(Effect.mapError(workspaceError));
    if (input.parentThreadId !== undefined && (parent === null || parent.deletedAt !== null)) {
      return yield* new TeamWorkspaceError({ reason: "parent_not_found" });
    }
    if (parent !== null && input.projectId !== undefined && parent.projectId !== input.projectId) {
      return yield* new TeamWorkspaceError({ reason: "workspace_mismatch" });
    }
    const projectId = parent?.projectId ?? input.projectId;
    if (projectId === undefined && input.cwd === undefined)
      return yield* new TeamWorkspaceError({ reason: "project_required" });
    const found = yield* (
      projectId === undefined
        ? projects.getByWorkspaceRoot(input.cwd!)
        : projects.getById(projectId)
    ).pipe(Effect.mapError(workspaceError));
    if (Option.isNone(found)) return yield* new TeamWorkspaceError({ reason: "project_not_found" });
    const project = found.value;
    const cwd = parent?.worktreePath ?? project.workspaceRoot;
    if (
      input.cwd !== undefined &&
      !samePath(input.cwd, cwd) &&
      !samePath(input.cwd, project.workspaceRoot)
    ) {
      return yield* new TeamWorkspaceError({ reason: "workspace_mismatch" });
    }
    return { projectId: project.id, cwd, parent };
  });

  const getAvailable = Effect.fn("TeamSubtaskExecutor.getAvailable")(function* (
    projectId: ProjectId,
  ) {
    return yield* Effect.filter(
      (yield* providers.getProviders).filter(
        (provider) =>
          isRoutableProvider(provider) &&
          (provider.supportedRuntimeModes === undefined ||
            provider.supportedRuntimeModes.length === 0 ||
            provider.supportedRuntimeModes.includes("approval-required")),
      ),
      ({ instanceId }) => threads.isProviderInstanceEnabledForProject({ projectId, instanceId }),
      { concurrency: 8 },
    );
  });

  return TeamSubtaskExecutor.of({
    resolveWorkspace: Effect.fn("TeamSubtaskExecutor.resolveWorkspace")(function* (input) {
      const { projectId, cwd } = yield* resolveLocation(input);
      const canCreateWorktrees =
        (yield* launches.resolveClientWorkspaceStrategy({
          projectId,
          workspaceStrategy: { type: "worktree", baseRef: "HEAD" },
        })).type === "worktree";
      return {
        projectId,
        cwd,
        availableProviders: yield* getAvailable(projectId),
        canCreateWorktrees,
      };
    }),
    execute: Effect.fn("TeamSubtaskExecutor.execute")(function* ({
      workspace,
      assignment,
      handoffs,
      onStarted,
    }) {
      const { projectId, cwd, parent } = yield* resolveLocation(workspace);
      const provider = (yield* getAvailable(projectId)).find(
        (candidate) => candidate.instanceId === assignment.providerInstanceId,
      );
      const model = provider?.models.find((candidate) => candidate.slug === assignment.model);
      if (provider === undefined || model === undefined) {
        return yield* new TeamExecutionError({ stage: "provider", cause: "Catalog entry missing" });
      }

      const worktreePath = parent?.worktreePath ?? null;
      let workspaceStrategy: ThreadLaunch.ThreadLaunchWorkspaceStrategy;
      if (assignment.workspaceIsolation === "shared") {
        workspaceStrategy =
          worktreePath === null
            ? { type: "root" }
            : {
                type: "existing_worktree",
                worktreePath,
                ...(parent?.branch ? { branch: parent.branch } : {}),
              };
      } else if (yield* launches.isNonGitProject(projectId)) {
        const repositories = yield* launches
          .childWorktreeRepositories({ projectId, parentWorktreePath: worktreePath })
          .pipe(Effect.mapError((cause) => new TeamExecutionError({ stage: "workspace", cause })));
        workspaceStrategy = {
          type: "worktree",
          baseRef: parent?.branch ?? "HEAD",
          startFromOrigin: false,
          ...(repositories === undefined ? {} : { repositories }),
        };
      } else {
        const base = yield* git
          .resolveCommit({ cwd, revision: "HEAD" })
          .pipe(Effect.mapError((cause) => new TeamExecutionError({ stage: "workspace", cause })));
        workspaceStrategy = { type: "worktree", baseRef: base.commitSha, startFromOrigin: false };
      }

      const token = `team:${yield* randomUuidV4}`;
      const messageId = MessageId.make(token);
      const threadId = ThreadId.make(token);
      const context =
        handoffs.length === 0
          ? ""
          : `\n\nUpstream handoffs (work notes and workspace references)\n${handoffs
              .map(
                (handoff) =>
                  `${handoff.fromMemberName}\n${handoff.summary}\n${handoff.artifacts.join("\n")}`,
              )
              .join("\n\n")}`;
      const text =
        `${assignment.prompt}\n\nReport the result, changed files, and verification in your final reply.${context}`.slice(
          0,
          PROVIDER_SEND_TURN_MAX_INPUT_CHARS,
        );
      return yield* Effect.uninterruptibleMask((restore) =>
        Effect.gen(function* () {
          const launched = yield* launches
            .launch({
              commandId: CommandId.make(token),
              threadId,
              projectId,
              title: assignment.title,
              titleRenamed: true,
              createdBy: "system",
              creationSource: "server",
              workspaceStrategy,
              runtimeMode: "approval-required",
              interactionMode: "default",
              modelSelection: teamModelSelection(provider, model, assignment.thinkingLevel),
              initialMessage: { messageId, text, attachments: [] },
            })
            .pipe(Effect.mapError((cause) => new TeamExecutionError({ stage: "launch", cause })));
          const run = launched.projection.runs.find(
            (candidate) => candidate.userMessageId === messageId,
          );
          if (run === undefined)
            return yield* new TeamExecutionError({
              stage: "launch",
              cause: "Missing initial turn",
            });

          const stop = threads
            .interruptThread({
              projectId,
              threadId: launched.threadId,
              runId: run.id,
              followRestart: true,
              commandId: CommandId.make(`${token}:cancel`),
              reason: "The team subtask was cancelled",
            })
            .pipe(
              Effect.flatMap((stopped) =>
                stopped.type !== "interrupt_requested"
                  ? Effect.void
                  : threads
                      .waitForThread({
                        projectId,
                        threadId: launched.threadId,
                        runId: run.id,
                        timeoutMs: 30_000,
                      })
                      .pipe(
                        Effect.flatMap((waited) =>
                          waited.timedOut
                            ? Effect.logWarning(
                                "The team subtask turn did not confirm its interruption.",
                                { threadId: launched.threadId },
                              )
                            : Effect.void,
                        ),
                      ),
              ),
              Effect.catch((cause) =>
                Effect.logWarning("Could not stop the team subtask thread.", { cause }),
              ),
            );
          const readResult = Effect.gen(function* () {
            while (true) {
              const waited = yield* threads.waitForThread({
                projectId,
                threadId: launched.threadId,
                runId: run.id,
                untilDelegatedWorkSettled: true,
                timeoutMs: 600_000,
              });
              if (waited.timedOut) continue;
              const result = waited.resultRun ?? waited.run;
              if (result?.status !== "completed") {
                return result?.status === "cancelled" || result?.status === "interrupted"
                  ? { status: "cancelled" as const, error: "The subtask turn was interrupted." }
                  : { status: "failed" as const, error: "The subtask turn failed." };
              }
              const records = yield* threads.getThreadRecords(
                launched.threadId,
                ["messages", "turnItems", "providerTurns"],
                {
                  messageRoles: ["assistant"],
                  messageRunIds: [result.id],
                  turnItemRunId: result.id,
                  turnItemTypes: [...SUBAGENT_RESULT_TURN_ITEM_TYPES, ...toolItemTypes],
                  providerTurnAttemptIds:
                    result.activeAttemptId === null ? [] : [result.activeAttemptId],
                },
              );
              const shell = yield* threads.getThreadShell(launched.threadId);
              return {
                status: "completed" as const,
                summary: subagentResultForRun(records, result).text.slice(0, 8_000),
                artifacts: shell?.worktreePath == null ? [] : [shell.worktreePath],
                toolCallsCount: records.turnItems.filter((item) => toolItemTypes.has(item.type))
                  .length,
              };
            }
          });
          return yield* onStarted(launched.threadId).pipe(
            Effect.andThen(restore(readResult)),
            Effect.onError(() => stop),
            Effect.mapError((cause) => new TeamExecutionError({ stage: "result", cause })),
          );
        }),
      );
    }),
  });
});

export const layer = Layer.effect(TeamSubtaskExecutor, make);
