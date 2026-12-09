import type { PreparedConnection } from "@t3tools/client-runtime/connection";
import { ManagedRelay } from "@t3tools/client-runtime/relay";
import type {
  AgentTeamDefinition,
  AgentTeamDraft,
  AgentTeamPatch,
  EnvironmentId,
  TeamAssignmentChanges,
  TeamAssignmentOverride,
  TeamRoutingPlan,
  TeamRunInput,
  TeamRunSnapshot,
  ThreadId,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { useEffect, useRef, useState } from "react";

import { runtime } from "~/lib/runtime";
import { usePreparedConnection } from "~/state/session";
import {
  createTeamApi,
  subscribeTeamRunEvents,
  teamErrorMessage,
  teamHttpSessionFromConnection,
  type TeamApi,
  type TeamDpopSignInput,
  type TeamHttpSession,
} from "./teamApi";
import { isTerminalTeamRun, mergeTeamRuns } from "./teamLayout.logic";

export interface UseAgentTeamsOptions {
  readonly environmentId: EnvironmentId | null;
  readonly threadId?: ThreadId | undefined;
}

export interface AgentTeamsController {
  readonly connected: boolean;
  readonly loading: boolean;
  readonly busy: boolean;
  readonly error: string | null;
  readonly teams: readonly AgentTeamDefinition[];
  readonly runs: readonly TeamRunSnapshot[];
  readonly selectedRunId: string | null;
  readonly activeRun: TeamRunSnapshot | null;
  readonly routePreview: TeamRoutingPlan | null;
  readonly selectRun: (runId: string | null) => void;
  readonly refresh: () => void;
  readonly clearError: () => void;
  readonly clearRoutePreview: () => void;
  readonly previewRoute: (input: TeamRunInput) => Promise<TeamRoutingPlan | null>;
  readonly launch: (input: TeamRunInput) => Promise<TeamRunSnapshot | null>;
  readonly approve: (
    runId: string,
    overrides: readonly TeamAssignmentOverride[],
  ) => Promise<TeamRunSnapshot | null>;
  readonly cancelRun: (runId: string) => Promise<TeamRunSnapshot | null>;
  readonly cancelSubtask: (runId: string, subtaskId: string) => Promise<TeamRunSnapshot | null>;
  readonly reassignSubtask: (
    runId: string,
    subtaskId: string,
    changes: TeamAssignmentChanges,
  ) => Promise<TeamRunSnapshot | null>;
  readonly createTeam: (draft: AgentTeamDraft) => Promise<AgentTeamDefinition | null>;
  readonly updateTeam: (id: string, patch: AgentTeamPatch) => Promise<AgentTeamDefinition | null>;
  readonly deleteTeam: (id: string) => Promise<boolean>;
}

interface TeamCatalog {
  readonly key: string;
  readonly teams: readonly AgentTeamDefinition[];
  readonly runs: readonly TeamRunSnapshot[];
}

const signTeamDpop = (input: TeamDpopSignInput) =>
  runtime.runPromise(
    Effect.gen(function* () {
      const signer = yield* ManagedRelay.ManagedRelayDpopSigner;
      return yield* signer.createProof({
        method: input.method,
        url: input.url,
        accessToken: input.accessToken,
      });
    }),
  );

function connectionKeyOf(prepared: PreparedConnection | null): string | null {
  if (prepared === null) return null;
  const authorization = prepared.httpAuthorization;
  if (authorization === null) return `${prepared.httpBaseUrl}|cookie`;
  if (authorization._tag === "Bearer")
    return `${prepared.httpBaseUrl}|bearer|${authorization.token}`;
  return `${prepared.httpBaseUrl}|dpop|${authorization.accessToken}`;
}

function sessionOf(prepared: PreparedConnection | null): TeamHttpSession | null {
  if (prepared === null) return null;
  return teamHttpSessionFromConnection(prepared, signTeamDpop);
}

export function useAgentTeams(options: UseAgentTeamsOptions): AgentTeamsController {
  const prepared = Option.getOrNull(usePreparedConnection(options.environmentId));
  const connectionKey = connectionKeyOf(prepared);
  const epoch = useRef(0);
  const [catalog, setCatalog] = useState<TeamCatalog | null>(null);
  const [selection, setSelection] = useState<{
    owner: ThreadId | undefined;
    runId: string | null;
  } | null>(null);
  const chosenRunId = selection?.owner === options.threadId ? selection?.runId : null;
  const setChosenRunId = (runId: string | null) => setSelection({ owner: options.threadId, runId });
  const [routePreview, setRoutePreview] = useState<TeamRoutingPlan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  const teams = catalog?.key === connectionKey ? catalog.teams : [];
  const runs = catalog?.key === connectionKey ? catalog.runs : [];
  const threadRuns =
    options.threadId === undefined
      ? runs
      : runs.filter((run) => run.parentThreadId === options.threadId);
  const activeRun =
    runs.find((run) => run.runId === chosenRunId) ??
    threadRuns.find((run) => !isTerminalTeamRun(run.status)) ??
    threadRuns[0] ??
    null;
  const selectedRunId = activeRun?.runId ?? null;
  const streamingRunId = activeRun && !isTerminalTeamRun(activeRun.status) ? activeRun.runId : null;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the team catalog in step with the environment HTTP session while this hook is mounted
  useEffect(() => {
    const session = sessionOf(prepared);
    const key = connectionKeyOf(prepared);
    if (session === null || key === null || revision < 0) return;
    const generation = epoch.current;
    const controller = new AbortController();
    const api = createTeamApi(session);
    void Promise.all([api.listTeams(controller.signal), api.listRuns(controller.signal)]).then(
      ([nextTeams, nextRuns]) => {
        if (controller.signal.aborted) return;
        setCatalog((current) => {
          const local = current?.key === key ? current : { key, teams: [], runs: [] };
          return {
            key,
            teams: epoch.current === generation ? nextTeams : local.teams,
            runs: mergeTeamRuns(local.runs, nextRuns),
          };
        });
        setError(null);
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return;
        const message = teamErrorMessage(cause);
        if (message.length > 0) setError(message);
        setCatalog((current) => (current?.key === key ? current : { key, teams: [], runs: [] }));
      },
    );
    return () => controller.abort();
  }, [prepared, revision]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- subscribes to the selected team run's server-sent events and closes the stream on cleanup
  useEffect(() => {
    const session = sessionOf(prepared);
    const key = connectionKeyOf(prepared);
    if (session === null || key === null || streamingRunId === null) return;
    const runId = streamingRunId;
    return subscribeTeamRunEvents(session, runId, {
      onSnapshot(snapshot) {
        if (snapshot.runId !== runId) return;
        setCatalog((current) => {
          const local = current?.key === key ? current : { key, teams: [], runs: [] };
          return { ...local, key, runs: mergeTeamRuns(local.runs, [snapshot]) };
        });
      },
      onError(cause, info) {
        if (!info.willRetry) setError(cause.message);
      },
    });
  }, [prepared, streamingRunId]);

  const rememberRun = (run: TeamRunSnapshot) => {
    if (connectionKey === null) return;
    const key = connectionKey;
    setChosenRunId(run.runId);
    setCatalog((current) => {
      const local = current?.key === key ? current : { key, teams: [], runs: [] };
      return { ...local, key, runs: mergeTeamRuns(local.runs, [run]) };
    });
  };

  const mutate = <A>(
    work: (api: TeamApi) => Promise<A>,
    onSuccess: (value: A) => void,
  ): Promise<A | null> => {
    const session = sessionOf(prepared);
    if (session === null) return Promise.resolve(null);
    setBusy(true);
    return work(createTeamApi(session)).then(
      (value) => {
        epoch.current += 1;
        onSuccess(value);
        setBusy(false);
        setError(null);
        return value;
      },
      (cause: unknown) => {
        setBusy(false);
        const message = teamErrorMessage(cause);
        if (message.length > 0) setError(message);
        return null;
      },
    );
  };

  return {
    connected: prepared !== null,
    loading: prepared !== null && catalog?.key !== connectionKey,
    busy,
    error,
    teams,
    runs,
    selectedRunId,
    activeRun,
    routePreview,
    selectRun: setChosenRunId,
    refresh: () => setRevision((value) => value + 1),
    clearError: () => setError(null),
    clearRoutePreview: () => setRoutePreview(null),
    previewRoute: (input) =>
      mutate(
        (api) => api.previewPlan(input),
        (preview) => setRoutePreview(preview),
      ),
    launch: (input) =>
      mutate(
        (api) => api.createRun(input),
        (run) => {
          setRoutePreview(null);
          rememberRun(run);
        },
      ),
    approve: (runId, overrides) =>
      mutate(
        (api) => api.approveRun(runId, overrides),
        (run) => rememberRun(run),
      ),
    cancelRun: (runId) =>
      mutate(
        (api) => api.cancelRun(runId),
        (run) => rememberRun(run),
      ),
    cancelSubtask: (runId, subtaskId) =>
      mutate(
        (api) => api.cancelSubtask(runId, subtaskId),
        (run) => rememberRun(run),
      ),
    reassignSubtask: (runId, subtaskId, changes) =>
      mutate(
        (api) => api.reassignSubtask(runId, subtaskId, changes),
        (run) => rememberRun(run),
      ),
    createTeam: (draft) =>
      mutate(
        (api) => api.createTeam(draft),
        (team) => {
          if (connectionKey === null) return;
          const key = connectionKey;
          setCatalog((current) => {
            const local = current?.key === key ? current : { key, teams: [], runs: [] };
            return {
              ...local,
              key,
              teams: [team, ...local.teams.filter((item) => item.id !== team.id)],
            };
          });
        },
      ),
    updateTeam: (id, patch) =>
      mutate(
        (api) => api.updateTeam(id, patch),
        (team) => {
          if (connectionKey === null) return;
          const key = connectionKey;
          setCatalog((current) => {
            const local = current?.key === key ? current : { key, teams: [], runs: [] };
            const exists = local.teams.some((item) => item.id === id);
            const teams = exists
              ? local.teams.map((item) => (item.id === id ? team : item))
              : [team, ...local.teams];
            return { ...local, key, teams };
          });
        },
      ),
    deleteTeam: (id) =>
      mutate(
        (api) => api.deleteTeam(id).then(() => true),
        () => {
          if (connectionKey === null) return;
          const key = connectionKey;
          setCatalog((current) => {
            if (current?.key !== key) return current;
            return { ...current, teams: current.teams.filter((team) => team.id !== id) };
          });
        },
      ).then((removed) => removed === true),
  };
}
