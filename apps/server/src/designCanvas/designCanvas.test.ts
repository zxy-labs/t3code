import { describe, expect, it } from "@effect/vitest";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { loopbackUrl, resolveCanvasSource } from "./DesignCanvas.ts";
import { injectProbe } from "@t3tools/shared/designCanvasProbe";
import { editJsx } from "./sourceEdit.ts";

const edit = {
  line: 2,
  tag: "button",
  styles: { gap: "8px", color: "red" },
  originalClass: "old",
  className: "rounded",
};
describe("loopback preview", () => {
  it.each(["http://localhost:5173/", "http://127.0.0.1:3000/a", "https://[::1]:4443/"])(
    "accepts %s",
    (url) => expect(loopbackUrl(url)?.href).toBe(url),
  );
  it.each([
    "https://example.org/",
    "file:///tmp/page",
    "http://localhost.example/",
    "http://localhost@host.test/",
    "http://127.1/",
    "http://2130706433/",
    "http://[::ffff:127.0.0.1]/",
    "http://localhost:3773/",
  ])("refuses %s", (url) => expect(loopbackUrl(url, 3773)).toBeNull());
  it("injects before app scripts while preserving the doctype and page base", () => {
    const html = injectProbe(
      '<!doctype html><html><head><script src="app.js"></script></head></html>',
      new URL("http://localhost:5173/a/?x=1&y=2"),
    );
    expect(html).toMatch(
      /^<!doctype html><html><head><base href="http:\/\/localhost:5173\/a\/\?x=1&amp;y=2">/,
    );
    expect(html.indexOf("SELECT_ELEMENT")).toBeLessThan(html.indexOf('src="app.js"'));
  });
});
describe("source edits", () => {
  it("updates literal class and style attributes without changing adjacent JSX or expressions", () => {
    const source =
      'export const App = () => (\n  <button className="old" style={{ padding: size, color: "blue" }}>Submit</button>\n);';
    expect(editJsx(source, edit)).toMatchObject({
      applied: true,
      contents: source
        .replace('className="old"', 'className={"rounded"}')
        .replace(' padding: size, color: "blue"', ' gap: "8px", padding: size, color: "red"'),
    });
  });
  it("adds both attributes and keeps quotes and braces as literal text", () => {
    const source = "const a =\n<button />";
    const result = editJsx(source, { ...edit, originalClass: "", className: 'x"{y}' });
    expect(result).toMatchObject({
      applied: true,
      contents: 'const a =\n<button className={"x\\"{y}"} style={{ color: "red", gap: "8px" }} />',
    });
  });
  it.each([
    "<><button/><button/></>",
    "<button {...props}/>",
    "<button className={name}/>",
    '<button className="changed"/>',
    '<button className="old" style={{...base}}/>',
    '<button className="old" style={{color: primary}}/>',
  ])("preserves ambiguous or dynamic JSX %s", (jsx) =>
    expect(editJsx(`const a=\n${jsx}`, edit).applied).toBe(false),
  );
  it.effect("resolves only editable source within the real workspace", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const dir = yield* fs.makeTempDirectoryScoped();
      const cwd = path.join(dir, "workspace");
      yield* fs.makeDirectory(cwd);
      yield* fs.writeFileString(path.join(cwd, "App.tsx"), "const a=<button/>");
      yield* fs.writeFileString(path.join(dir, "Elsewhere.tsx"), "");
      expect((yield* resolveCanvasSource(cwd, "App.tsx"))?.relativePath).toBe("App.tsx");
      expect(yield* resolveCanvasSource(cwd, "../Elsewhere.tsx")).toBeNull();
      expect(yield* resolveCanvasSource(cwd, path.join(dir, "Elsewhere.tsx"))).toBeNull();
      expect(yield* resolveCanvasSource(cwd, "local.json")).toBeNull();
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
