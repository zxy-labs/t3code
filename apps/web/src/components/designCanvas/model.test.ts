import { describe, expect, it } from "vite-plus/test";
import { canvasStyleKeys } from "@t3tools/contracts";
import {
  fitCamera,
  frameGap,
  frameHeader,
  framePresets,
  zoomAt,
  handoff,
  isCanvasElement,
  normalizeTarget,
} from "./model";

describe("canvas geometry", () => {
  it("fits all side-by-side frames and their screen-space title bars", () => {
    const area = { width: 700, height: 210 };
    const frames = Object.values(framePresets);
    const cam = fitCamera(area, frames);
    const width = frames.reduce((sum, f) => sum + f.width, 0) + 2 * frameGap;
    expect(cam.x).toBeGreaterThanOrEqual(15.99);
    expect(cam.y).toBeGreaterThanOrEqual(15.99);
    expect(cam.x + width * cam.scale).toBeLessThanOrEqual(area.width - 15.99);
    expect(cam.y + frameHeader + 1024 * cam.scale).toBeLessThanOrEqual(area.height - 15.99);
  });
  it("keeps the pointer anchored at both zoom limits", () => {
    const c = { x: -30, y: 80, scale: 0.5 };
    for (const requested of [0, 1, 100]) {
      const next = zoomAt(c, 160, 30, requested);
      expect((160 - next.x) / next.scale).toBeCloseTo((160 - c.x) / c.scale);
      expect((30 - next.y) / next.scale).toBeCloseTo((30 - c.y) / c.scale);
    }
  });
  it("accepts typed loopback addresses", () => {
    expect(normalizeTarget("[::1]:9000/app")).toBe("http://[::1]:9000/app");
    expect(normalizeTarget("localhost.example:9000")).toBeNull();
  });
});
it("sends original and requested values with the selected viewport and source", () => {
  const selection = {
    tag: "button",
    component: "SaveButton",
    selector: "#save",
    className: "p-1",
    hint: "",
    filePath: "src/App.tsx",
    line: 11,
    rect: { x: 0, y: 0, width: 32, height: 24 },
    styles: Object.fromEntries(canvasStyleKeys.map((k) => [k, k === "padding" ? "4px" : ""])),
  };
  if (!isCanvasElement(selection)) throw new Error("fixture must match the inspector protocol");
  const prompt = handoff(
    "http://localhost:3000",
    framePresets.mobile,
    selection,
    { styles: { padding: "12px" }, className: "p-3" },
    "More space",
  );
  expect(JSON.parse(prompt.slice(prompt.indexOf("\n") + 1))).toMatchObject({
    viewport: { width: 390, height: 844 },
    selector: "#save",
    component: "SaveButton",
    classes: { original: "p-1", requested: "p-3" },
    requestedStyles: [{ property: "padding", from: "4px", to: "12px" }],
    source: { file: "src/App.tsx", line: 11 },
    note: "More space",
  });
  expect(isCanvasElement({ ...selection, selector: 42 })).toBe(false);
});
