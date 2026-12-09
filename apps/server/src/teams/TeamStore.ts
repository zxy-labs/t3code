import { randomUuidV4 } from "@t3tools/provider-core/server/randomUuid";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import {
  AgentTeamDefinition,
  TeamRunSnapshot,
  type AgentTeamDraft,
  type AgentTeamPatch,
} from "../../../../packages/contracts/src/agentTeam.ts";
import * as ServerConfig from "../config.ts";
import { builtInTeams } from "./builtInTeams.ts";

const RETAINED_RUNS = 50;
const TeamState = Schema.Struct({
  teams: Schema.Array(AgentTeamDefinition),
  runs: Schema.Array(TeamRunSnapshot),
});
const codec = Schema.fromJsonString(TeamState);

export class TeamStoreError extends Schema.TaggedError<TeamStoreError>()("TeamStoreError", {
  operation: Schema.Literals(["read", "write"]),
  cause: Schema.Defect(),
}) {
  override get message() {
    return `Could not ${this.operation} team state.`;
  }
}

export class TeamDefinitionError extends Schema.TaggedError<TeamDefinitionError>()(
  "TeamDefinitionError",
  {
    reason: Schema.Literals(["not_found", "built_in", "duplicate_slug", "duplicate_member_id"]),
  },
) {
  override get message() {
    switch (this.reason) {
      case "not_found":
        return "Team not found.";
      case "built_in":
        return "Built-in teams cannot be deleted.";
      case "duplicate_slug":
        return "A team already uses this slug.";
      case "duplicate_member_id":
        return "Team member IDs must be unique.";
    }
  }
}

type DefinitionFailure = TeamDefinitionError | TeamStoreError;

export class TeamStore extends Context.Service<
  TeamStore,
  {
    readonly listTeams: () => Effect.Effect<ReadonlyArray<AgentTeamDefinition>, TeamStoreError>;
    readonly getTeam: (
      id: string,
    ) => Effect.Effect<AgentTeamDefinition | undefined, TeamStoreError>;
    readonly createTeam: (
      draft: AgentTeamDraft,
    ) => Effect.Effect<AgentTeamDefinition, DefinitionFailure>;
    readonly updateTeam: (
      id: string,
      patch: AgentTeamPatch,
    ) => Effect.Effect<AgentTeamDefinition, DefinitionFailure>;
    readonly deleteTeam: (id: string) => Effect.Effect<void, DefinitionFailure>;
    readonly saveRun: (run: TeamRunSnapshot) => Effect.Effect<void, TeamStoreError>;
    readonly listRuns: () => Effect.Effect<ReadonlyArray<TeamRunSnapshot>, TeamStoreError>;
    readonly getRun: (runId: string) => Effect.Effect<TeamRunSnapshot | undefined, TeamStoreError>;
  }
>()("t3/teams/TeamStore") {}

export function isTerminalTeamRun(run: TeamRunSnapshot) {
  return run.status === "completed" || run.status === "failed" || run.status === "cancelled";
}

function overlayBuiltIns(teams: ReadonlyArray<AgentTeamDefinition>) {
  const byId = new Map(builtInTeams.map((team) => [team.id, team]));
  for (const team of teams) byId.set(team.id, team);
  return [...byId.values()];
}

const make = Effect.gen(function* () {
  const { stateDir } = yield* ServerConfig.ServerConfig;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const lock = yield* Semaphore.make(1);
  const directory = path.join(stateDir, "teams");
  const destination = path.join(directory, "state.json");
  let state: typeof TeamState.Type | undefined;

  const load = Effect.fn("TeamStore.load")(
    function* () {
      if (state !== undefined) return state;
      const raw = yield* fs.readFileString(destination).pipe(
        Effect.catchTags({
          PlatformError: (error) =>
            error.reason._tag === "NotFound" ? Effect.undefined : Effect.fail(error),
        }),
      );
      state = raw === undefined ? { teams: [], runs: [] } : yield* Schema.decodeEffect(codec)(raw);
      return state;
    },
    Effect.mapError((cause) => new TeamStoreError({ operation: "read", cause })),
  );

  const persist = Effect.fn("TeamStore.persist")(function* (next: typeof TeamState.Type) {
    const temporary = path.join(directory, `state-${yield* randomUuidV4}.tmp`);
    yield* Effect.gen(function* () {
      const json = yield* Schema.encodeEffect(codec)(next);
      yield* fs.makeDirectory(directory, { recursive: true, mode: 0o700 });
      yield* fs.writeFileString(temporary, json, { mode: 0o600 });
      yield* fs.rename(temporary, destination);
      state = next;
    }).pipe(
      Effect.onError(() => fs.remove(temporary, { force: true }).pipe(Effect.ignore)),
      Effect.mapError((cause) => new TeamStoreError({ operation: "write", cause })),
    );
  });

  const validate = Effect.fn("TeamStore.validate")(function* (
    team: AgentTeamDefinition,
    all: ReadonlyArray<AgentTeamDefinition>,
  ) {
    if (
      all.some(
        (other) => other.id !== team.id && (other.slug === team.slug || other.id === team.slug),
      )
    ) {
      return yield* new TeamDefinitionError({ reason: "duplicate_slug" });
    }
    if (new Set(team.members.map((member) => member.id)).size !== team.members.length) {
      return yield* new TeamDefinitionError({ reason: "duplicate_member_id" });
    }
  });

  const now = DateTime.now.pipe(Effect.map(DateTime.formatIso));
  return TeamStore.of({
    listTeams: Effect.fn("TeamStore.listTeams")(() =>
      load().pipe(
        Effect.map((current) => overlayBuiltIns(current.teams)),
        lock.withPermit,
      ),
    ),
    getTeam: Effect.fn("TeamStore.getTeam")((id) =>
      load().pipe(
        Effect.map((current) =>
          overlayBuiltIns(current.teams).find((team) => team.id === id || team.slug === id),
        ),
        lock.withPermit,
      ),
    ),
    createTeam: Effect.fn("TeamStore.createTeam")(
      function* (draft) {
        const current = yield* load();
        const createdAt = yield* now;
        const team = {
          ...draft,
          id: yield* randomUuidV4,
          builtIn: false,
          createdAt,
          updatedAt: createdAt,
        };
        yield* validate(team, overlayBuiltIns(current.teams));
        yield* persist({ ...current, teams: [...current.teams, team] });
        return team;
      },
      Effect.uninterruptible,
      lock.withPermit,
    ),
    updateTeam: Effect.fn("TeamStore.updateTeam")(
      function* (id, patch) {
        const current = yield* load();
        const all = overlayBuiltIns(current.teams);
        const existing = all.find((team) => team.id === id || team.slug === id);
        if (existing === undefined) return yield* new TeamDefinitionError({ reason: "not_found" });
        const team = { ...existing, ...patch, updatedAt: yield* now };
        yield* validate(team, all);
        yield* persist({
          ...current,
          teams: [...current.teams.filter((entry) => entry.id !== team.id), team],
        });
        return team;
      },
      Effect.uninterruptible,
      lock.withPermit,
    ),
    deleteTeam: Effect.fn("TeamStore.deleteTeam")(
      function* (id) {
        const current = yield* load();
        const team = overlayBuiltIns(current.teams).find(
          (entry) => entry.id === id || entry.slug === id,
        );
        if (team === undefined) return yield* new TeamDefinitionError({ reason: "not_found" });
        if (team.builtIn) return yield* new TeamDefinitionError({ reason: "built_in" });
        yield* persist({
          ...current,
          teams: current.teams.filter((entry) => entry.id !== team.id),
        });
      },
      Effect.uninterruptible,
      lock.withPermit,
    ),
    saveRun: Effect.fn("TeamStore.saveRun")(
      function* (run) {
        const current = yield* load();
        const runs = [run, ...current.runs.filter((entry) => entry.runId !== run.runId)];
        let terminalCount = 0;
        yield* persist({
          ...current,
          runs: runs.filter(
            (entry) => !isTerminalTeamRun(entry) || ++terminalCount <= RETAINED_RUNS,
          ),
        });
      },
      Effect.uninterruptible,
      lock.withPermit,
    ),
    listRuns: Effect.fn("TeamStore.listRuns")(() =>
      load().pipe(
        Effect.map((current) => current.runs),
        lock.withPermit,
      ),
    ),
    getRun: Effect.fn("TeamStore.getRun")((id) =>
      load().pipe(
        Effect.map((current) => current.runs.find((run) => run.runId === id)),
        lock.withPermit,
      ),
    ),
  });
});

export const layer = Layer.effect(TeamStore, make);
