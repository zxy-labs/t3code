import { EnvironmentRegistry } from "@t3tools/client-runtime/connection";
import { executeConnectedEnvironmentHttpRequest } from "@t3tools/client-runtime/state/environmentHttpAuth";
import {
  createRuntimeCommand,
  runAtomCommand,
  squashAtomCommandFailure,
} from "@t3tools/client-runtime/state/runtime";
import type { CanvasSourceEdit, EnvironmentId } from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import { connectionAtomRuntime } from "~/connection/runtime";
import { appAtomRegistry } from "~/rpc/atomRegistry";

type Input<A, E, R> = Parameters<
  typeof executeConnectedEnvironmentHttpRequest<"designCanvas", A, E, R>
>[0];
function request<A, E, R>(
  environmentId: EnvironmentId,
  input: Omit<Input<A, E, R>, "group" | "timeoutMs">,
) {
  return Effect.flatMap(EnvironmentRegistry.EnvironmentRegistry, (registry) =>
    registry.run(
      environmentId,
      executeConnectedEnvironmentHttpRequest({
        ...input,
        group: "designCanvas",
        timeoutMs: 15000,
        requestInit: { redirect: "error" },
      }),
    ),
  );
}
type Target = { environmentId: EnvironmentId; target: string };
const documentCommand = createRuntimeCommand(connectionAtomRuntime, {
  label: "design-canvas:document",
  execute: ({ environmentId, target }: Target) =>
    request(environmentId, {
      method: "GET",
      url: (u) => u.proxy({ query: { target } }),
      request: ({ client, headers }) => client.proxy({ query: { target }, headers }),
    }),
});
const resourceCommand = createRuntimeCommand(connectionAtomRuntime, {
  label: "design-canvas:resource",
  execute: ({ environmentId, target }: Target) =>
    request(environmentId, {
      method: "GET",
      url: (u) => u.resource({ query: { target } }),
      request: ({ client, headers }) => client.resource({ query: { target }, headers }),
    }),
});
const applyCommand = createRuntimeCommand(connectionAtomRuntime, {
  label: "design-canvas:apply",
  execute: ({
    environmentId,
    payload,
  }: {
    environmentId: EnvironmentId;
    payload: CanvasSourceEdit;
  }) =>
    request(environmentId, {
      method: "POST",
      url: (u) => u.applyStyle(),
      request: ({ client, headers }) => client.applyStyle({ payload, headers }),
    }),
});
export async function readDocument(target: Target, signal: AbortSignal) {
  const r = await runAtomCommand(appAtomRegistry, documentCommand, target, {
    signal,
    reportFailure: false,
  });
  if (r._tag === "Failure") throw squashAtomCommandFailure(r);
  return r.value;
}
export async function readResource(target: Target, signal: AbortSignal) {
  const r = await runAtomCommand(appAtomRegistry, resourceCommand, target, {
    signal,
    reportFailure: false,
  });
  if (r._tag === "Failure") throw squashAtomCommandFailure(r);
  return r.value;
}
export async function writeStyles(environmentId: EnvironmentId, payload: CanvasSourceEdit) {
  const r = await runAtomCommand(
    appAtomRegistry,
    applyCommand,
    { environmentId, payload },
    { reportFailure: false },
  );
  if (r._tag === "Failure") throw squashAtomCommandFailure(r);
  return r.value;
}
