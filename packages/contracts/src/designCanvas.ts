import * as Schema from "effect/Schema";
import { ThreadId } from "./baseSchemas.ts";

export const canvasStyleKeys = [
  "display",
  "flex",
  "flexDirection",
  "justifyContent",
  "alignItems",
  "gap",
  "margin",
  "padding",
  "fontSize",
  "fontWeight",
  "textAlign",
  "backgroundColor",
  "color",
  "borderRadius",
  "border",
] as const;
const value = Schema.String.check(Schema.isMaxLength(2048));
export const CanvasSourceEdit = Schema.Struct({
  threadId: ThreadId,
  filePath: Schema.NonEmptyString.check(Schema.isMaxLength(4096)),
  line: Schema.Int.check(Schema.isGreaterThan(0)),
  tag: Schema.NonEmptyString.check(Schema.isMaxLength(128)),
  originalClass: value,
  className: Schema.optionalKey(value),
  styles: Schema.Record(Schema.String, value),
});
export type CanvasSourceEdit = typeof CanvasSourceEdit.Type;
