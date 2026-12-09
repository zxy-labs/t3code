import { useAtomValue } from "@effect/atom-react";
import { Atom } from "effect/reactivity";
import * as Effect from "effect/Effect";
import * as Data from "effect/Data";
import * as Cause from "effect/Cause";
import { useState } from "react";
import { useGT } from "gt-react";
import { Ellipsis, RotateCw, ExternalLink, X } from "lucide-react";
import type { EnvironmentId } from "@t3tools/contracts";
import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "~/components/ui/menu";
import { resolveReachableExternalServerUrl } from "~/browser/browserTargetResolver";
import { ensureLocalApi } from "~/localApi";
import { frameHeader } from "./model";
import { loadFrameDocument } from "./frameDocument";
import type { Size } from "./model";
class FrameDocumentKey extends Data.Class<{
  environmentId: EnvironmentId;
  target: string;
  version: number;
}> {}
const frameDocument = Atom.family((key: FrameDocumentKey) =>
  Atom.make(
    Effect.tryPromise({
      try: (signal) => loadFrameDocument(key.environmentId, key.target, signal),
      catch: (cause) => (cause instanceof Error ? cause.message : ""),
    }),
  ),
);
export const channel = "t3-design-canvas";
export function post(
  frame: Window | null | undefined,
  type: string,
  data: Record<string, unknown> = {},
) {
  frame?.postMessage({ channel, type, ...data }, "*");
}
export function CanvasFrame({
  id,
  name,
  size,
  target,
  environmentId,
  scale,
  design,
  selected,
  register,
  onReload,
  onRemove,
}: {
  id: string;
  name: string;
  size: Size;
  target: string;
  environmentId: EnvironmentId;
  scale: number;
  design: boolean;
  selected: boolean;
  register: (id: string, el: HTMLIFrameElement | null) => void;
  onReload: () => void;
  onRemove: () => void;
}) {
  const gt = useGT();
  const [version, setVersion] = useState(0);
  const result = useAtomValue(
    frameDocument(new FrameDocumentKey({ environmentId, target, version })),
  );
  const failure = result._tag === "Failure" ? Cause.squash(result.cause) : null;
  const [error, setError] = useState("");
  async function external() {
    try {
      const url = resolveReachableExternalServerUrl(environmentId, target);
      await ensureLocalApi().shell.openExternal(url);
    } catch {
      setError(gt`This server is only reachable inside the canvas.`);
    }
  }
  const screenWidth = size.width * scale;
  const actions = [
    {
      label: gt`Reload frame`,
      icon: RotateCw,
      run: () => {
        onReload();
        setVersion((v) => v + 1);
      },
    },
    { label: gt`Open externally`, icon: ExternalLink, run: () => void external() },
    { label: gt`Remove frame`, icon: X, run: onRemove },
  ];
  return (
    <section className="shrink-0" style={{ width: size.width }}>
      <header
        className="flex origin-top-left items-center gap-1 overflow-x-auto pb-1 text-xs [scrollbar-width:none]"
        style={{
          width: screenWidth,
          height: frameHeader,
          transform: `scale(${1 / scale})`,
          marginBottom: frameHeader / scale - frameHeader,
        }}
      >
        <span className="truncate font-medium">{name}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-2xs text-muted-foreground tabular-nums">
          <span aria-hidden="true">· </span>
          {size.width} × {size.height}
        </span>
        {screenWidth < 200 ? (
          <Menu>
            <MenuTrigger
              render={
                <Button
                  size="icon-micro"
                  variant="ghost-muted"
                  aria-label={gt`More actions for ${{ name }}`}
                />
              }
            >
              <Ellipsis />
            </MenuTrigger>
            <MenuPopup align="end">
              {actions.map(({ label, icon: Icon, run }) => (
                <MenuItem key={label} onClick={run}>
                  <Icon />
                  {label}
                </MenuItem>
              ))}
            </MenuPopup>
          </Menu>
        ) : (
          actions.map(({ label, icon: Icon, run }) => (
            <Button
              key={label}
              size="icon-micro"
              variant={Icon === X ? "ghost-destructive" : "ghost-muted"}
              aria-label={label}
              title={label}
              onClick={run}
            >
              <Icon />
            </Button>
          ))
        )}
      </header>
      <div
        data-selected={selected || undefined}
        className="relative overflow-hidden rounded-md bg-background shadow-md outline-border data-selected:outline-ring"
        style={{
          width: size.width,
          height: size.height,
          outlineWidth: 1 / scale,
          outlineStyle: "solid",
        }}
      >
        {result._tag === "Success" ? (
          <iframe
            ref={(el) => register(id, el)}
            title={`${name} (${size.width} × ${size.height})`}
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            className="size-full border-0"
            srcDoc={result.value}
            onLoad={(e) => post(e.currentTarget.contentWindow, "SET_MODE", { design })}
          />
        ) : (
          <p
            role="status"
            className="origin-top-left p-3 text-xs"
            style={{ transform: `scale(${1 / scale})`, width: screenWidth }}
          >
            {result._tag === "Failure"
              ? typeof failure === "string" && failure
                ? failure
                : gt`Could not load this frame.`
              : gt`Loading preview…`}
          </p>
        )}
        {error && (
          <p role="status" className="absolute inset-x-0 top-0 bg-background p-2">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
