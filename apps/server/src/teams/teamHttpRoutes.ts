import { AuthOrchestrationOperateScope, AuthOrchestrationReadScope } from "@t3tools/contracts";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import {
  HttpRouter,
  HttpServerRequest,
  HttpServerRespondable,
  HttpServerResponse,
} from "effect/http";

import {
  AgentTeamDraft,
  AgentTeamPatch,
  TeamAssignmentChanges,
  TeamAssignmentOverride,
  TeamRunInput,
  TeamRunSnapshot,
} from "../../../../packages/contracts/src/agentTeam.ts";
import * as EnvironmentAuth from "../auth/EnvironmentAuth.ts";
import * as SessionStore from "../auth/SessionStore.ts";
import {
  failEnvironmentAuthInvalid,
  failEnvironmentInternal,
  failEnvironmentScopeRequired,
} from "../auth/http.ts";
import { eventStreamResponse } from "../eventStreamResponse.ts";
import * as TaskAutoRouter from "./TaskAutoRouter.ts";
import * as TeamOrchestrator from "./TeamOrchestrator.ts";
import * as TeamStore from "./TeamStore.ts";
import * as TeamSubtaskExecutor from "./TeamSubtaskExecutor.ts";

class TeamHttpInputError extends Schema.TaggedError<TeamHttpInputError>()("TeamHttpInputError", {
  cause: Schema.Defect(),
}) {}

const ApprovalBody = Schema.Struct({
  overrides: Schema.optionalKey(Schema.Array(TeamAssignmentOverride).check(Schema.isMaxLength(32))),
});
const MAX_BODY_BYTES = ByteSize.bytes(1024 * 1024);
const NO_STORE = { "cache-control": "no-store" };
const encodeSnapshot = Schema.encodeEffect(Schema.fromJsonString(TeamRunSnapshot));

const json = (data: unknown, status = 200) =>
  HttpServerResponse.jsonUnsafe(data, { status, headers: NO_STORE });

const inputError = (cause: unknown) => new TeamHttpInputError({ cause });

type TeamEndpoint =
  | "listTeams"
  | "createTeam"
  | "updateTeam"
  | "deleteTeam"
  | "previewPlan"
  | "listRuns"
  | "createRun"
  | "getRun"
  | "approveRun"
  | "cancelRun"
  | "cancelSubtask"
  | "reassignSubtask"
  | "events";

const authorize = Effect.fn("teams.http.authorize")(function* (read: boolean) {
  const scope = read ? AuthOrchestrationReadScope : AuthOrchestrationOperateScope;
  const request = yield* HttpServerRequest.HttpServerRequest;
  const auth = yield* EnvironmentAuth.EnvironmentAuth;
  const session = yield* auth.authenticateHttpRequest(request).pipe(
    Effect.catchIf(EnvironmentAuth.isServerAuthCredentialError, (error) =>
      failEnvironmentAuthInvalid(
        EnvironmentAuth.serverAuthCredentialReason(error),
        EnvironmentAuth.serverAuthDpopFailureReason(error),
        EnvironmentAuth.serverAuthCredentialFailureReason(error),
      ),
    ),
    Effect.catchIf(EnvironmentAuth.isServerAuthInternalError, (error) =>
      failEnvironmentInternal("internal_error", error),
    ),
  );
  if (!session.scopes.includes(scope)) return yield* failEnvironmentScopeRequired(scope);
  return session;
});

const readBody = <A>(schema: Schema.ConstraintDecoder<A>) =>
  HttpServerRequest.schemaBodyJson(schema).pipe(Effect.mapError(inputError));

const readOptionalBody = <A>(schema: Schema.ConstraintCodec<A, string>) =>
  HttpServerRequest.HttpServerRequest.pipe(
    Effect.flatMap((request) => request.text),
    Effect.flatMap((text) => Schema.decodeEffect(schema)(text.trim() === "" ? "{}" : text)),
    Effect.mapError(inputError),
  );

const readParam = Effect.fn("teams.http.readParam")(function* (name: string) {
  const params = yield* HttpRouter.params;
  const id = params[name];
  if (id === undefined || id.length === 0 || id.length > 200)
    return yield* inputError("Invalid path parameter");
  return id;
});

/** Request handler for the registered team routes. */
export const handleTeamHttpRequest = Effect.fn("handleTeamHttpRequest")(
  function* (endpoint: TeamEndpoint) {
    const session = yield* authorize(
      endpoint === "listTeams" ||
        endpoint === "listRuns" ||
        endpoint === "getRun" ||
        endpoint === "events" ||
        endpoint === "previewPlan",
    );
    const teams = yield* TeamStore.TeamStore;
    const orchestrator = yield* TeamOrchestrator.TeamOrchestrator;
    switch (endpoint) {
      case "listTeams":
        return json(yield* teams.listTeams());
      case "createTeam":
        return json(yield* teams.createTeam(yield* readBody(AgentTeamDraft)), 201);
      case "updateTeam":
        return json(
          yield* teams.updateTeam(yield* readParam("id"), yield* readBody(AgentTeamPatch)),
        );
      case "deleteTeam":
        yield* teams.deleteTeam(yield* readParam("id"));
        return HttpServerResponse.empty({ status: 204 });
      case "previewPlan":
        return json(yield* orchestrator.previewPlan(yield* readBody(TeamRunInput)));
      case "listRuns":
        return json(yield* orchestrator.listRuns());
      case "createRun":
        return json(yield* orchestrator.planRun(yield* readBody(TeamRunInput)), 201);
      case "getRun":
        return json(yield* orchestrator.getRun(yield* readParam("runId")));
      case "approveRun": {
        const runId = yield* readParam("runId");
        const { overrides } = yield* readOptionalBody(Schema.fromJsonString(ApprovalBody));
        return json(yield* orchestrator.approveRun(runId, overrides));
      }
      case "cancelRun":
        return json(yield* orchestrator.cancelRun(yield* readParam("runId")));
      case "cancelSubtask":
        return json(
          yield* orchestrator.cancelSubtask(
            yield* readParam("runId"),
            yield* readParam("subtaskId"),
          ),
        );
      case "reassignSubtask":
        return json(
          yield* orchestrator.reassignSubtask(
            yield* readParam("runId"),
            yield* readParam("subtaskId"),
            yield* readBody(TeamAssignmentChanges),
          ),
        );
      case "events": {
        const runId = yield* readParam("runId");
        yield* orchestrator.getRun(runId);
        const sessions = yield* SessionStore.SessionStore;
        const events = orchestrator.events(runId).pipe(
          Stream.interruptWhen(
            sessions.awaitInvalidation(session.sessionId, session.proofKeyThumbprint),
          ),
          Stream.catch((cause) =>
            Stream.fromEffect(Effect.logWarning("Team event stream ended.", { cause })).pipe(
              Stream.drain,
            ),
          ),
        );
        return eventStreamResponse(events, encodeSnapshot);
      }
    }
  },
  (effect) =>
    effect.pipe(
      Effect.provideService(HttpServerRequest.MaxBodySize, MAX_BODY_BYTES),
      Effect.catchTags({
        EnvironmentAuthInvalidError: HttpServerRespondable.toResponse,
        EnvironmentInternalError: HttpServerRespondable.toResponse,
        EnvironmentScopeRequiredError: HttpServerRespondable.toResponse,
        TeamHttpInputError: () =>
          Effect.succeed(json({ code: "invalid_request", message: "Invalid team request." }, 400)),
        TeamDefinitionError: (error) =>
          Effect.succeed(
            json(
              { code: error.reason, message: error.message },
              error.reason === "not_found"
                ? 404
                : error.reason === "duplicate_member_id"
                  ? 400
                  : 409,
            ),
          ),
        TeamRoutingError: (error) =>
          Effect.succeed(json({ code: error.reason, message: error.message }, 422)),
        TeamWorkspaceError: (error) =>
          Effect.succeed(
            json(
              { code: error.reason, message: error.message },
              error.reason.endsWith("_not_found") ? 404 : 400,
            ),
          ),
        TeamRunError: (error) =>
          Effect.succeed(
            json(
              { code: error.reason, message: error.message },
              error.reason.endsWith("_not_found")
                ? 404
                : error.reason === "invalid_state"
                  ? 409
                  : 400,
            ),
          ),
        TeamStoreError: (cause) =>
          Effect.logError("Could not process team state.", { cause }).pipe(
            Effect.as(json({ code: "internal_error", message: cause.message }, 500)),
          ),
        TeamExecutionError: (cause) =>
          Effect.logError("Could not process team workspace.", { cause }).pipe(
            Effect.as(json({ code: "internal_error", message: cause.message }, 500)),
          ),
      }),
    ),
);

const api = "/api/teams";
const run = `${api}/runs/:runId` as const;
const subtask = `${run}/subtasks/:subtaskId` as const;
export const layerHandlers = HttpRouter.addAll([
  HttpRouter.route("GET", api, handleTeamHttpRequest("listTeams")),
  HttpRouter.route("POST", api, handleTeamHttpRequest("createTeam")),
  HttpRouter.route("PUT", `${api}/:id`, handleTeamHttpRequest("updateTeam")),
  HttpRouter.route("DELETE", `${api}/:id`, handleTeamHttpRequest("deleteTeam")),
  HttpRouter.route("POST", `${api}/route-plan`, handleTeamHttpRequest("previewPlan")),
  HttpRouter.route("GET", `${api}/runs`, handleTeamHttpRequest("listRuns")),
  HttpRouter.route("POST", `${api}/runs`, handleTeamHttpRequest("createRun")),
  HttpRouter.route("GET", run, handleTeamHttpRequest("getRun")),
  HttpRouter.route("POST", `${run}/approve`, handleTeamHttpRequest("approveRun")),
  HttpRouter.route("POST", `${run}/cancel`, handleTeamHttpRequest("cancelRun")),
  HttpRouter.route("POST", `${subtask}/cancel`, handleTeamHttpRequest("cancelSubtask")),
  HttpRouter.route("POST", `${subtask}/reassign`, handleTeamHttpRequest("reassignSubtask")),
  HttpRouter.route("GET", `${run}/events`, handleTeamHttpRequest("events")),
]);

export const layer = layerHandlers.pipe(
  HttpRouter.provideRequest(
    TeamOrchestrator.layer.pipe(
      Layer.provideMerge(TeamStore.layer),
      Layer.provide(Layer.merge(TaskAutoRouter.layer, TeamSubtaskExecutor.layer)),
    ),
  ),
);
