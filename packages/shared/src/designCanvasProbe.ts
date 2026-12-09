import { canvasStyleKeys } from "@t3tools/contracts";

// Sent as source because the guest deliberately has an opaque sandbox origin and no preload access.
const probe = String.raw`(() => {
  const channel = "t3-design-canvas";
  const keys = ${JSON.stringify(canvasStyleKeys)};
  const tell = (type, detail = {}) => parent.postMessage({ channel, type, ...detail }, "*");
  let design = true,
    selected,
    snapshot,
    hovered,
    overlay,
    space = false,
    drag;
  function path(el) {
    const parts = [];
    for (let n = el; n; n = n.parentElement) {
      if (n.id && document.querySelectorAll("#" + CSS.escape(n.id)).length === 1) {
        parts.unshift("#" + CSS.escape(n.id));
        break;
      }
      const tag = CSS.escape(n.localName);
      let index = 1;
      for (let sib = n.previousElementSibling; sib; sib = sib.previousElementSibling)
        if (sib.localName === n.localName) index++;
      parts.unshift(tag + ":nth-of-type(" + index + ")");
    }
    return parts.join(" > ");
  }
  function evidence(el) {
    const css = getComputedStyle(el),
      box = el.getBoundingClientRect();
    const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
    let fiber = key && el[key],
      debug = fiber?._debugSource,
      component = "";
    for (let i = 0; fiber && i < 32; i++, fiber = fiber.return) {
      if (typeof fiber.type === "function") {
        component = fiber.type.displayName || fiber.type.name || "";
        break;
      }
    }
    const hint = el.getAttribute("data-source") || el.getAttribute("data-oid") || "";
    const match = hint.match(/^(.+?\.[jt]sx?):(\d+)(?::\d+)?$/i);
    return {
      tag: el.localName,
      selector: path(el),
      className: el.getAttribute("class") || "",
      component,
      filePath: match?.[1] || debug?.fileName || "",
      line: match ? Number(match[2]) : debug?.lineNumber || 0,
      hint,
      styles: Object.fromEntries(keys.map((k) => [k, css[k]])),
      rect: { x: box.x, y: box.y, width: box.width, height: box.height },
    };
  }
  function outline(el) {
    if (!overlay) {
      overlay = document.createElement("div");
      overlay.style.cssText =
        "position:fixed!important;pointer-events:none!important;z-index:2147483647!important;border:2px solid Highlight!important;box-sizing:border-box!important;color:HighlightText!important;font:12px system-ui!important;";
      const label = overlay.appendChild(document.createElement("span"));
      label.style.cssText =
        "position:absolute;left:-2px;top:0;background:Highlight;color:HighlightText;padding:2px 4px;white-space:nowrap";
      document.documentElement.append(overlay);
    }
    overlay.hidden = !el || !design || !el.isConnected;
    if (overlay.hidden) return;
    const r = el.getBoundingClientRect();
    Object.assign(overlay.style, {
      left: r.x + "px",
      top: r.y + "px",
      width: r.width + "px",
      height: r.height + "px",
    });
    overlay.firstChild.textContent =
      el.localName + "  " + Math.round(r.width) + " × " + Math.round(r.height);
  }
  function reset() {
    if (!selected || !snapshot) return;
    for (const [key, val] of Object.entries(snapshot))
      val === null ? selected.removeAttribute(key) : selected.setAttribute(key, val);
  }
  addEventListener("message", (e) => {
    const d = e.data;
    if (e.source !== parent || d?.channel !== channel) return;
    if (d.type === "SET_MODE") {
      design = d.design === true;
      hovered = null;
      outline(selected);
    }
    if (d.type === "RESET_ELEMENT") reset();
    if (!selected) return;
    if (d.type === "APPLY_INLINE_STYLE" && keys.includes(d.key) && typeof d.value === "string")
      selected.style[d.key] = d.value;
    if (d.type === "APPLY_CLASS_NAME" && typeof d.value === "string")
      selected.setAttribute("class", d.value);
    outline(selected);
  });
  addEventListener(
    "pointerover",
    (e) => {
      if (
        !design ||
        drag ||
        !(e.target instanceof HTMLElement || e.target instanceof SVGElement) ||
        e.target === hovered
      )
        return;
      hovered = e.target;
      outline(hovered);
      tell("HOVER_ELEMENT", { element: evidence(hovered) });
    },
    true,
  );
  addEventListener(
    "click",
    (e) => {
      if (!design || !(e.target instanceof HTMLElement || e.target instanceof SVGElement)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      reset();
      selected = e.target;
      snapshot = Object.fromEntries(["style", "class"].map((k) => [k, selected.getAttribute(k)]));
      outline(selected);
      tell("SELECT_ELEMENT", { element: evidence(selected) });
    },
    true,
  );
  addEventListener("click", (e) => {
    if (design || e.defaultPrevented || e.button !== 0) return;
    const anchor = e.target.closest?.("a[href]");
    if (!anchor || anchor.hasAttribute("download")) return;
    const url = new URL(anchor.href, document.baseURI);
    if (
      url.origin !== new URL(document.baseURI).origin ||
      anchor.getAttribute("href").startsWith("#")
    )
      return;
    e.preventDefault();
    tell("NAVIGATE", { url: url.href });
  });
  addEventListener(
    "scroll",
    () => {
      if (design && overlay) outline(hovered || selected);
    },
    true,
  );
  addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Space" && !e.target.matches?.("input,textarea,[contenteditable=true]")) {
        space = true;
        e.preventDefault();
      }
    },
    true,
  );
  addEventListener(
    "keyup",
    (e) => {
      if (e.code === "Space") space = false;
    },
    true,
  );
  addEventListener("blur", () => {
    space = false;
    drag = null;
  });
  addEventListener(
    "pointerdown",
    (e) => {
      if (e.button === 1 || (space && e.button === 0)) {
        drag = e.pointerId;
        document.documentElement.setPointerCapture(drag);
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (design) {
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  addEventListener(
    "pointermove",
    (e) => {
      if (drag === e.pointerId) tell("PAN", { dx: e.movementX, dy: e.movementY });
    },
    true,
  );
  addEventListener(
    "pointerup",
    (e) => {
      if (design || drag != null) e.stopImmediatePropagation();
      drag = null;
    },
    true,
  );
  addEventListener(
    "wheel",
    (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        tell("ZOOM", { x: e.clientX, y: e.clientY, delta: e.deltaY });
      }
    },
    { passive: false },
  );
})();`;

export function injectProbe(html: string, target: URL) {
  const base = target.href
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;");
  const insert = `<base href="${base}"><meta name="referrer" content="no-referrer"><script>${probe}</script>`;
  const head = /<head(?:\s[^>]*)?>/i.exec(html);
  if (head) {
    const end = head.index + head[0].length;
    return html.slice(0, end) + insert + html.slice(end);
  }
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html)?.[0] ?? "";
  return doctype + insert + html.slice(doctype.length);
}
