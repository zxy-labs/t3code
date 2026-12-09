import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";

import * as ServerConfig from "../config.ts";
import * as TeamStore from "./TeamStore.ts";

it.effect(
  "persists concurrent writes, built-in overrides, and custom-team deletion across reloads",
  () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const home = yield* fs.makeTempDirectoryScoped({ prefix: "t3-team-state-" });
      const layer = TeamStore.layer.pipe(Layer.provide(ServerConfig.layerTest(home, home)));

      const { custom, builtIn } = yield* Effect.gen(function* () {
        const store = yield* TeamStore.TeamStore;
        const defaults = yield* store.listTeams();
        expect(defaults.map((team) => team.slug)).toEqual([
          "fullstack-squad",
          "refactor-review-squad",
          "rapid-ui-sprint",
        ]);
        const base = defaults[0]!;
        const [custom, builtIn] = yield* Effect.all(
          [
            store.createTeam({ ...base, slug: "cloned-squad", name: "Cloned Squad" }),
            store.updateTeam(base.id, { name: "Local Fullstack", executionMode: "auto" }),
          ],
          { concurrency: "unbounded" },
        );
        const duplicate = yield* store
          .createTeam({ ...base, slug: custom.slug })
          .pipe(Effect.result);
        const badId = yield* store
          .updateTeam(custom.id, { members: [base.members[0]!, base.members[0]!] })
          .pipe(Effect.result);
        expect(Result.isFailure(duplicate) && duplicate.failure).toMatchObject({
          reason: "duplicate_slug",
        });
        expect(Result.isFailure(badId) && badId.failure).toMatchObject({
          reason: "duplicate_member_id",
        });
        expect(custom.builtIn).toBe(false);
        expect(builtIn.builtIn).toBe(true);
        return { custom, builtIn };
      }).pipe(Effect.provide(layer));

      yield* Effect.gen(function* () {
        const store = yield* TeamStore.TeamStore;
        expect(yield* store.getTeam(custom.slug)).toEqual(custom);
        expect(yield* store.getTeam(builtIn.id)).toEqual(builtIn);
        const cannotDelete = yield* store.deleteTeam(builtIn.id).pipe(Effect.result);
        expect(Result.isFailure(cannotDelete) && cannotDelete.failure).toMatchObject({
          reason: "built_in",
        });
        yield* store.deleteTeam(custom.id);
      }).pipe(Effect.provide(Layer.fresh(layer)));

      yield* Effect.gen(function* () {
        const store = yield* TeamStore.TeamStore;
        expect(yield* store.getTeam(custom.id)).toBeUndefined();
        expect(yield* store.getTeam(builtIn.id)).toEqual(builtIn);
      }).pipe(Effect.provide(Layer.fresh(layer)));
    }).pipe(Effect.provide(NodeServices.layer)),
);
