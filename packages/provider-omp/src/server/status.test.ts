import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Sink from "effect/Sink";
import * as Stream from "effect/Stream";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { OmpSettings } from "../settings.ts";
import { checkOmpProviderStatus } from "./status.ts";

const decode = Schema.decodeUnknownSync(OmpSettings);
const encode = Schema.encodeSync(Schema.fromJsonString(Schema.Unknown));

it.layer(NodeServices.layer)("OMP passive health check", (it) => {
  it.effect(
    "uses only version and extension-free inventory commands, even with live hooks configured",
    () =>
      Effect.gen(function* () {
        const calls: Array<ReadonlyArray<string>> = [];
        const code = ChildProcessSpawner.ExitCode(0);
        const spawner = ChildProcessSpawner.make((command) => {
          if (!ChildProcess.isStandardCommand(command))
            return Effect.die("Unexpected OMP pipeline");
          calls.push(command.args.map(String));
          const stdout = command.args.includes("--version")
            ? "omp/19.4.9"
            : encode({
                models: [
                  {
                    provider: "test",
                    id: "model",
                    selector: "test/model",
                    name: "Test Model",
                    thinking: ["low", "medium", "high"],
                  },
                ],
              });
          return Effect.succeed(
            ChildProcessSpawner.makeHandle({
              pid: ChildProcessSpawner.ProcessId(900_000_001),
              exitCode: Effect.succeed(code),
              exitStatus: Effect.succeed({ _tag: "Exited", code }),
              isRunning: Effect.succeed(false),
              kill: () => Effect.void,
              unref: Effect.succeed(Effect.void),
              stdin: Sink.drain,
              stdout: Stream.succeed(new TextEncoder().encode(stdout)),
              stderr: Stream.empty,
              all: Stream.empty,
              getInputFd: () => Sink.drain,
              getOutputFd: () => Stream.empty,
            }),
          );
        });
        const settings = decode({
          enabled: true,
          binaryPath: "omp",
          launchArgs:
            "--profile=work --hook=live.ts --extension=plugin.ts --api-key=placeholder --prewalk",
        });
        const snapshot = yield* checkOmpProviderStatus(settings, {}, ".").pipe(
          Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
        );
        assert.deepEqual(calls, [
          ["--version"],
          ["--profile=work", "models", "ls", "--kind=chat", "--json", "--no-extensions"],
        ]);
        assert.strictEqual(snapshot.version, "19.4.9");
        assert.strictEqual(snapshot.status, "ready");
        assert.strictEqual(snapshot.auth.status, "authenticated");
        assert.deepEqual(
          snapshot.models.map((model) => model.slug),
          ["default", "test/model"],
        );
        assert.strictEqual(snapshot.supportsTextGeneration, false);
        const thinking = snapshot.models[1]?.capabilities?.optionDescriptors?.[0];
        assert.deepEqual(
          thinking?.type === "select" ? thinking.options.map((choice) => choice.id) : [],
          ["off", "low", "medium", "high", "auto"],
        );
      }),
  );
});
