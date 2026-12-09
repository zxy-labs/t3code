import type { PreparedHttpAuthorization } from "@t3tools/client-runtime/connection";
import {
  AgentTeamDefinition,
  ORCHESTRATION_PROTOCOL_HEADER,
  ORCHESTRATION_PROTOCOL_VERSION_TEXT,
  TeamRoutingPlan,
  TeamRunSnapshot,
  type AgentTeamDefinition as TeamDefinition,
  type AgentTeamDraft as TeamDraft,
  type AgentTeamPatch as TeamPatch,
  type TeamAssignmentChanges as AssignmentChanges,
  type TeamAssignmentOverride as AssignmentOverride,
  type TeamRoutingPlan as RoutingPlan,
  type TeamRunInput as RunInput,
  type TeamRunSnapshot as RunSnapshot,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { msg } from "gt-react";

import { isTerminalTeamRun } from "./teamLayout.logic";
import { m } from "~/i18n/messages";

type TeamHttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export class TeamApiError {
  readonly _tag = "TeamApiError";
  readonly status: number;
  readonly code: string;
  readonly message: string;

  constructor(status: number, code: string, message: string) {
    this.status = status;
    this.code = code;
    this.message = message;
  }
}

export interface TeamDpopSignInput {
  readonly method: TeamHttpMethod;
  readonly url: string;
  readonly accessToken: string;
}

export interface TeamHttpSession {
  readonly httpBaseUrl: string;
  readonly credentials: RequestCredentials;
  authorize(input: {
    readonly method: TeamHttpMethod;
    readonly url: string;
  }): Promise<Readonly<Record<string, string>>>;
}

export interface TeamRunEventHandlers {
  readonly onSnapshot: (snapshot: RunSnapshot) => void;
  readonly onError?: (error: TeamApiError, info: { readonly willRetry: boolean }) => void;
}

export interface TeamEventSubscriptionOptions {
  readonly signal?: AbortSignal;
  readonly retryDelayMs?: (attempt: number) => number;
  readonly fetch?: typeof fetch;
}

const TEAMS_PATH = "/api/teams";
const decodeTeams = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Array(AgentTeamDefinition)),
);
const decodeTeam = Schema.decodeUnknownOption(Schema.fromJsonString(AgentTeamDefinition));
const decodeRuns = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Array(TeamRunSnapshot)));
const decodeRun = Schema.decodeUnknownOption(Schema.fromJsonString(TeamRunSnapshot));
const decodePlan = Schema.decodeUnknownOption(Schema.fromJsonString(TeamRoutingPlan));
const decodeErrorBody = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({
      code: Schema.optionalKey(Schema.String),
      message: Schema.optionalKey(Schema.String),
    }),
  ),
);

const retryWait = (attempt: number) => Math.min(15_000, 500 * 2 ** Math.min(attempt, 5));

function failedMessage(): string {
  return m(msg("The team request failed."));
}

function endpoint(httpBaseUrl: string, path: string): string {
  const url = new URL(httpBaseUrl);
  url.pathname = path;
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function teamHttpSessionFromConnection(
  connection: {
    readonly httpBaseUrl: string;
    readonly httpAuthorization: PreparedHttpAuthorization | null;
  },
  signDpop: (input: TeamDpopSignInput) => Promise<string>,
): TeamHttpSession {
  const authorization = connection.httpAuthorization;
  return {
    httpBaseUrl: connection.httpBaseUrl,
    credentials: authorization === null ? "include" : "omit",
    authorize: async ({ method, url }) => {
      if (authorization === null) return {};
      if (authorization._tag === "Bearer") {
        return { authorization: `Bearer ${authorization.token}` };
      }
      const proof = await signDpop({
        method,
        url,
        accessToken: authorization.accessToken,
      });
      return { authorization: `DPoP ${authorization.accessToken}`, dpop: proof };
    },
  };
}

function errorFrom(response: Response, text: string): TeamApiError {
  const decoded = decodeErrorBody(text);
  const body = Option.isSome(decoded) ? decoded.value : null;
  return new TeamApiError(
    response.status,
    body?.code && body.code.length > 0 ? body.code : "request_failed",
    body?.message && body.message.length > 0
      ? body.message
      : response.statusText || failedMessage(),
  );
}

async function readJson<A>(
  session: TeamHttpSession,
  fetchImpl: typeof fetch,
  method: TeamHttpMethod,
  path: string,
  decode: (text: string) => Option.Option<A>,
  body?: unknown,
  signal?: AbortSignal,
): Promise<A> {
  const url = endpoint(session.httpBaseUrl, path);
  const headers = await session.authorize({ method, url });
  const response = await fetchImpl(url, {
    method,
    credentials: session.credentials,
    cache: "no-store",
    headers: {
      accept: "application/json",
      [ORCHESTRATION_PROTOCOL_HEADER]: ORCHESTRATION_PROTOCOL_VERSION_TEXT,
      ...headers,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(signal === undefined ? {} : { signal }),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (!response.ok) throw errorFrom(response, text);
  const decoded = decode(text);
  if (Option.isNone(decoded)) {
    throw new TeamApiError(response.status, "invalid_response", failedMessage());
  }
  return decoded.value;
}

function consumeSse(buffer: string, onData: (json: string) => void): string {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    const data = part
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice("data:".length).trimStart())
      .join("\n");
    if (data.length > 0) onData(data);
  }
  return rest;
}

async function readEventStream(
  session: TeamHttpSession,
  fetchImpl: typeof fetch,
  runId: string,
  handlers: TeamRunEventHandlers,
  signal: AbortSignal,
): Promise<"terminal" | "retry"> {
  const path = `${TEAMS_PATH}/runs/${encodeURIComponent(runId)}/events`;
  const url = endpoint(session.httpBaseUrl, path);
  const headers = await session.authorize({ method: "GET", url });
  const response = await fetchImpl(url, {
    method: "GET",
    credentials: session.credentials,
    cache: "no-store",
    signal,
    headers: {
      accept: "text/event-stream",
      [ORCHESTRATION_PROTOCOL_HEADER]: ORCHESTRATION_PROTOCOL_VERSION_TEXT,
      ...headers,
    },
  });
  if (!response.ok || response.body === null) {
    const text = await response.text();
    const error = errorFrom(response, text);
    const willRetry = error.status !== 401 && error.status !== 403 && error.status !== 404;
    handlers.onError?.(error, { willRetry });
    if (!willRetry) throw error;
    return "retry";
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let terminal = false;
  const emit = (json: string) => {
    const decoded = decodeRun(json);
    if (Option.isNone(decoded)) return;
    if (isTerminalTeamRun(decoded.value.status)) terminal = true;
    handlers.onSnapshot(decoded.value);
  };
  while (!signal.aborted && !terminal) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer = consumeSse(buffer + decoder.decode(chunk.value, { stream: true }), emit);
  }
  if (terminal) {
    void reader.cancel().catch(() => {});
  }
  buffer += decoder.decode();
  if (buffer.trim().length > 0) consumeSse(`${buffer}\n\n`, emit);
  return terminal ? "terminal" : "retry";
}

function wait(delayMs: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted || delayMs <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (timer !== undefined) clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    timer = setTimeout(finish, delayMs);
    signal.addEventListener("abort", finish, { once: true });
  });
}

/** Live snapshots for one run. The returned function aborts the stream and any retry. */
export function subscribeTeamRunEvents(
  session: TeamHttpSession,
  runId: string,
  handlers: TeamRunEventHandlers,
  options?: TeamEventSubscriptionOptions,
): () => void {
  const controller = new AbortController();
  const external = options?.signal;
  const onExternalAbort = () => controller.abort();
  external?.addEventListener("abort", onExternalAbort, { once: true });
  const fetchImpl = options?.fetch ?? globalThis.fetch;
  const delayFor = options?.retryDelayMs ?? retryWait;

  const run = async () => {
    let attempt = 0;
    for (;;) {
      if (controller.signal.aborted) return;
      const pass = await readEventStream(
        session,
        fetchImpl,
        runId,
        handlers,
        controller.signal,
      ).then(
        (outcome) => outcome,
        (cause: unknown) => {
          if (controller.signal.aborted) return "terminal" as const;
          if (cause instanceof TeamApiError) return "stop" as const;
          handlers.onError?.(
            new TeamApiError(
              0,
              "network",
              cause instanceof Error ? cause.message : failedMessage(),
            ),
            { willRetry: true },
          );
          return "retry" as const;
        },
      );
      if (pass !== "retry" || controller.signal.aborted) return;
      attempt += 1;
      await wait(delayFor(attempt), controller.signal);
    }
  };
  void run();
  return () => {
    controller.abort();
    external?.removeEventListener("abort", onExternalAbort);
  };
}

export interface TeamApi {
  readonly listTeams: (signal?: AbortSignal) => Promise<readonly TeamDefinition[]>;
  readonly createTeam: (draft: TeamDraft, signal?: AbortSignal) => Promise<TeamDefinition>;
  readonly updateTeam: (
    id: string,
    patch: TeamPatch,
    signal?: AbortSignal,
  ) => Promise<TeamDefinition>;
  readonly deleteTeam: (id: string, signal?: AbortSignal) => Promise<void>;
  readonly previewPlan: (input: RunInput, signal?: AbortSignal) => Promise<RoutingPlan>;
  readonly listRuns: (signal?: AbortSignal) => Promise<readonly RunSnapshot[]>;
  readonly createRun: (input: RunInput, signal?: AbortSignal) => Promise<RunSnapshot>;
  readonly getRun: (runId: string, signal?: AbortSignal) => Promise<RunSnapshot>;
  readonly approveRun: (
    runId: string,
    overrides?: readonly AssignmentOverride[],
    signal?: AbortSignal,
  ) => Promise<RunSnapshot>;
  readonly cancelRun: (runId: string, signal?: AbortSignal) => Promise<RunSnapshot>;
  readonly cancelSubtask: (
    runId: string,
    subtaskId: string,
    signal?: AbortSignal,
  ) => Promise<RunSnapshot>;
  readonly reassignSubtask: (
    runId: string,
    subtaskId: string,
    changes: AssignmentChanges,
    signal?: AbortSignal,
  ) => Promise<RunSnapshot>;
}

async function readEmpty(
  session: TeamHttpSession,
  fetchImpl: typeof fetch,
  method: TeamHttpMethod,
  path: string,
  signal?: AbortSignal,
): Promise<void> {
  const url = endpoint(session.httpBaseUrl, path);
  const headers = await session.authorize({ method, url });
  const response = await fetchImpl(url, {
    method,
    credentials: session.credentials,
    cache: "no-store",
    headers: {
      accept: "application/json",
      [ORCHESTRATION_PROTOCOL_HEADER]: ORCHESTRATION_PROTOCOL_VERSION_TEXT,
      ...headers,
    },
    ...(signal === undefined ? {} : { signal }),
  });
  if (!response.ok) throw errorFrom(response, await response.text());
}

export function createTeamApi(
  session: TeamHttpSession,
  fetchImpl: typeof fetch = globalThis.fetch,
): TeamApi {
  const json = <A>(
    method: TeamHttpMethod,
    path: string,
    decode: (text: string) => Option.Option<A>,
    body?: unknown,
    signal?: AbortSignal,
  ) => readJson(session, fetchImpl, method, path, decode, body, signal);
  const runPath = (runId: string) => `${TEAMS_PATH}/runs/${encodeURIComponent(runId)}`;
  return {
    listTeams: (signal) => json("GET", TEAMS_PATH, decodeTeams, undefined, signal),
    createTeam: (draft, signal) => json("POST", TEAMS_PATH, decodeTeam, draft, signal),
    updateTeam: (id, patch, signal) =>
      json("PUT", `${TEAMS_PATH}/${encodeURIComponent(id)}`, decodeTeam, patch, signal),
    deleteTeam: (id, signal) =>
      readEmpty(session, fetchImpl, "DELETE", `${TEAMS_PATH}/${encodeURIComponent(id)}`, signal),
    previewPlan: (input, signal) =>
      json("POST", `${TEAMS_PATH}/route-plan`, decodePlan, input, signal),
    listRuns: (signal) => json("GET", `${TEAMS_PATH}/runs`, decodeRuns, undefined, signal),
    createRun: (input, signal) => json("POST", `${TEAMS_PATH}/runs`, decodeRun, input, signal),
    getRun: (runId, signal) => json("GET", runPath(runId), decodeRun, undefined, signal),
    approveRun: (runId, overrides, signal) =>
      json(
        "POST",
        `${runPath(runId)}/approve`,
        decodeRun,
        overrides === undefined || overrides.length === 0 ? {} : { overrides },
        signal,
      ),
    cancelRun: (runId, signal) =>
      json("POST", `${runPath(runId)}/cancel`, decodeRun, undefined, signal),
    cancelSubtask: (runId, subtaskId, signal) =>
      json(
        "POST",
        `${runPath(runId)}/subtasks/${encodeURIComponent(subtaskId)}/cancel`,
        decodeRun,
        undefined,
        signal,
      ),
    reassignSubtask: (runId, subtaskId, changes, signal) =>
      json(
        "POST",
        `${runPath(runId)}/subtasks/${encodeURIComponent(subtaskId)}/reassign`,
        decodeRun,
        changes,
        signal,
      ),
  };
}

export function teamErrorMessage(cause: unknown): string {
  if (cause instanceof TeamApiError && cause.message.trim().length > 0) return cause.message;
  if (cause instanceof Error && cause.name === "AbortError") return "";
  return failedMessage();
}
