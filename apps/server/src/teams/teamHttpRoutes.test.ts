import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import {
  AuthOrchestrationOperateScope,
  AuthOrchestrationReadScope,
  AuthSessionId,
  ProjectId,
  ProviderDriverKind,
  ProviderInstanceId,
  type ServerProvider,
} from "@t3tools/contracts";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { HttpRouter } from "effect/http";

import { TeamRunSnapshot } from "../../../../packages/contracts/src/agentTeam.ts";
import * as EnvironmentAuth from "../auth/EnvironmentAuth.ts";
import * as SessionStore from "../auth/SessionStore.ts";
import * as ServerConfig from "../config.ts";
import * as TaskAutoRouter from "./TaskAutoRouter.ts";
import * as TeamOrchestrator from "./TeamOrchestrator.ts";
import * as TeamStore from "./TeamStore.ts";
import * as TeamSubtaskExecutor from "./TeamSubtaskExecutor.ts";
import { layerHandlers } from "./teamHttpRoutes.ts";

const decodeRun = Schema.decodeUnknownSync(TeamRunSnapshot);
const provider: ServerProvider = {
  driver: ProviderDriverKind.make("omp"),
  instanceId: ProviderInstanceId.make("omp"),
  enabled: true,
  installed: true,
  status: "ready",
  version: null,
  auth: { status: "authenticated" },
  checkedAt: "2026-12-09T00:00:00.000Z",
  slashCommands: [],
  skills: [],
  models: [{ slug: "local/model", name: "Local Model", isCustom: false, capabilities: null }],
};

it.effect("authorizes mutations and streams snapshots until the session is invalidated", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const home = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-http-" });
    const invalidated = yield* Deferred.make<void>();
    const auth = Layer.mock(EnvironmentAuth.EnvironmentAuth, {
      authenticateHttpRequest: (request) => {
        const token = request.headers.authorization;
        return token === undefined
          ? Effect.fail(new EnvironmentAuth.ServerAuthMissingCredentialError({}))
          : Effect.succeed({
              sessionId: AuthSessionId.make("team-http-session"),
              subject: "team-http-session",
              method: "bearer-access-token",
              scopes:
                token === "Bearer operator"
                  ? [AuthOrchestrationReadScope, AuthOrchestrationOperateScope]
                  : [AuthOrchestrationReadScope],
            });
      },
    });
    const sessions = Layer.mock(SessionStore.SessionStore, {
      cookieName: "team-test",
      legacyCookieName: undefined,
      awaitInvalidation: () => Deferred.await(invalidated),
    });
    const executor = Layer.succeed(TeamSubtaskExecutor.TeamSubtaskExecutor, {
      execute: () => Effect.die("An approval-mode team must wait for approval"),
      resolveWorkspace: () =>
        Effect.succeed({
          projectId: ProjectId.make("project"),
          cwd: home,
          availableProviders: [provider],
          canCreateWorktrees: true,
        }),
    });
    const layer = layerHandlers.pipe(
      HttpRouter.provideRequest(
        TeamOrchestrator.layer.pipe(
          Layer.provideMerge(TeamStore.layer),
          Layer.provide(Layer.merge(TaskAutoRouter.layer, executor)),
        ),
      ),
      HttpRouter.provideRequest(Layer.merge(auth, sessions)),
      Layer.provide(ServerConfig.layerTest(home, home)),
      Layer.provide(NodeServices.layer),
    );
    const { handler } = yield* Effect.acquireRelease(
      Effect.sync(() => HttpRouter.toWebHandler(layer, { disableLogger: true })),
      ({ dispose }) => Effect.promise(dispose),
    );
    const call = (path: string, token?: string, body?: object) =>
      Effect.promise(() =>
        handler(
          new Request(`http://example.test/api/teams${path}`, {
            method: body === undefined ? "GET" : "POST",
            headers: {
              ...(token === undefined ? {} : { authorization: `Bearer ${token}` }),
              ...(body === undefined ? {} : { "content-type": "application/json" }),
            },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          }),
        ),
      );

    expect((yield* call("")).status).toBe(401);
    expect((yield* call("", "reader")).status).toBe(200);
    const input = { objective: "@agent:qa-verifier Verify the web interface." };
    expect((yield* call("/runs", "reader", input)).status).toBe(403);
    const created = yield* call("/runs", "operator", input);
    expect(created.status).toBe(201);
    const run = decodeRun(yield* Effect.promise(() => created.json()));
    expect(run.status).toBe("awaiting_approval");

    const response = yield* call(`/runs/${run.runId}/events`, "reader");
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    const reader = response.body!.getReader();
    const readFrame = Effect.promise(async () => {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) return undefined;
        const frame = new TextDecoder().decode(chunk.value);
        if (frame.startsWith("data: ")) return decodeRun(JSON.parse(frame.slice(6)));
      }
    });
    expect(yield* readFrame).toEqual(run);
    expect((yield* call(`/runs/${run.runId}/cancel`, "operator", {})).status).toBe(200);
    expect(yield* readFrame).toMatchObject({ runId: run.runId, status: "cancelled" });
    yield* Deferred.succeed(invalidated, undefined);
    expect(yield* readFrame).toBeUndefined();
  }).pipe(Effect.provide(NodeServices.layer)),
);
