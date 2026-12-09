import {
  ORCHESTRATION_PROTOCOL_HEADER,
  ORCHESTRATION_PROTOCOL_VERSION_TEXT,
  ProviderDriverKind,
  ProviderInstanceId,
  type TeamRunSnapshot,
} from "@t3tools/contracts";
import { describe, expect, it, vi } from "vite-plus/test";

import {
  createTeamApi,
  subscribeTeamRunEvents,
  teamHttpSessionFromConnection,
  type TeamHttpSession,
} from "./teamApi";

const provider = ProviderInstanceId.make("omp");
const driver = ProviderDriverKind.make("omp");

function snapshot(status: TeamRunSnapshot["status"]): TeamRunSnapshot {
  return {
    runId: "run-1",
    teamId: "fullstack-squad",
    teamName: "Fullstack Squad",
    cwd: "/work",
    objective: "Ship the panel",
    status,
    plan: {
      planId: "plan-1",
      teamId: "fullstack-squad",
      objective: "Ship the panel",
      summary: "One stage",
      executionMode: "approval",
      routerSource: "heuristic",
      createdAt: "2026-12-09T00:00:00.000Z",
      assignments: [
        {
          subtaskId: "task-1",
          title: "Build",
          prompt: "Build it",
          memberId: "frontend",
          memberName: "Frontend",
          memberRole: "frontend",
          dependsOn: [],
          providerInstanceId: provider,
          driverKind: driver,
          model: "local",
          thinkingLevel: "medium",
          workspaceIsolation: "shared",
          rationale: "The work is in the client.",
        },
      ],
    },
    memberRuns: [
      {
        subtaskId: "task-1",
        memberId: "frontend",
        memberName: "Frontend",
        memberRole: "frontend",
        title: "Build",
        status: "pending",
        providerInstanceId: provider,
        model: "local",
        thinkingLevel: "medium",
        workspaceIsolation: "shared",
        dependsOn: [],
      },
    ],
    handoffs: [],
    createdAt: "2026-12-09T00:00:00.000Z",
    updatedAt: "2026-12-09T00:00:00.000Z",
  };
}

function header(init: RequestInit | undefined, name: string): string | null {
  return new Headers(init?.headers).get(name);
}

describe("teamHttpSessionFromConnection", () => {
  it("sends cookies for a paired browser and bearer or DPoP headers otherwise", async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      calls.push({ url: String(input), init });
      return new Response("[]", { status: 200 });
    };
    const cookie: TeamHttpSession = teamHttpSessionFromConnection(
      { httpBaseUrl: "http://127.0.0.1:13773/ignored", httpAuthorization: null },
      async () => "unused",
    );
    await createTeamApi(cookie, fetchImpl).listTeams();
    expect(calls[0]?.url).toBe("http://127.0.0.1:13773/api/teams");
    expect(calls[0]?.init?.credentials).toBe("include");
    expect(header(calls[0]?.init, "authorization")).toBeNull();
    expect(header(calls[0]?.init, ORCHESTRATION_PROTOCOL_HEADER)).toBe(
      ORCHESTRATION_PROTOCOL_VERSION_TEXT,
    );

    const bearer = teamHttpSessionFromConnection(
      {
        httpBaseUrl: "https://tunnel.example",
        httpAuthorization: { _tag: "Bearer", token: "secret" },
      },
      async () => "unused",
    );
    await createTeamApi(bearer, fetchImpl).listTeams();
    expect(calls[1]?.init?.credentials).toBe("omit");
    expect(header(calls[1]?.init, "authorization")).toBe("Bearer secret");

    const proofs: string[] = [];
    const dpop = teamHttpSessionFromConnection(
      {
        httpBaseUrl: "https://relay.example",
        httpAuthorization: {
          _tag: "Dpop",
          accessToken: "access",
          expiresAtEpochMs: 1,
        },
      },
      async (input) => {
        proofs.push(`${input.method} ${input.url}`);
        return "proof";
      },
    );
    await createTeamApi(dpop, fetchImpl).listTeams();
    expect(proofs).toEqual(["GET https://relay.example/api/teams"]);
    expect(header(calls[2]?.init, "authorization")).toBe("DPoP access");
    expect(header(calls[2]?.init, "dpop")).toBe("proof");
  });

  it("surfaces the server's error message", async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ code: "team_not_found", message: "Team not found." }), {
        status: 404,
      });
    const session = teamHttpSessionFromConnection(
      { httpBaseUrl: "http://127.0.0.1:13773", httpAuthorization: null },
      async () => "unused",
    );
    await expect(createTeamApi(session, fetchImpl).getRun("missing")).rejects.toMatchObject({
      status: 404,
      code: "team_not_found",
      message: "Team not found.",
    });
  });
});

describe("subscribeTeamRunEvents", () => {
  it("ignores heartbeats, delivers snapshots, and stops after a terminal run", async () => {
    const encoder = new TextEncoder();
    const fetchImpl: typeof fetch = async () =>
      new Response(
        new ReadableStream({
          start(stream) {
            stream.enqueue(
              encoder.encode(`: ping\n\ndata: ${JSON.stringify(snapshot("completed"))}\n\n`),
            );
            stream.close();
          },
        }),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      );
    const session = teamHttpSessionFromConnection(
      { httpBaseUrl: "http://127.0.0.1:13773", httpAuthorization: null },
      async () => "unused",
    );
    const seen: string[] = [];
    const stop = subscribeTeamRunEvents(
      session,
      "run-1",
      { onSnapshot: (next) => seen.push(next.status) },
      { fetch: fetchImpl, retryDelayMs: () => 0 },
    );
    await vi.waitFor(() => expect(seen).toEqual(["completed"]));
    stop();
  });

  it("does not retry a missing run", async () => {
    let calls = 0;
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      return new Response(JSON.stringify({ code: "run_not_found", message: "Missing." }), {
        status: 404,
      });
    };
    const session = teamHttpSessionFromConnection(
      { httpBaseUrl: "http://127.0.0.1:13773", httpAuthorization: null },
      async () => "unused",
    );
    const errors: boolean[] = [];
    const stop = subscribeTeamRunEvents(
      session,
      "missing",
      {
        onSnapshot: () => undefined,
        onError: (_error, info) => errors.push(info.willRetry),
      },
      { fetch: fetchImpl, retryDelayMs: () => 0 },
    );
    await vi.waitFor(() => expect(errors).toEqual([false]));
    expect(calls).toBe(1);
    stop();
  });

  it("reconnects until the run reaches a terminal status", async () => {
    let calls = 0;
    const encoder = new TextEncoder();
    const fetchImpl: typeof fetch = async () => {
      calls += 1;
      const status = calls === 1 ? "running" : "completed";
      return new Response(
        new ReadableStream({
          start(stream) {
            stream.enqueue(encoder.encode(`data: ${JSON.stringify(snapshot(status))}\n\n`));
            stream.close();
          },
        }),
        { status: 200, headers: { "content-type": "text/event-stream" } },
      );
    };
    const session = teamHttpSessionFromConnection(
      { httpBaseUrl: "http://127.0.0.1:13773", httpAuthorization: null },
      async () => "unused",
    );
    const seen: string[] = [];
    let stop = () => {};
    stop = subscribeTeamRunEvents(
      session,
      "run-1",
      {
        onSnapshot: (next) => {
          seen.push(next.status);
          if (seen.length === 2) stop();
        },
      },
      { fetch: fetchImpl, retryDelayMs: () => 0 },
    );
    await vi.waitFor(() => expect(seen).toEqual(["running", "completed"]));
  });
});
