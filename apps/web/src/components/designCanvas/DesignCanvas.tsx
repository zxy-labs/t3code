import { useEffect, useRef, useState } from "react";
import { T, useGT } from "gt-react";
import {
  ArrowRight,
  Crosshair,
  Frame as FrameIcon,
  Globe2,
  Hand,
  Maximize,
  Minus,
  Plus,
  Monitor,
  Tablet,
  Smartphone,
  SquareDashed,
} from "lucide-react";
import type { ScopedThreadRef } from "@t3tools/contracts";
import type { ComposerThreadTarget } from "~/composerDraftStore";
import { useStableCallback } from "~/hooks/useStableCallback";
import { observeResize } from "~/lib/observeResize";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput } from "~/components/ui/input-group";
import { Toggle, ToggleGroup } from "~/components/ui/toggle-group";
import { useDiscoveredLocalServers } from "../preview/useDiscoveredLocalServers";
import { CanvasFrame, channel, post } from "./CanvasFrame";
import { Inspector } from "./Inspector";
import {
  fitCamera,
  frameGap,
  framePresets,
  isCanvasElement,
  normalizeTarget,
  zoomAt,
  type Camera,
  type CanvasElement,
  type Edits,
  type Size,
} from "./model";

type Frame = Size & { id: string; name: string; url?: string };
export default function DesignCanvas({
  threadRef,
  draftTarget,
  configuredUrls,
}: {
  threadRef: ScopedThreadRef;
  draftTarget: ComposerThreadTarget;
  configuredUrls: readonly string[];
}) {
  const gt = useGT();
  const servers = useDiscoveredLocalServers({
    environmentId: threadRef.environmentId,
    configuredUrls,
  });
  const [url, setUrl] = useState("");
  const [target, setTarget] = useState("");
  const [error, setError] = useState("");
  const [frames, setFrames] = useState<Frame[]>([
    { id: "desktop", name: "desktop", ...framePresets.desktop },
  ]);
  const [custom, setCustom] = useState(false);
  const [width, setWidth] = useState("1024"),
    [height, setHeight] = useState("768");
  const [design, setDesign] = useState(true);
  const [space, setSpace] = useState(false);
  const [area, setArea] = useState({ width: 640, height: 480 });
  const [manual, setManual] = useState<Camera | null>(null);
  const camera = manual ?? fitCamera(area, frames);
  const gridPitch = 16 * camera.scale * 2 ** -Math.floor(Math.log2(camera.scale));
  const viewport = useRef<HTMLDivElement>(null);
  const nextCustomId = useRef(0);
  const dom = useRef(new Map<string, HTMLIFrameElement>());
  const pointer = useRef<{ id: number; x: number; y: number } | null>(null);
  const [selection, setSelection] = useState<{
    id: string;
    key: number;
    element: CanvasElement;
  } | null>(null);
  const names: Record<string, string> = {
    desktop: gt`Desktop`,
    tablet: gt`Tablet`,
    mobile: gt`Mobile`,
    custom: gt`Custom`,
  };
  const selectedFrame = frames.find((f) => f.id === selection?.id);
  function clear() {
    if (selection) post(dom.current.get(selection.id)?.contentWindow, "RESET_ELEMENT");
    setSelection(null);
  }
  function connect(value: string) {
    const next = normalizeTarget(value);
    if (!next) {
      setError(gt`Enter a localhost, 127.0.0.1 or [::1] URL.`);
      return;
    }
    clear();
    setFrames(frames.map(({ url: _prior, ...frame }) => frame));
    setTarget(next);
    setUrl(next);
    setError("");
    setManual(null);
  }
  function remove(id: string) {
    if (selection?.id === id) clear();
    setFrames(frames.filter((f) => f.id !== id));
    setManual(null);
  }
  function toggle(id: keyof typeof framePresets) {
    if (frames.some((f) => f.id === id)) remove(id);
    else {
      setFrames([...frames, { id, name: id, ...framePresets[id] }]);
      setManual(null);
    }
  }
  function changeMode(mode: string | undefined) {
    if (!mode) return;
    const inspect = mode === "design";
    setDesign(inspect);
    for (const frame of dom.current.values())
      post(frame.contentWindow, "SET_MODE", { design: inspect });
  }
  function preview(edits: Edits) {
    if (!selection) return;
    const win = dom.current.get(selection.id)?.contentWindow;
    post(win, "RESET_ELEMENT");
    for (const [key, value] of Object.entries(edits.styles))
      post(win, "APPLY_INLINE_STYLE", { key, value });
    if (edits.className !== undefined) post(win, "APPLY_CLASS_NAME", { value: edits.className });
  }
  function wheelZoom(x: number, y: number, delta: number) {
    setManual((c) =>
      zoomAt(
        c ?? camera,
        x,
        y,
        (c ?? camera).scale * Math.exp(-Math.max(-400, Math.min(400, delta)) * 0.003),
      ),
    );
  }
  const dispatch = useStableCallback((event: MessageEvent) => {
    if (
      event.origin !== "null" ||
      event.data?.channel !== channel ||
      event.data.type === "HOVER_ELEMENT"
    )
      return;
    const entry = [...dom.current].find(([, el]) => el.contentWindow === event.source);
    if (!entry) return;
    const [id, el] = entry;
    const data = event.data;
    if (data.type === "NAVIGATE" && !design && typeof data.url === "string") {
      const next = normalizeTarget(data.url);
      if (next && new URL(next).origin === new URL(target).origin) {
        if (selection?.id === id) clear();
        setFrames(frames.map((f) => (f.id === id ? { ...f, url: next } : f)));
      }
    }
    if (data.type === "SELECT_ELEMENT" && design && isCanvasElement(data.element)) {
      if (selection && selection.id !== id) clear();
      setSelection({ id, key: (selection?.key ?? 0) + 1, element: data.element });
    }
    if (data.type === "PAN" && Number.isFinite(data.dx) && Number.isFinite(data.dy))
      setManual((c) => ({
        ...(c ?? camera),
        x: (c ?? camera).x + data.dx,
        y: (c ?? camera).y + data.dy,
      }));
    if (data.type === "ZOOM" && [data.x, data.y, data.delta].every(Number.isFinite)) {
      const canvas = viewport.current?.getBoundingClientRect();
      if (!canvas) return;
      const rect = el.getBoundingClientRect();
      wheelZoom(
        rect.x - canvas.x + data.x * camera.scale,
        rect.y - canvas.y + data.y * camera.scale,
        data.delta,
      );
    }
  });
  const wheel = useStableCallback((e: WheelEvent) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const r = viewport.current!.getBoundingClientRect();
    wheelZoom(e.clientX - r.x, e.clientY - r.y, e.deltaY);
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Observe viewport bounds and receive camera and selection events from mounted frames.
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setArea({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const stop = observeResize([el], measure);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("message", dispatch);
    return () => {
      stop();
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("message", dispatch);
    };
  }, [dispatch, wheel]);
  function register(id: string, el: HTMLIFrameElement | null) {
    if (el) dom.current.set(id, el);
    else dom.current.delete(id);
  }
  function changeZoom(scale: number) {
    setManual(zoomAt(camera, area.width / 2, area.height / 2, scale));
  }
  const addressForm = (
    <div className="min-w-0">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          connect(url);
        }}
      >
        <InputGroup variant="popover">
          <InputGroupAddon>
            <Globe2 aria-hidden="true" />
          </InputGroupAddon>
          <InputGroupInput
            size="compact"
            font="mono"
            aria-label={gt`Local server URL`}
            aria-invalid={Boolean(error)}
            placeholder="http://localhost:5173"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError("");
            }}
          />
          <InputGroupAddon align="inline-end" inset="pill">
            <Button size="xs-pill" variant="secondary" type="submit">
              {gt`Open`}
              <ArrowRight />
            </Button>
          </InputGroupAddon>
        </InputGroup>
      </form>
      {error && (
        <p role="alert" className="px-3 py-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
  return (
    <div className="@container/canvas flex size-full min-h-0 flex-col bg-background text-foreground">
      {target && (
        <header className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border/70 bg-card px-3 py-2">
          <div className="min-w-0 max-w-lg flex-[1_1_13rem]">{addressForm}</div>
          {servers.length > 0 && (
            <div className="flex max-w-full min-w-0 flex-[0_1_auto] gap-1 overflow-x-auto">
              {servers.map((s) => (
                <Button
                  key={s.requestedUrl}
                  title={s.requestedUrl}
                  aria-label={s.requestedUrl}
                  size="xs-pill"
                  variant={target === normalizeTarget(s.requestedUrl) ? "secondary" : "ghost-muted"}
                  onClick={() => connect(s.requestedUrl)}
                >
                  <span className="font-mono tabular-nums">:{s.port}</span>
                </Button>
              ))}
            </div>
          )}
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col @min-[52rem]/canvas:flex-row">
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col items-stretch bg-muted/30 bg-radial from-muted-foreground/24 from-6% to-transparent to-9%"
          style={{
            backgroundPosition: `${camera.x}px ${camera.y}px`,
            backgroundSize: `${gridPitch}px ${gridPitch}px`,
          }}
        >
          {target && (
            <div className="mx-2 mt-2 flex max-w-full flex-wrap items-center justify-center gap-1 self-center rounded-xl border border-border/75 bg-popover p-1 shadow-sm">
              <ToggleGroup
                aria-label={gt`Design Canvas`}
                value={[design ? "design" : "interact"]}
                onValueChange={(value) => changeMode(value[0])}
              >
                <Toggle value="design">
                  <Crosshair />
                  {gt`Design`}
                </Toggle>
                <Toggle value="interact">
                  <Hand />
                  {gt`Interact`}
                </Toggle>
              </ToggleGroup>
              <div aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
              <div className="flex items-center gap-0.5">
                {(
                  [
                    ["desktop", Monitor],
                    ["tablet", Tablet],
                    ["mobile", Smartphone],
                  ] as const
                ).map(([key, Icon]) => (
                  <Button
                    key={key}
                    size="icon-xs"
                    variant={frames.some((f) => f.id === key) ? "secondary" : "ghost"}
                    aria-label={names[key]}
                    title={names[key]}
                    aria-pressed={frames.some((f) => f.id === key)}
                    onClick={() => toggle(key)}
                  >
                    <Icon />
                  </Button>
                ))}
                <Button
                  size="icon-xs"
                  variant={custom ? "secondary" : "ghost"}
                  aria-label={gt`Custom`}
                  title={gt`Custom`}
                  aria-expanded={custom}
                  onClick={() => setCustom(!custom)}
                >
                  <SquareDashed />
                </Button>
              </div>
            </div>
          )}
          {target && custom && (
            <form
              className="mx-2 mt-1 flex max-w-80 items-center gap-1.5 self-center rounded-lg border border-border bg-popover p-1.5 text-xs text-muted-foreground shadow-sm"
              onSubmit={(e) => {
                e.preventDefault();
                setFrames([
                  ...frames,
                  {
                    id: `custom-${++nextCustomId.current}`,
                    name: "custom",
                    width: Number(width),
                    height: Number(height),
                  },
                ]);
                setCustom(false);
                setManual(null);
              }}
            >
              <Input
                type="number"
                size="compact"
                font="mono"
                min={160}
                max={4096}
                required
                aria-label={gt`Width`}
                value={width}
                onChange={(e) => setWidth(e.target.value)}
              />
              ×
              <Input
                type="number"
                size="compact"
                font="mono"
                min={160}
                max={4096}
                required
                aria-label={gt`Height`}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
              <Button type="submit" size="xs">{gt`Add frame`}</Button>
            </form>
          )}
          <div
            ref={viewport}
            tabIndex={0}
            role="region"
            aria-label={gt`Design Canvas`}
            className="relative min-h-0 flex-1 overflow-hidden -outline-offset-2"
            style={{
              cursor: space ? "grab" : undefined,
            }}
            onKeyDown={(e) => {
              if (e.code === "Space" && e.target === e.currentTarget) {
                e.preventDefault();
                setSpace(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.code === "Space") setSpace(false);
            }}
            onBlur={() => setSpace(false)}
            onPointerDown={(e) => {
              if (e.button === 1 || (space && e.button === 0)) {
                e.preventDefault();
                pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
                e.currentTarget.setPointerCapture(e.pointerId);
              } else if (e.target === e.currentTarget) e.currentTarget.focus();
            }}
            onPointerMove={(e) => {
              const p = pointer.current;
              if (!p || p.id !== e.pointerId) return;
              const dx = e.clientX - p.x,
                dy = e.clientY - p.y;
              pointer.current = { id: p.id, x: e.clientX, y: e.clientY };
              setManual((c) => ({
                ...(c ?? camera),
                x: (c ?? camera).x + dx,
                y: (c ?? camera).y + dy,
              }));
            }}
            onLostPointerCapture={() => {
              pointer.current = null;
            }}
          >
            {target ? (
              <div
                className="absolute left-0 top-0 flex origin-top-left"
                style={{
                  gap: frameGap,
                  transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})`,
                  pointerEvents: space ? "none" : undefined,
                }}
              >
                {frames.map((frame) => (
                  <CanvasFrame
                    key={`${frame.url ?? target}:${frame.id}`}
                    id={frame.id}
                    name={names[frame.name] ?? frame.name}
                    size={frame}
                    target={frame.url ?? target}
                    environmentId={threadRef.environmentId}
                    scale={camera.scale}
                    design={design}
                    selected={selection?.id === frame.id}
                    register={register}
                    onReload={() => {
                      if (selection?.id === frame.id) clear();
                    }}
                    onRemove={() => remove(frame.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="scrollbar-gutter-both flex h-full overflow-y-auto p-4">
                <section className="m-auto grid w-full max-w-sm gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted/50">
                      <FrameIcon className="size-4" />
                    </span>
                    <div>
                      <h2 className="text-sm font-medium">{gt`Design Canvas`}</h2>
                      <p className="mt-0.5 text-xs text-muted-foreground">{gt`Choose a local server to inspect its UI.`}</p>
                    </div>
                  </div>
                  {addressForm}
                  {servers.length > 0 && (
                    <div className="grid min-w-0 gap-1 border-t border-border/70 pt-3">
                      <h3 className="mb-1 text-xs font-medium text-muted-foreground">
                        <T>Local servers</T>
                      </h3>
                      {servers.map((s) => (
                        <button
                          type="button"
                          key={s.requestedUrl}
                          onClick={() => connect(s.requestedUrl)}
                          className="flex w-full items-center gap-2 rounded-lg border border-border/70 px-3 py-2 text-start hover:border-ring/50 hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          <Monitor className="size-4 shrink-0 text-muted-foreground" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-xs">
                              {s.requestedUrl}
                            </span>
                            {s.processName && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {s.processName}
                              </span>
                            )}
                          </span>
                          <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
          {target && frames.length > 0 && (
            <div className="mb-2 flex items-center gap-0.5 self-center rounded-full border border-border/75 bg-popover p-1 shadow-sm">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={gt`Zoom out`}
                onClick={() => changeZoom(camera.scale / 1.25)}
              >
                <Minus />
              </Button>
              <Button
                variant="ghost"
                size="xs"
                title={gt`Reset zoom to 100%`}
                onClick={() => changeZoom(1)}
              >
                <span className="min-w-9 font-mono tabular-nums">
                  {Math.round(camera.scale * 100)}%
                </span>
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={gt`Zoom in`}
                onClick={() => changeZoom(camera.scale * 1.25)}
              >
                <Plus />
              </Button>
              <div aria-hidden="true" className="mx-1 h-4 w-px bg-border" />
              <Button variant="ghost" size="xs-pill" onClick={() => setManual(null)}>
                <Maximize />
                {gt`Fit`}
              </Button>
            </div>
          )}
        </div>
        {selection && selectedFrame && (
          <Inspector
            key={selection.key}
            element={selection.element}
            frame={{ width: selectedFrame.width, height: selectedFrame.height }}
            target={selectedFrame.url ?? target}
            threadRef={threadRef}
            draftTarget={draftTarget}
            onPreview={preview}
            onClose={clear}
          />
        )}
      </div>
    </div>
  );
}
