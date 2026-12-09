import { resolveSpawnCommand } from "@t3tools/shared/shell";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Queue from "effect/Queue";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

export class OmpRpcError extends Schema.TaggedError<
  OmpRpcError,
  { readonly brand: unique symbol }
>()("OmpRpcError", {
  operation: Schema.String,
  cause: Schema.optional(Schema.Defect()),
}) {
  override get message() {
    return "OMP RPC failed during " + this.operation + ".";
  }
}

export type OmpRecord = Record<string, unknown>;
const JsonRecord = Schema.fromJsonString(Schema.Unknown);
const decodeJson = Schema.decodeUnknownOption(JsonRecord);
const encodeJson = Schema.encodeEffect(JsonRecord);

export function parseOmpRecord(line: string): OmpRecord | undefined {
  const decoded = decodeJson(line);
  return decoded._tag === "Some" &&
    Predicate.isObject(decoded.value) &&
    !Array.isArray(decoded.value) &&
    typeof decoded.value["type"] === "string"
    ? decoded.value
    : undefined;
}

export function field(value: unknown, key: string): unknown {
  return Predicate.isObject(value) ? value[key] : undefined;
}

export function stringField(value: unknown, key: string): string | undefined {
  const result = field(value, key);
  return typeof result === "string" ? result : undefined;
}

const encoder = new TextEncoder();
// The v1 frame limit advertised by OMP 19.4.9 is 1 MiB.
const MAX_RECORD_CHARS = 1024 * 1024;
const MAX_INPUT_BYTES = 64 * 1024 * 1024;

export const openOmpRpc = Effect.fn("OmpRpc.open")(function* (input: {
  readonly command: string;
  readonly args: string[];
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
}) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const command = yield* resolveSpawnCommand(input.command, input.args, { env: input.env }).pipe(
    Effect.mapError((cause) => new OmpRpcError({ operation: "resolve executable", cause })),
  );
  const child = yield* spawner
    .spawn(
      ChildProcess.make(command.command, command.args, {
        cwd: input.cwd,
        env: input.env,
        extendEnv: false,
        shell: command.shell,
        forceKillAfter: "1 second",
      }),
    )
    .pipe(Effect.mapError((cause) => new OmpRpcError({ operation: "spawn", cause })));

  const outgoing = yield* Queue.unbounded<Uint8Array, OmpRpcError>();
  const events = yield* Queue.unbounded<OmpRecord, OmpRpcError>();
  const pending = new Map<string, Deferred.Deferred<unknown, OmpRpcError>>();
  const down = yield* Deferred.make<never, OmpRpcError>();
  let nextId = 0;
  let buffer = "";

  const close = Effect.fn("OmpRpc.close")(function* (error: OmpRpcError) {
    if (!(yield* Deferred.fail(down, error))) return;
    yield* Queue.fail(outgoing, error);
    yield* Queue.fail(events, error);
  });

  // The stream owns the span for protocol routing and writes.
  const route = Effect.fnUntraced(function* (line: string) {
    const record = parseOmpRecord(line);
    if (record === undefined) return;
    const id = stringField(record, "id");
    const reply = record["type"] === "response" && id !== undefined ? pending.get(id) : undefined;
    if (reply === undefined) {
      yield* Queue.offer(events, record);
    } else if (record["success"] === true) {
      yield* Deferred.succeed(reply, record["data"]);
    } else {
      yield* Deferred.fail(
        reply,
        new OmpRpcError({
          operation: "request",
          cause: record["error"],
        }),
      );
    }
  });

  yield* child.stdout.pipe(
    Stream.decodeText(),
    Stream.runForEach((chunk) =>
      Effect.gen(function* () {
        const lines = chunk.split("\n");
        buffer += lines[0]!;
        if (buffer.length > MAX_RECORD_CHARS)
          return yield* new OmpRpcError({ operation: "frame size" });
        if (lines.length === 1) return;
        yield* route(buffer);
        for (const line of lines.slice(1, -1)) {
          if (line.length > MAX_RECORD_CHARS)
            return yield* new OmpRpcError({ operation: "frame size" });
          yield* route(line);
        }
        buffer = lines.at(-1)!;
        if (buffer.length > MAX_RECORD_CHARS)
          return yield* new OmpRpcError({ operation: "frame size" });
      }),
    ),
    Effect.matchEffect({
      onFailure: (cause) => close(new OmpRpcError({ operation: "read", cause })),
      onSuccess: () => close(new OmpRpcError({ operation: "stdout closed" })),
    }),
    Effect.forkScoped,
  );

  yield* child.stderr.pipe(Stream.runDrain, Effect.ignore, Effect.forkScoped);
  yield* Stream.fromQueue(outgoing).pipe(
    Stream.run(child.stdin),
    Effect.catch((cause) => close(new OmpRpcError({ operation: "write", cause }))),
    Effect.forkScoped,
  );
  const send = Effect.fn("OmpRpc.send")(function* (record: OmpRecord) {
    const json = yield* encodeJson(record).pipe(
      Effect.mapError((cause) => new OmpRpcError({ operation: "encode", cause })),
    );
    const bytes = encoder.encode(json + "\n");
    if (bytes.length > MAX_INPUT_BYTES) return yield* new OmpRpcError({ operation: "frame size" });
    if (!(yield* Queue.offer(outgoing, bytes))) return yield* Deferred.await(down);
  });
  const request = Effect.fn("OmpRpc.request")(function* (record: OmpRecord) {
    const id = "t3-command-" + nextId++;
    const reply = yield* Deferred.make<unknown, OmpRpcError>();
    pending.set(id, reply);
    return yield* send({ ...record, id }).pipe(
      Effect.andThen(Effect.raceFirst(Deferred.await(reply), Deferred.await(down))),
      Effect.timeoutOrElse({
        duration: "30 seconds",
        orElse: () => Effect.fail(new OmpRpcError({ operation: "request timeout" })),
      }),
      Effect.ensuring(Effect.sync(() => pending.delete(id))),
    );
  });
  const stop = close(new OmpRpcError({ operation: "stop" })).pipe(
    Effect.andThen(child.kill({ forceKillAfter: "1 second" })),
    Effect.ignore,
  );
  return { events, send, request, stop };
});
