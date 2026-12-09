import {
  type ModelSelection,
  type OrchestrationV2ProviderRef,
  type OrchestrationV2ProviderSession,
  type OrchestrationV2ProviderThread,
  type OrchestrationV2ProviderTurn,
  type OrchestrationV2TurnItem,
  type RuntimeRequestId,
} from "@t3tools/contracts";
import { providerMessageTextWithAttachmentPaths } from "@t3tools/provider-core/server/attachmentPrompt";
import { makeProviderFailure } from "@t3tools/provider-core/server/failure";
import * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as McpProviderSessions from "@t3tools/provider-core/server/McpProviderSessions";
import * as Adapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as ProviderHost from "@t3tools/provider-core/server/ProviderHost";
import { randomUuidV4 } from "@t3tools/provider-core/server/randomUuid";
import { turnScopedSelectionTransition } from "@t3tools/provider-core/server/selectionTransition";
import { AgentScope } from "@t3tools/shared/AgentScope";
import { imageMimeTypeFromBytes } from "@t3tools/shared/image";
import { withAgentDeviceEnvironment } from "@t3tools/provider-core/server/mcpSession";
import * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Queue from "effect/Queue";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import type { OmpSettings } from "../settings.ts";
import { ompCapabilities } from "./capabilities.ts";
import { ompContentText, readOmpDelta, readOmpPromptOutcome } from "./events.ts";
import {
  buildOmpRpcArgs,
  OMP_DEFAULT_MODEL,
  ompThinkingLevel,
  resolveOmpLaunchArgs,
} from "./launch.ts";
import { field, openOmpRpc, stringField, type OmpRecord } from "./rpc.ts";
import { OMP_DRIVER_KIND as driver } from "./status.ts";
import { makeOmpDialogs } from "./dialogs.ts";
import { prepareOmpMcp } from "./mcp.ts";

type PromptOutcome = NonNullable<ReturnType<typeof readOmpPromptOutcome>>;
type ItemBase = Pick<
  Extract<OrchestrationV2TurnItem, { type: "dynamic_tool" }>,
  | "id"
  | "nodeId"
  | "threadId"
  | "runId"
  | "providerThreadId"
  | "providerTurnId"
  | "nativeItemRef"
  | "parentItemId"
  | "ordinal"
  | "startedAt"
>;

interface MessageBlock {
  readonly base: ItemBase;
  readonly kind: "text" | "thinking";
  text: string;
  flushScheduled: boolean;
  completed: boolean;
}

interface Tool {
  readonly base: ItemBase;
  readonly name: string;
  readonly args: unknown;
}

interface Turn {
  readonly input: Adapter.ProviderAdapterV2TurnInput;
  readonly entity: OrchestrationV2ProviderTurn;
  readonly promptId: string;
  readonly tools: Map<string, Tool>;
  readonly blocks: Map<number, MessageBlock>;
  readonly requests: Set<RuntimeRequestId>;
  readonly done: Deferred.Deferred<void>;
  nextOrdinal: number;
  messageIndex: number;
  outcome?: PromptOutcome;
  stopping: boolean;
}

const toolTitles: Readonly<Record<string, string>> = {
  lsp: "Language server",
  ast_edit: "Edit syntax tree",
  ast_grep: "Search syntax tree",
  debug: "Debugger",
  eval: "Evaluate code",
  task: "Delegate task",
  checkpoint: "Checkpoint",
};

const nativeRef = (
  nativeId: string,
  strength: "strong" | "weak" = "strong",
): OrchestrationV2ProviderRef => ({ driver, nativeId, strength });

const protocolError = (detail: string, cause?: unknown) =>
  new Adapter.ProviderAdapterProtocolError({
    driver,
    detail,
    ...(cause === undefined ? {} : { cause }),
  });

const readThinking = (selection: ModelSelection) =>
  ompThinkingLevel(selection.options?.find((option) => option.id === "thinking")?.value);

export const makeOmpAdapter = Effect.fn("OmpAdapter.make")(function* (options: {
  readonly instanceId: Adapter.ProviderAdapterV2["Service"]["instanceId"];
  readonly settings: OmpSettings;
  readonly env: NodeJS.ProcessEnv;
}) {
  const ids = yield* IdAllocator.IdAllocatorV2;
  const host = yield* ProviderHost.ProviderHost;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const agentScope = yield* AgentScope;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;

  return Adapter.ProviderAdapterV2.of({
    instanceId: options.instanceId,
    driver,
    getCapabilities: Effect.fn("OmpAdapter.getCapabilities")(() => Effect.succeed(ompCapabilities)),
    planSelectionTransition: Effect.fn("OmpAdapter.planSelectionTransition")(
      ({ current, target }) =>
        Effect.succeed(
          current.model !== target.model && target.model === OMP_DEFAULT_MODEL
            ? { type: "restart_session" }
            : turnScopedSelectionTransition(),
        ),
    ),
    openSession: Effect.fn("OmpAdapter.openSession")(function* (input) {
      const launchArgs = resolveOmpLaunchArgs(options.settings.launchArgs);
      if (launchArgs === null) return yield* protocolError("Invalid OMP launch arguments");
      if (input.runtimePolicy.interactionMode === "plan") {
        return yield* protocolError("OMP does not expose a T3 plan-mode switch");
      }

      const cwd = input.runtimePolicy.cwd ?? host.paths.cwd;
      const session =
        input.initialNativeThreadId === undefined
          ? { id: yield* randomUuidV4 }
          : { path: input.initialNativeThreadId };
      const mcpSession = yield* mcpSessions.read(input.threadId);
      const mcp =
        mcpSession === undefined || launchArgs.includes("--no-tools")
          ? undefined
          : yield* prepareOmpMcp(mcpSession).pipe(
              Effect.provideService(FileSystem.FileSystem, fs),
              Effect.provideService(Path.Path, path),
              Effect.catch((cause) =>
                Effect.logWarning("Could not prepare OMP MCP configuration", {
                  errorTag: cause._tag,
                }).pipe(Effect.as(undefined)),
              ),
            );
      const env = {
        ...withAgentDeviceEnvironment(options.env, mcpSession),
        ...mcp?.env,
        T3CODE_THREAD_ID: input.threadId,
      };
      const args = buildOmpRpcArgs({
        settings: options.settings,
        launchArgs,
        modelSelection: input.modelSelection,
        runtimeMode: input.runtimePolicy.runtimeMode,
        session,
      });
      const launch = yield* agentScope.wrap({
        command: options.settings.binaryPath || "omp",
        args: [...args, ...(mcp?.args ?? [])],
        env,
        name: "omp",
        threadId: input.threadId,
      });
      const unit = launch.unit;
      if (unit !== undefined) yield* Effect.addFinalizer(() => agentScope.stop(unit));
      const rpc = yield* openOmpRpc({
        command: launch.command,
        args: [...launch.args],
        cwd,
        env,
      }).pipe(
        Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        Effect.mapError(
          (cause) =>
            new Adapter.ProviderAdapterOpenSessionError({
              driver,
              providerSessionId: input.providerSessionId,
              cause,
            }),
        ),
      );
      const trackAgent = host.trackAgent;
      if (trackAgent !== undefined) {
        yield* Effect.acquireRelease(Effect.sync(trackAgent), (release) => Effect.sync(release));
      }

      const events = yield* Queue.unbounded<
        Adapter.ProviderAdapterV2Event,
        Adapter.ProviderAdapterV2Error
      >();
      const emit = (event: Adapter.ProviderAdapterV2Event) => Queue.offer(events, event);
      const lock = yield* Semaphore.make(1);
      const now = yield* DateTime.now;
      let sessionEntity: OrchestrationV2ProviderSession = {
        id: input.providerSessionId,
        driver,
        providerInstanceId: options.instanceId,
        status: "ready",
        cwd,
        model: input.modelSelection.model,
        capabilities: ompCapabilities,
        createdAt: now,
        updatedAt: now,
        lastError: null,
      };
      let thread: OrchestrationV2ProviderThread | undefined;
      let active: Turn | undefined;
      let initialPath: string | undefined;
      let appliedModel = input.modelSelection.model;
      let appliedThinking = readThinking(input.modelSelection);
      let originalThinking: ReturnType<typeof readThinking>;
      let appliedTitle: string | undefined;
      let closed = false;

      const updateSession = Effect.fn("OmpAdapter.updateSession")(function* (
        status: OrchestrationV2ProviderSession["status"],
        lastError: string | null = null,
      ) {
        sessionEntity = { ...sessionEntity, status, lastError, updatedAt: yield* DateTime.now };
        yield* emit({ type: "provider_session.updated", driver, providerSession: sessionEntity });
      });

      const itemBase = (turn: Turn, key: string, startedAt: DateTime.Utc): ItemBase => {
        const nativeItemId = turn.entity.id + ":" + key;
        return {
          id: ids.derive.turnItemFromProviderItem({ driver, nativeItemId }),
          nodeId: ids.derive.nodeFromProviderItem({ driver, nativeItemId }),
          threadId: turn.input.threadId,
          runId: turn.input.runId,
          providerThreadId: turn.input.providerThread.id,
          providerTurnId: turn.entity.id,
          nativeItemRef: nativeRef(nativeItemId, "weak"),
          parentItemId: null,
          ordinal: turn.nextOrdinal++,
          startedAt,
        };
      };

      // These helpers run under the event pump span.
      const publishBlock = Effect.fnUntraced(function* (block: MessageBlock, streaming: boolean) {
        if (!block.text) return;
        const updatedAt = yield* DateTime.now;
        const item = {
          ...block.base,
          status: streaming ? "running" : "completed",
          title: null,
          updatedAt,
          completedAt: streaming ? null : updatedAt,
          streaming,
          text: block.text,
        } as const;
        if (block.kind === "thinking") {
          yield* emit({
            type: "turn_item.updated",
            driver,
            turnItem: { ...item, type: "reasoning" },
          });
          return;
        }
        const messageId = ids.derive.messageFromProviderItem({ driver, nativeItemId: item.id });
        yield* emit({
          type: "turn_item.updated",
          driver,
          turnItem: { ...item, type: "assistant_message", messageId },
        });
        yield* emit({
          type: "message.updated",
          driver,
          message: {
            id: messageId,
            threadId: item.threadId,
            runId: item.runId,
            nodeId: item.nodeId,
            text: block.text,
            role: "assistant",
            attachments: [],
            streaming,
            createdBy: "agent",
            creationSource: "provider",
            createdAt: item.startedAt ?? updatedAt,
            updatedAt,
          },
        });
      });

      const publishTool = Effect.fnUntraced(function* (
        tool: Tool,
        status: "running" | "completed" | "failed" | "interrupted",
        result?: unknown,
      ) {
        const updatedAt = yield* DateTime.now;
        const title = Object.hasOwn(toolTitles, tool.name) ? toolTitles[tool.name]! : tool.name;
        const base = {
          ...tool.base,
          title,
          status,
          updatedAt,
          completedAt: status === "running" ? null : updatedAt,
        };
        const output = ompContentText(field(result, "content"));
        const command = stringField(tool.args, "command");
        const fileName = stringField(tool.args, "path") ?? stringField(tool.args, "file_path");
        const patch = stringField(field(result, "details"), "patch");
        const turnItem: OrchestrationV2TurnItem =
          (tool.name === "bash" || tool.name === "powershell") && command !== undefined
            ? { ...base, type: "command_execution", input: command, output }
            : (tool.name === "write" || tool.name === "edit" || tool.name === "ast_edit") &&
                fileName?.trim()
              ? { ...base, type: "file_change", fileName, ...(patch ? { diffStr: patch } : {}) }
              : {
                  ...base,
                  type: "dynamic_tool",
                  toolName: tool.name,
                  input: tool.args ?? {},
                  ...(output ? { output } : {}),
                };
        yield* emit({ type: "turn_item.updated", driver, turnItem });
      });

      const dialogs = makeOmpDialogs({
        ids,
        rpc,
        emit,
        providerSessionId: input.providerSessionId,
      });

      const finish = Effect.fn("OmpAdapter.finishTurn")(function* (
        turn: Turn,
        outcome: PromptOutcome,
        broken = false,
      ) {
        if (active !== turn) return;
        active = undefined;
        const completedAt = yield* DateTime.now;
        for (const block of turn.blocks.values()) {
          block.completed = true;
          yield* publishBlock(block, false);
        }
        for (const tool of turn.tools.values()) yield* publishTool(tool, "interrupted");
        for (const id of turn.requests) yield* dialogs.cancel(id, "cancelled", !broken);

        yield* emit({
          type: "provider_turn.updated",
          driver,
          threadId: turn.input.threadId,
          providerTurn: { ...turn.entity, status: outcome.status, completedAt },
        });
        if (thread !== undefined) {
          thread = { ...thread, status: broken ? "error" : "idle", updatedAt: completedAt };
          yield* emit({ type: "provider_thread.updated", driver, providerThread: thread });
        }
        yield* updateSession(
          broken ? "error" : "ready",
          outcome.status === "failed" ? outcome.failure.message : null,
        );
        const base = {
          type: "turn.terminal",
          driver,
          providerThreadId: turn.input.providerThread.id,
          providerTurnId: turn.entity.id,
          runOrdinal: turn.input.runOrdinal,
          threadDisposition: broken ? "broken" : "reusable",
        } as const;
        yield* emit(
          outcome.status === "failed"
            ? {
                ...base,
                status: "failed",
                failure: outcome.failure,
                failureItemOrdinal: turn.nextOrdinal++,
              }
            : { ...base, status: outcome.status, failure: null },
        );
        yield* Deferred.succeed(turn.done, undefined);
      });

      const interruption = { status: "interrupted", settled: true } as const;

      // The event pump serializes native frames and projections of a turn.
      const handleFrame = Effect.fnUntraced(function* (frame: OmpRecord) {
        const turn = active;
        if (frame["type"] === "extension_ui_request") {
          const id = yield* dialogs.handle(
            frame,
            turn && {
              base: (id, now) => itemBase(turn, "dialog:" + id, now),
              rootNodeId: turn.input.rootNodeId,
            },
          );
          if (id !== undefined) turn?.requests.add(id);
          return;
        }
        if (turn === undefined) return;
        const outcome = readOmpPromptOutcome(frame, turn.promptId);
        if (outcome !== undefined) {
          if (outcome.settled) yield* finish(turn, turn.stopping ? interruption : outcome);
          else turn.outcome = outcome;
          return;
        }
        if (frame["type"] === "session_settled" && turn.outcome !== undefined) {
          yield* finish(turn, turn.stopping ? interruption : turn.outcome);
          return;
        }
        if (frame["type"] === "message_update") {
          const delta = readOmpDelta(frame);
          if (delta === undefined || !delta.delta) return;
          let block = turn.blocks.get(delta.index);
          if (block === undefined) {
            block = {
              kind: delta.kind,
              base: itemBase(
                turn,
                "message:" + turn.messageIndex + ":" + delta.index,
                yield* DateTime.now,
              ),
              text: "",
              flushScheduled: false,
              completed: false,
            };
            turn.blocks.set(delta.index, block);
          }
          block.text += delta.delta;
          if (!block.flushScheduled) {
            block.flushScheduled = true;
            const pending = block;
            yield* Effect.sleep("50 millis").pipe(
              Effect.andThen(
                lock.withPermit(
                  Effect.suspend(() => {
                    pending.flushScheduled = false;
                    return pending.completed ? Effect.void : publishBlock(pending, true);
                  }),
                ),
              ),
              Effect.forkScoped,
            );
          }
          return;
        }
        if (frame["type"] === "message_end" && field(frame["message"], "role") === "assistant") {
          const content = field(frame["message"], "content");
          if (Array.isArray(content)) {
            for (let index = 0; index < content.length; index++) {
              const part: unknown = content[index];
              const kind = field(part, "type");
              if (kind !== "text" && kind !== "thinking") continue;
              const text = stringField(part, kind);
              if (!text) continue;
              const block = turn.blocks.get(index) ?? {
                kind,
                base: itemBase(
                  turn,
                  "message:" + turn.messageIndex + ":" + index,
                  yield* DateTime.now,
                ),
                text,
                flushScheduled: false,
                completed: false,
              };
              block.text = text;
              turn.blocks.set(index, block);
            }
          }
          for (const block of turn.blocks.values()) {
            block.completed = true;
            yield* publishBlock(block, false);
          }
          turn.blocks.clear();
          turn.messageIndex++;
          return;
        }

        const toolId = stringField(frame, "toolCallId");
        const toolName = stringField(frame, "toolName");
        if (toolId === undefined || toolName === undefined) return;
        if (frame["type"] === "tool_execution_start") {
          const tool = {
            name: toolName,
            args: frame["args"],
            base: itemBase(turn, "tool:" + toolId, yield* DateTime.now),
          };
          turn.tools.set(toolId, tool);
          yield* publishTool(tool, "running");
        } else if (frame["type"] === "tool_execution_end") {
          const tool = turn.tools.get(toolId) ?? {
            name: toolName,
            args: frame["args"],
            base: itemBase(turn, "tool:" + toolId, yield* DateTime.now),
          };
          turn.tools.delete(toolId);
          yield* publishTool(
            tool,
            frame["isError"] === true ? "failed" : "completed",
            frame["result"],
          );
        }
      });

      yield* Stream.fromQueue(rpc.events).pipe(
        Stream.runForEach((frame) => lock.withPermit(handleFrame(frame))),
        Effect.catch((cause) =>
          lock.withPermit(
            Effect.gen(function* () {
              closed = true;
              if (active !== undefined) {
                yield* finish(
                  active,
                  active.stopping
                    ? interruption
                    : {
                        status: "failed",
                        settled: true,
                        failure: makeProviderFailure({
                          message: "The OMP process closed during the turn.",
                        }),
                      },
                  true,
                );
              }
              yield* Queue.fail(
                events,
                new Adapter.ProviderAdapterEventStreamError({
                  driver,
                  providerSessionId: input.providerSessionId,
                  cause,
                }),
              );
            }),
          ),
        ),
        Effect.forkScoped,
      );

      const request = (record: OmpRecord) =>
        rpc
          .request(record)
          .pipe(Effect.mapError((cause) => protocolError("An OMP request failed", cause)));

      const statePath = Effect.fn("OmpAdapter.statePath")(function* () {
        const state = yield* request({ type: "get_state" });
        const path = stringField(state, "sessionFile");
        if (!path) return yield* protocolError("OMP did not report a persistent session file");
        return path;
      });

      // The event pump must already be running because an extension may open a startup dialog.
      const state = yield* request({ type: "get_state" }).pipe(
        Effect.mapError(
          (cause) =>
            new Adapter.ProviderAdapterOpenSessionError({
              driver,
              providerSessionId: input.providerSessionId,
              cause,
            }),
        ),
      );
      initialPath = stringField(state, "sessionFile");
      if (!initialPath) return yield* protocolError("OMP did not report a persistent session file");
      originalThinking = ompThinkingLevel(
        field(state, "configuredThinkingLevel") ?? field(state, "thinkingLevel"),
      );
      yield* request({ type: "set_event_filter", events: null, messageUpdates: "delta" });

      const registerThread = Effect.fn("OmpAdapter.registerThread")(function* (
        threadId: typeof input.threadId,
        existing?: OrchestrationV2ProviderThread,
        fresh = false,
      ) {
        if (threadId !== input.threadId || active !== undefined || closed) {
          return yield* protocolError("OMP session is unavailable for this thread");
        }
        const target = existing?.nativeThreadRef?.nativeId ?? undefined;
        if (
          fresh &&
          (thread !== undefined ||
            target !== undefined ||
            input.initialNativeThreadId !== undefined)
        ) {
          const sessionId = yield* randomUuidV4;
          const created = yield* request({ type: "new_session", sessionId });
          if (field(created, "cancelled") === true)
            return yield* protocolError("OMP cancelled creation of a new session");
          const nextPath = yield* statePath();
          if (nextPath === initialPath)
            return yield* protocolError("OMP did not create a distinct session");
          initialPath = nextPath;
          appliedTitle = undefined;
        } else if (target !== undefined && target !== initialPath) {
          const switched = yield* request({ type: "switch_session", sessionPath: target });
          if (field(switched, "cancelled") === true)
            return yield* protocolError("OMP cancelled session resumption");
          initialPath = yield* statePath();
          appliedTitle = undefined;
          appliedModel = OMP_DEFAULT_MODEL;
          appliedThinking = undefined;
        }
        if (initialPath === undefined)
          return yield* protocolError("OMP has no persistent session path");
        const nativeThreadRef = nativeRef(initialPath);
        const updatedAt = yield* DateTime.now;
        thread =
          existing !== undefined
            ? {
                ...existing,
                nativeThreadRef,
                appThreadId: threadId,
                providerSessionId: input.providerSessionId,
                status: "idle",
                updatedAt,
                ...(fresh ? { nativeConversationHeadRef: null, contextUsage: null } : {}),
              }
            : {
                id: ids.derive.providerThread({
                  driver,
                  nativeThreadId: initialPath,
                  providerInstanceId: options.instanceId,
                }),
                driver,
                providerInstanceId: options.instanceId,
                providerSessionId: input.providerSessionId,
                appThreadId: threadId,
                ownerNodeId: null,
                nativeThreadRef,
                nativeConversationHeadRef: null,
                status: "idle",
                firstRunOrdinal: null,
                lastRunOrdinal: null,
                handoffIds: [],
                forkedFrom: null,
                createdAt: updatedAt,
                updatedAt,
              };
        return thread;
      });

      const applySelection = Effect.fn("OmpAdapter.applySelection")(function* (
        modelSelection: ModelSelection,
      ) {
        const requestedThinking = readThinking(modelSelection);
        if (modelSelection.model !== appliedModel) {
          if (modelSelection.model === OMP_DEFAULT_MODEL)
            return yield* protocolError("Reopen OMP before restoring its default model");
          const result = yield* request({ type: "get_available_models" });
          const available = field(result, "models");
          const match: unknown = Array.isArray(available)
            ? available.find(
                (model: unknown) =>
                  stringField(model, "provider") + "/" + stringField(model, "id") ===
                  modelSelection.model,
              )
            : undefined;
          const provider = stringField(match, "provider");
          const modelId = stringField(match, "id");
          if (!provider || !modelId)
            return yield* protocolError("The requested model is unavailable in OMP");
          yield* request({ type: "set_model", provider, modelId });
          appliedModel = modelSelection.model;
          appliedThinking = undefined;
        }
        if (requestedThinking !== appliedThinking) {
          const level = requestedThinking ?? originalThinking;
          const levels = field(yield* request({ type: "get_available_thinking_levels" }), "levels");
          if (
            level !== undefined &&
            Array.isArray(levels) &&
            (levels.includes(level) || (level === "auto" && levels.some((v) => v !== "off")))
          ) {
            yield* request({ type: "set_thinking_level", level });
          }
          appliedThinking = requestedThinking;
        }
      });

      const startTurn = Effect.fn("OmpAdapter.startTurn")(function* (
        turnInput: Adapter.ProviderAdapterV2TurnInput,
      ) {
        if (active !== undefined || closed || thread?.id !== turnInput.providerThread.id) {
          return yield* protocolError("OMP has no idle session for the requested thread");
        }
        yield* applySelection(turnInput.modelSelection);
        if (turnInput.appThread.title !== appliedTitle) {
          yield* request({ type: "set_session_name", name: turnInput.appThread.title });
          appliedTitle = turnInput.appThread.title;
        }
        const message = yield* providerMessageTextWithAttachmentPaths({
          ...turnInput.message,
          resolveAttachmentPath: host.resolveAttachmentPath,
          resolveExtractedTextPath: host.resolveExtractedTextPath,
        });
        const images: Array<{ type: "image"; data: string; mimeType: string }> = [];
        for (const attachment of turnInput.message.attachments) {
          const path = host.resolveAttachmentPath(attachment);
          if (attachment.type !== "image" || path === null) continue;
          const bytes = yield* fs.readFile(path).pipe(
            Effect.mapError(
              (cause) =>
                new Adapter.ProviderAdapterProtocolError({
                  driver,
                  detail: "An OMP image attachment could not be read",
                  reason: "attachment_unreadable",
                  cause,
                }),
            ),
          );
          images.push({
            type: "image",
            data: Buffer.from(bytes).toString("base64"),
            mimeType: imageMimeTypeFromBytes(bytes) ?? attachment.mimeType,
          });
        }
        yield* lock.withPermit(
          Effect.gen(function* () {
            if (active !== undefined || closed || thread?.id !== turnInput.providerThread.id) {
              return yield* protocolError("OMP session changed before the prompt was sent");
            }
            const startedAt = yield* DateTime.now;
            const nativeTurnId = turnInput.providerThread.id + ":" + turnInput.attemptId;
            const entity: OrchestrationV2ProviderTurn = {
              id: ids.derive.providerTurn({ driver, nativeTurnId }),
              providerThreadId: thread.id,
              nodeId: turnInput.rootNodeId,
              runAttemptId: turnInput.attemptId,
              nativeTurnRef: nativeRef(nativeTurnId, "weak"),
              ...(thread.nativeThreadRef === null
                ? {}
                : { nativeThreadRef: thread.nativeThreadRef }),
              ordinal: turnInput.providerTurnOrdinal,
              status: "running",
              startedAt,
              completedAt: null,
            };
            const turn: Turn = {
              input: turnInput,
              entity,
              promptId: "t3-prompt-" + turnInput.attemptId,
              tools: new Map(),
              blocks: new Map(),
              requests: new Set(),
              done: yield* Deferred.make<void>(),
              nextOrdinal: turnInput.providerTurnOrdinal * 100 + 1,
              messageIndex: 0,
              stopping: false,
            };
            yield* rpc
              .send({ type: "prompt", id: turn.promptId, message, images })
              .pipe(
                Effect.mapError((cause) => protocolError("Could not send the OMP prompt", cause)),
              );
            active = turn;
            thread = {
              ...thread,
              status: "active",
              updatedAt: startedAt,
              firstRunOrdinal: thread.firstRunOrdinal ?? turnInput.runOrdinal,
              lastRunOrdinal: turnInput.runOrdinal,
            };
            sessionEntity = { ...sessionEntity, model: turnInput.modelSelection.model };
            yield* updateSession("running");
            yield* emit({ type: "provider_thread.updated", driver, providerThread: thread });
            yield* emit({
              type: "provider_turn.updated",
              driver,
              threadId: input.threadId,
              providerTurn: entity,
            });
          }),
        );
      });

      const runtime: Adapter.ProviderAdapterV2SessionRuntime = {
        instanceId: options.instanceId,
        driver,
        providerSessionId: input.providerSessionId,
        get providerSession() {
          return sessionEntity;
        },
        events: Stream.fromQueue(events),
        canResumeAfterRestart: true,
        backgroundTasksEndWithProcess: true,
        ensureThread: (value) =>
          registerThread(value.threadId, value.existingProviderThread, value.forceNewNativeThread),
        resumeThread: (value) =>
          registerThread(value.threadId ?? input.threadId, value.providerThread),
        startTurn,
        steerTurn: ({ providerThread }) =>
          Effect.fail(
            new Adapter.ProviderAdapterSteerRunUnsupportedError({
              driver,
              providerThreadId: providerThread.id,
            }),
          ),
        interruptTurn: Effect.fn("OmpAdapter.interruptTurn")(function* ({
          providerThread,
          providerTurnId,
          requestRuntimeRestart,
        }) {
          const turn = active;
          if (
            turn?.entity.id !== providerTurnId ||
            providerThread.id !== turn.entity.providerThreadId
          )
            return;
          turn.stopping = true;
          if (requestRuntimeRestart) {
            yield* rpc.stop;
            yield* Deferred.await(turn.done);
            return;
          }
          yield* request({ type: "abort" }).pipe(
            Effect.andThen(Deferred.await(turn.done)),
            Effect.timeoutOrElse({
              duration: "5 seconds",
              orElse: () => rpc.stop.pipe(Effect.andThen(Deferred.await(turn.done))),
            }),
            Effect.catch(() => rpc.stop.pipe(Effect.andThen(Deferred.await(turn.done)))),
          );
        }),
        respondToRuntimeRequest: (response) => lock.withPermit(dialogs.respond(response)),
        readThreadSnapshot: ({ providerThread }) =>
          Effect.fail(
            new Adapter.ProviderAdapterReadThreadSnapshotError({
              driver,
              providerThreadId: providerThread.id,
            }),
          ),
        rollbackThread: ({ providerThread }) =>
          Effect.fail(
            new Adapter.ProviderAdapterRollbackThreadError({
              driver,
              providerThreadId: providerThread.id,
            }),
          ),
        forkThread: ({ sourceProviderThread }) =>
          Effect.fail(
            new Adapter.ProviderAdapterForkThreadError({
              driver,
              providerThreadId: sourceProviderThread.id,
            }),
          ),
      };
      return runtime;
    }),
  });
});
