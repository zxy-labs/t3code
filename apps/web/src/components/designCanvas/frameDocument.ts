import { init, parse } from "es-module-lexer";
import type { EnvironmentId } from "@t3tools/contracts";
import { readDocument, readResource } from "./transport";

// An opaque iframe cannot carry environment credentials. Materialize its same-origin resources
// before mounting; import maps keep cyclic ES modules pointing at the same module instance.
export async function loadFrameDocument(
  environmentId: EnvironmentId,
  target: string,
  signal: AbortSignal,
) {
  const raw = await readDocument({ environmentId, target }, signal);
  const doc = new DOMParser().parseFromString(raw, "text/html");
  const origin = new URL(target).origin;
  const imports: Record<string, string> = {};
  const pending = new Set<string>();
  const resources = new Map<string, Promise<{ data: string; mime: string }>>();
  let total = 0;
  function resource(url: string) {
    let job = resources.get(url);
    if (!job) {
      if (resources.size >= 350) throw new Error("This page exceeds the canvas resource limit.");
      job = readResource({ environmentId, target: url }, signal).then((r) => {
        total += r.data.length;
        if (total > 64 * 1024 * 1024) throw new Error("This page exceeds the canvas size limit.");
        return r;
      });
      resources.set(url, job);
    }
    return job;
  }
  const local = (raw: string, base: string) => {
    if (!raw || raw.startsWith("#") || !URL.canParse(raw, base)) return null;
    const url = new URL(raw, base);
    return url.origin === origin ? url.href : null;
  };
  const dataUrl = (mime: string, data: string) => `data:${mime};base64,${data}`;
  const text = (data: string) =>
    new TextDecoder().decode(Uint8Array.from(atob(data), (ch) => ch.charCodeAt(0)));
  async function rewriteModule(code: string, base: string) {
    await init;
    const [refs] = parse(code);
    for (const ref of [...refs].reverse()) {
      if (ref.d === -2 && code.slice(ref.e, ref.e + 4) === ".url") {
        code = code.slice(0, ref.s) + JSON.stringify(base) + code.slice(ref.e + 4);
        continue;
      }
      if (!ref.n || !/^(?:\.{0,2}\/|https?:)/.test(ref.n)) continue;
      const url = local(ref.n, base);
      if (!url) continue;
      if (!Object.hasOwn(imports, url)) pending.add(url);
      code = code.slice(0, ref.s) + (ref.d === -1 ? url : JSON.stringify(url)) + code.slice(ref.e);
    }
    return code;
  }
  async function rewriteCss(css: string, base: string) {
    for (const match of [...css.matchAll(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi)].reverse()) {
      const url = local(match[2]!, base);
      if (!url) continue;
      const r = await resource(url);
      css =
        css.slice(0, match.index) +
        `url("${dataUrl(r.mime, r.data)}")` +
        css.slice(match.index + match[0].length);
    }
    return css;
  }
  const asScript = (source: string) =>
    `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`;
  for (const script of doc.querySelectorAll("script")) {
    const src = script.getAttribute("src");
    const url = src && local(src, target);
    if (script.type === "module") {
      if (url) {
        pending.add(url);
        script.removeAttribute("src");
        script.textContent = `import ${JSON.stringify(url).replaceAll("<", "\\u003c")}`;
      } else if (!src) {
        const code = await rewriteModule(script.textContent, target);
        script.src = asScript(code);
        script.textContent = "";
      }
    } else if (url) {
      const r = await resource(url);
      script.removeAttribute("src");
      script.textContent = text(r.data).replaceAll("</script", "<\\/script");
    }
  }
  while (pending.size) {
    const batch = [...pending].slice(0, 8);
    for (const url of batch) {
      pending.delete(url);
      imports[url] = "";
    }
    await Promise.all(
      batch.map(async (url) => {
        const r = await resource(url);
        imports[url] = asScript(await rewriteModule(text(r.data), url));
      }),
    );
  }
  const map = doc.createElement("script");
  map.type = "importmap";
  map.textContent = JSON.stringify({ imports }).replaceAll("<", "\\u003c");
  doc.head.prepend(map);
  for (const link of doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
    const url = local(link.getAttribute("href") ?? "", target);
    if (url) {
      const r = await resource(url);
      const style = doc.createElement("style");
      style.textContent = (await rewriteCss(text(r.data), url)).replaceAll("</style", "<\\/style");
      link.replaceWith(style);
    }
  }
  for (const el of doc.querySelectorAll("img[src], source[src], video[poster]")) {
    const attr = el.hasAttribute("poster") ? "poster" : "src";
    const url = local(el.getAttribute(attr) ?? "", target);
    if (url) {
      const r = await resource(url);
      el.setAttribute(attr, dataUrl(r.mime, r.data));
    }
  }
  return `<!doctype html>${doc.documentElement.outerHTML}`;
}
