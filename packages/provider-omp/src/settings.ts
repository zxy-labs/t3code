import {
  CustomModelSetting,
  makeBinaryPathSetting,
  makeProviderSettingsSchema,
  TrimmedNonEmptyString,
} from "@t3tools/contracts";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

export const OmpSettings = makeProviderSettingsSchema(
  {
    enabled: Schema.Boolean.pipe(
      Schema.withDecodingDefault(Effect.succeed(false)),
      Schema.annotateKey({ providerSettingsForm: { hidden: true } }),
    ),
    binaryPath: makeBinaryPathSetting("omp").pipe(
      Schema.annotateKey({
        title: "Binary path",
        providerSettingsForm: { placeholder: "omp", clearWhenEmpty: "omit" },
      }),
    ),
    launchArgs: Schema.String.pipe(
      Schema.withDecodingDefault(Effect.succeed("")),
      Schema.annotateKey({
        title: "Launch arguments",
        description: "Additional CLI arguments passed on session start.",
        providerSettingsForm: { clearWhenEmpty: "omit" },
      }),
    ),
    preset: Schema.optional(TrimmedNonEmptyString).pipe(
      Schema.annotateKey({
        title: "Model preset",
        providerSettingsForm: { clearWhenEmpty: "omit" },
      }),
    ),
    smolModel: Schema.optional(TrimmedNonEmptyString).pipe(
      Schema.annotateKey({ title: "Smol model", providerSettingsForm: { clearWhenEmpty: "omit" } }),
    ),
    slowModel: Schema.optional(TrimmedNonEmptyString).pipe(
      Schema.annotateKey({ title: "Slow model", providerSettingsForm: { clearWhenEmpty: "omit" } }),
    ),
    planModel: Schema.optional(TrimmedNonEmptyString).pipe(
      Schema.annotateKey({ title: "Plan model", providerSettingsForm: { clearWhenEmpty: "omit" } }),
    ),
    prewalk: Schema.Boolean.pipe(
      Schema.withDecodingDefault(Effect.succeed(false)),
      Schema.annotateKey({
        title: "Prewalk",
        description: "Switch to the fast model at the first edit after planning.",
      }),
    ),
    planYolo: Schema.Boolean.pipe(
      Schema.withDecodingDefault(Effect.succeed(false)),
      Schema.annotateKey({
        title: "Plan YOLO",
        description:
          "Start in native plan mode and automatically accept the plan before implementation.",
      }),
    ),
    customModels: Schema.Array(CustomModelSetting).pipe(
      Schema.withDecodingDefault(Effect.succeed([])),
      Schema.annotateKey({ providerSettingsForm: { hidden: true } }),
    ),
  },
  {
    order: [
      "binaryPath",
      "launchArgs",
      "preset",
      "smolModel",
      "slowModel",
      "planModel",
      "prewalk",
      "planYolo",
    ],
  },
);
export type OmpSettings = typeof OmpSettings.Type;
