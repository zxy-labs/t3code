import { isWithinRoot } from "../workspace/KnownWorkspaces.ts";
import { loadUndici } from "../outboundHttp.ts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as Context from "effect/Context";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as FileSystem from "effect/FileSystem";
import * as KeyedLock from "@t3tools/shared/KeyedLock";
import {
  allowsPreviewTunnel,
  EnvironmentHttpBadRequestError,
  EnvironmentHttpForbiddenError,
  type CanvasSourceEdit,
} from "@t3tools/contracts";
import { ServerSettingsService } from "../serverSettings.ts";
import { ProjectionStoreV2 } from "../orchestration-v2/ProjectionStore.ts";
import { ProjectStoreV2 } from "../orchestration-v2/ProjectStore.ts";
import { WorkspaceFileSystem } from "../workspace/WorkspaceFileSystem.ts";
import { injectProbe } from "@t3tools/shared/designCanvasProbe";

export function loopbackUrl(raw: string, servedPort?: number) {
  // Check the authority before WHATWG normalization accepts integer and octal IPv4 spellings.
  if (
    !/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:[/?#]|$)/i.test(raw) ||
    /[\\\s]/.test(raw) ||
    !URL.canParse(raw)
  )
    return null;
  const url = new URL(raw);
  if (Number(url.port || (url.protocol === "https:" ? 443 : 80)) === servedPort) return null;
  return url;
}
const bad = (message: string) => new EnvironmentHttpBadRequestError({ message });
const isBadRequest = Schema.is(EnvironmentHttpBadRequestError);
const maxBytes = 8 * 1024 * 1024;
let directLoopbackDispatcher: ReturnType<typeof makeDirectLoopbackDispatcher> | undefined;
function makeDirectLoopbackDispatcher() {
  const undici = loadUndici();
  return {
    fetch: undici.fetch,
    dispatcher: new undici.Agent({ allowH2: false }),
  };
}
async function load(target: URL, signal: AbortSignal) {
  const abort = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
  const { fetch: undiciFetch, dispatcher } = (directLoopbackDispatcher ??=
    makeDirectLoopbackDispatcher());
  const address = new URL(target);
  const hosts = address.hostname === "localhost" ? ["127.0.0.1", "[::1]"] : [address.hostname];
  for (const host of hosts) {
    address.hostname = host;
    const response = await undiciFetch(address.href, {
      dispatcher,
      headers: { host: target.host },
      redirect: "manual",
      signal: abort,
    }).catch(() => null);
    if (!response) continue;
    if (
      !response.ok ||
      !response.body ||
      Number(response.headers.get("content-length")) > maxBytes
    ) {
      await response.body?.cancel();
      throw bad(
        `The local server returned HTTP ${response.status} or exceeded the preview size limit.`,
      );
    }
    const chunks: Uint8Array[] = [];
    let length = 0;
    for await (const chunk of response.body) {
      length += chunk.length;
      if (length > maxBytes) throw bad("The preview resource exceeds 8 MiB.");
      chunks.push(chunk);
    }
    return {
      mime:
        response.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream",
      bytes: Buffer.concat(chunks),
    };
  }
  throw bad("Could not reach the loopback server.");
}
export const resolveCanvasSource = Effect.fn("DesignCanvas.resolveSource")(function* (
  cwd: string,
  filePath: string,
) {
  if (!/\.[jt]sx$/i.test(filePath) || /(^|[\\/])\.\.([\\/]|$)/.test(filePath)) return null;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const candidate = path.resolve(cwd, filePath);
  if (!isWithinRoot(path, candidate, cwd)) return null;
  const root = yield* fs.realPath(cwd);
  const filename = yield* fs.realPath(candidate);
  if (!isWithinRoot(path, filename, root) || !/\.[jt]sx$/i.test(filename)) return null;
  const stat = yield* fs.stat(filename);
  if (stat.type !== "File" || Option.getOrElse(stat.nlink, () => 1n) > 1n) return null;
  return { filename, relativePath: path.relative(root, filename) };
});
const make = Effect.gen(function* () {
  const settings = yield* ServerSettingsService;
  const threads = yield* ProjectionStoreV2;
  const projects = yield* ProjectStoreV2;
  const files = yield* WorkspaceFileSystem;
  const locks = yield* KeyedLock.make<string>();
  const read = Effect.fn("DesignCanvas.read")(function* (raw: string, port: number | undefined) {
    const target = loopbackUrl(raw, port);
    if (!target) return yield* bad("Choose a loopback URL on a different port from T3 Code.");
    if (
      !allowsPreviewTunnel({
        settings: yield* settings.getSettings.pipe(
          Effect.mapError(() => bad("Could not read preview settings.")),
        ),
        managedPolicy: settings.managedPolicy,
      })
    )
      return yield* new EnvironmentHttpForbiddenError({
        message: "The environment has disabled its preview tunnel.",
      });
    const data = yield* Effect.tryPromise({
      try: (signal) => load(target, signal),
      catch: (cause) => (isBadRequest(cause) ? cause : bad("Could not load the preview resource.")),
    });
    return { ...data, target };
  });
  const document = Effect.fn("DesignCanvas.document")(function* (
    raw: string,
    port: number | undefined,
  ) {
    const { target, mime, bytes } = yield* read(raw, port);
    if (mime !== "text/html" && mime !== "application/xhtml+xml")
      return yield* bad("The selected URL did not return HTML.");
    return injectProbe(bytes.toString("utf8"), target);
  });
  const resource = Effect.fn("DesignCanvas.resource")(function* (
    raw: string,
    port: number | undefined,
  ) {
    const { mime, bytes } = yield* read(raw, port);
    return { mime, data: bytes.toString("base64") };
  });
  const applyStyle = Effect.fn("DesignCanvas.applyStyle")(
    function* (input: CanvasSourceEdit) {
      const { filePath } = input;
      const decline = (summary: string) => ({ applied: false, filePath, summary });
      const thread = yield* threads.getThreadShell(input.threadId);
      if (!thread) return decline("The thread workspace is unavailable.");
      const project = yield* projects.get(thread.projectId);
      const cwd = thread.worktreePath ?? Option.getOrNull(project)?.workspaceRoot;
      if (!cwd) return decline("The thread workspace is unavailable.");
      const real = yield* resolveCanvasSource(cwd, filePath);
      if (!real)
        return decline(
          "Choose a JSX or TSX source inside the workspace, or send the selection to the agent.",
        );
      const location = { cwd, relativePath: real.relativePath };
      return yield* locks.withLock(
        real.filename,
        Effect.gen(function* () {
          const current = yield* files.readFile(location);
          if (current.truncated || current.readOnly)
            return decline("This source cannot be edited safely.");
          const { editJsx } = yield* Effect.promise(() => import("./sourceEdit.ts"));
          const result = editJsx(current.contents, input);
          if (!result.applied) return decline(result.summary);
          const latest = yield* files.readFile(location);
          if (latest.truncated || latest.readOnly || latest.contents !== current.contents)
            return decline(
              "The file changed while applying this edit. Reload the frame or send the selection to the agent.",
            );
          yield* files.writeFile({ ...location, contents: result.contents });
          return { applied: true, filePath: location.relativePath, summary: result.summary };
        }),
      );
    },
    (effect, input) =>
      effect.pipe(
        Effect.orElseSucceed(() => ({
          applied: false,
          filePath: input.filePath,
          summary: "Could not update the workspace file. Send the selection to the agent.",
        })),
      ),
  );
  return { document, resource, applyStyle };
});
export class DesignCanvas extends Context.Service<DesignCanvas, Effect.Success<typeof make>>()(
  "t3/designCanvas/DesignCanvas",
) {}
export const layer = Layer.effect(DesignCanvas, make);
