import { canvasStyleKeys } from "@t3tools/contracts";
import * as Schema from "effect/Schema";

export type Camera = { x: number; y: number; scale: number };
export type Size = { width: number; height: number };
export const framePresets = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
};
export const frameGap = 40;
export const frameHeader = 32;
export function fitCamera(area: Size, frames: readonly Size[]): Camera {
  const width =
    frames.reduce((sum, f) => sum + f.width, 0) + Math.max(0, frames.length - 1) * frameGap;
  const height = Math.max(1, ...frames.map((f) => f.height));
  const scale = Math.max(
    0.025,
    Math.min(1, (area.width - 32) / Math.max(width, 1), (area.height - 32 - frameHeader) / height),
  );
  return {
    x: (area.width - width * scale) / 2,
    y: (area.height - height * scale - frameHeader) / 2,
    scale,
  };
}
export function zoomAt(camera: Camera, x: number, y: number, requested: number): Camera {
  const scale = Math.max(0.025, Math.min(4, requested));
  const ratio = scale / camera.scale;
  return { scale, x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio };
}
const bounded = Schema.String.check(Schema.isMaxLength(8192));
const elementSchema = Schema.Struct({
  tag: bounded,
  selector: bounded,
  className: bounded,
  component: bounded,
  filePath: bounded,
  line: Schema.Int,
  hint: bounded,
  styles: Schema.Struct(
    Object.fromEntries(canvasStyleKeys.map((key) => [key, bounded])) as Record<
      (typeof canvasStyleKeys)[number],
      typeof bounded
    >,
  ),
  rect: Schema.Struct({
    x: Schema.Finite,
    y: Schema.Finite,
    width: Schema.Finite,
    height: Schema.Finite,
  }),
});
export type CanvasElement = typeof elementSchema.Type;
export const isCanvasElement = Schema.is(elementSchema);
export type Edits = {
  styles: Partial<Record<(typeof canvasStyleKeys)[number], string>>;
  className?: string;
};
export function handoff(
  target: string,
  frame: Size,
  element: CanvasElement,
  edits: Edits,
  note: string,
) {
  const changes = Object.entries(edits.styles).map(([key, to]) => ({
    property: key,
    from: element.styles[key as keyof CanvasElement["styles"]],
    to,
  }));
  const context = {
    page: target,
    viewport: frame,
    tag: element.tag,
    selector: element.selector,
    component: element.component || undefined,
    source: element.filePath
      ? { file: element.filePath, line: element.line }
      : element.hint || undefined,
    classes: {
      original: element.className,
      ...(edits.className === undefined ? {} : { requested: edits.className }),
    },
    computedStyles: element.styles,
    requestedStyles: changes,
    ...(note.trim() ? { note: note.trim() } : {}),
  };
  // oxlint-disable-next-line t3code/no-untranslated-copy -- This text is a prompt for the coding agent.
  return `Review this Design Canvas selection in the workspace.\n${JSON.stringify(context, null, 2)}`;
}
export function normalizeTarget(value: string) {
  const raw = value.trim();
  const address = /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
  if (
    !/^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:[/?#]|$)/i.test(address) ||
    /[\\\s]/.test(address) ||
    !URL.canParse(address)
  )
    return null;
  return new URL(address).href;
}
