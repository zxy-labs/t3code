import {
  type NodeId,
  type OrchestrationV2RuntimeRequest,
  type OrchestrationV2TurnItem,
  type ProviderApprovalDecision,
  type ProviderApprovalOption,
  type ProviderSessionId,
  type RuntimeRequestId,
} from "@t3tools/contracts";
import type * as IdAllocator from "@t3tools/provider-core/server/IdAllocator";
import * as Adapter from "@t3tools/provider-core/server/ProviderAdapter";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";

import { field, stringField, type OmpRecord, type OmpRpcError } from "./rpc.ts";
import { OMP_DRIVER_KIND as driver } from "./status.ts";

type DialogBase = Pick<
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
type TurnItem = Extract<
  OrchestrationV2TurnItem,
  { type: "approval_request" | "user_input_request" }
>;

interface Dialog {
  readonly nativeId: string;
  readonly item: TurnItem;
  readonly request: OrchestrationV2RuntimeRequest;
  readonly rootNodeId: NodeId;
  readonly answer: (input: Adapter.ProviderAdapterV2RuntimeRequestResponseInput) => OmpRecord;
}

export function makeOmpDialogs(input: {
  readonly ids: IdAllocator.IdAllocatorV2["Service"];
  readonly rpc: { readonly send: (record: OmpRecord) => Effect.Effect<void, OmpRpcError> };
  readonly providerSessionId: ProviderSessionId;
  readonly emit: (event: Adapter.ProviderAdapterV2Event) => Effect.Effect<boolean>;
}) {
  const dialogs = new Map<RuntimeRequestId, Dialog>();
  const respondNative = (id: string, response: OmpRecord) =>
    input.rpc.send({ type: "extension_ui_response", id, ...response });

  const publish = Effect.fn("OmpDialogs.publish")(function* (
    dialog: Dialog,
    status: "pending" | "resolved" | "expired" | "cancelled",
    response?: Adapter.ProviderAdapterV2RuntimeRequestResponseInput,
  ) {
    const now = yield* DateTime.now;
    const itemStatus =
      status === "pending" ? "waiting" : status === "resolved" ? "completed" : "cancelled";
    const completedAt = status === "pending" ? null : now;
    const { item, request } = dialog;
    yield* input.emit({
      type: "node.updated",
      driver,
      node: {
        id: request.nodeId,
        threadId: item.threadId,
        runId: item.runId,
        parentNodeId: dialog.rootNodeId,
        rootNodeId: dialog.rootNodeId,
        kind: item.type,
        status: itemStatus,
        countsForRun: false,
        providerThreadId: item.providerThreadId,
        providerTurnId: item.providerTurnId,
        nativeItemRef: item.nativeItemRef,
        runtimeRequestId: request.id,
        checkpointScopeId: null,
        startedAt: item.startedAt,
        completedAt,
      },
    });
    yield* input.emit({
      type: "runtime_request.updated",
      driver,
      threadId: item.threadId,
      runtimeRequest: {
        ...request,
        status,
        resolvedAt: completedAt,
        ...(response?.decision === undefined ? {} : { decision: response.decision }),
        ...(response?.answers === undefined ? {} : { answers: response.answers }),
      },
    });
    yield* input.emit({
      type: "turn_item.updated",
      driver,
      turnItem: { ...item, status: itemStatus, updatedAt: now, completedAt },
    });
  });

  const cancel = Effect.fn("OmpDialogs.cancel")(function* (
    id: RuntimeRequestId,
    status: "expired" | "cancelled",
    notifyNative: boolean,
  ) {
    const dialog = dialogs.get(id);
    if (dialog === undefined) return;
    dialogs.delete(id);
    if (notifyNative)
      yield* respondNative(dialog.nativeId, { cancelled: true }).pipe(Effect.ignore);
    yield* publish(dialog, status);
  });

  const handle = Effect.fn("OmpDialogs.handle")(function* (
    frame: OmpRecord,
    turn:
      | {
          readonly base: (id: string, now: DateTime.Utc) => DialogBase;
          readonly rootNodeId: NodeId;
        }
      | undefined,
  ) {
    const method = stringField(frame, "method");
    if (method === "cancel") {
      const target = stringField(frame, "targetId");
      const dialog = [...dialogs.entries()].find(([, value]) => value.nativeId === target);
      if (dialog !== undefined) yield* cancel(dialog[0], "expired", false);
      return;
    }
    const id = stringField(frame, "id");
    if (
      id === undefined ||
      !["confirm", "select", "input", "editor", "ask", "form"].some((value) => value === method)
    )
      return;
    const options = Array.isArray(frame["options"])
      ? frame["options"].filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      : [];
    if (
      turn === undefined ||
      method === "form" ||
      method === "ask" ||
      frame["secret"] === true ||
      frame["selectionMarker"] === "checkbox" ||
      (method === "select" && options.length === 0)
    ) {
      yield* respondNative(id, { cancelled: true });
      return;
    }

    const now = yield* DateTime.now;
    const base = turn.base(id, now);
    const requestId = yield* input.ids.allocate
      .runtimeRequest({
        driver,
        nativeRequestId: id,
        ...(base.providerTurnId ? { providerTurnId: base.providerTurnId } : {}),
      })
      .pipe(
        Effect.mapError(
          (cause) =>
            new Adapter.ProviderAdapterProtocolError({
              driver,
              detail: "Could not allocate an OMP dialog id",
              cause,
            }),
        ),
      );
    const nodeId = input.ids.derive.approvalNode({ requestId });
    const title = stringField(frame, "title")?.trim() || "OMP request";
    const approval =
      method === "confirm"
        ? ([
            { decision: "accept", label: "Approve" },
            { decision: "decline", label: "Deny" },
          ] satisfies ProviderApprovalOption[])
        : nativeApprovalOptions(options);
    const request: OrchestrationV2RuntimeRequest = {
      id: requestId,
      nodeId,
      providerTurnId: base.providerTurnId,
      nativeRequestRef: { driver, nativeId: id, strength: "strong" },
      kind: approval === undefined ? "user_input" : "permission",
      status: "pending",
      responseCapability: { type: "live", providerSessionId: input.providerSessionId },
      createdAt: now,
      resolvedAt: null,
    };
    const fields = {
      ...base,
      id: input.ids.derive.approvalTurnItem({ requestId }),
      nodeId,
      title: "OMP request",
      requestId,
      status: "waiting",
      updatedAt: now,
      completedAt: null,
    } as const;
    const item: TurnItem =
      approval === undefined
        ? {
            ...fields,
            type: "user_input_request",
            questions: [
              {
                id,
                header: "OMP",
                question: title,
                allowCustomAnswer: method !== "select",
                options: options.map((label, index) => ({
                  label,
                  value: label,
                  description:
                    stringField(
                      field(frame["optionDetails"], String(index)),
                      "description",
                    )?.trim() || label,
                })),
              },
            ],
          }
        : {
            ...fields,
            type: "approval_request",
            requestKind: "permission",
            prompt: stringField(frame, "message") ?? title,
            options: approval,
          };
    const answer = (response: Adapter.ProviderAdapterV2RuntimeRequestResponseInput) => {
      const selected = response.decision;
      if (method === "confirm") return { confirmed: selected === "accept" };
      const value =
        approval !== undefined
          ? approval.find((option) => option.decision === selected)?.label
          : response.answers?.[id];
      return typeof value === "string" && (method !== "select" || options.includes(value))
        ? { value }
        : { cancelled: true };
    };
    const dialog = { nativeId: id, item, request, rootNodeId: turn.rootNodeId, answer };
    dialogs.set(requestId, dialog);
    yield* publish(dialog, "pending");
    return requestId;
  });

  const respond = Effect.fn("OmpDialogs.respond")(function* (
    response: Adapter.ProviderAdapterV2RuntimeRequestResponseInput,
  ) {
    const dialog = dialogs.get(response.requestId);
    if (dialog === undefined)
      return yield* new Adapter.ProviderAdapterRuntimeRequestResponseError({
        driver,
        requestId: response.requestId,
      });
    yield* respondNative(dialog.nativeId, dialog.answer(response)).pipe(
      Effect.mapError(
        (cause) =>
          new Adapter.ProviderAdapterRuntimeRequestResponseError({
            driver,
            requestId: response.requestId,
            cause,
          }),
      ),
    );
    dialogs.delete(response.requestId);
    yield* publish(dialog, "resolved", response);
  });

  return { cancel, handle, respond };
}

function nativeApprovalOptions(
  options: ReadonlyArray<string>,
): ProviderApprovalOption[] | undefined {
  if (options.at(-1) !== "Deny") return undefined;
  const recognized = options.flatMap((label): ProviderApprovalOption[] => {
    let decision: ProviderApprovalDecision;
    if (label === "Approve" || label === "Approve Once") decision = "accept";
    else if (label === "Deny") decision = "decline";
    else if (label.startsWith("Approve ") && label.endsWith(" for this session"))
      decision = "acceptForSession";
    else return [];
    return [{ decision, label }];
  });
  if (
    recognized.length !== options.length ||
    !recognized.some((option) => option.decision === "accept")
  )
    return undefined;
  return recognized;
}
