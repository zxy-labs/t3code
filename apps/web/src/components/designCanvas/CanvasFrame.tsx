import { useAtomValue } from "@effect/atom-react";
import { Atom } from "effect/reactivity";
import * as Effect from "effect/Effect";
import * as Data from "effect/Data";
import * as Cause from "effect/Cause";
import { useState } from "react";
import { useGT } from "gt-react";
import { RotateCw, ExternalLink, X } from "lucide-react";
import type { EnvironmentId } from "@t3tools/contracts";
import { Button } from "~/components/ui/button";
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
  return (
    <section className="shrink-0" style={{ width: size.width }}>
      <header
        className="flex origin-top-left items-center gap-1 overflow-hidden text-xs"
        style={{
          width: size.width * scale,
          height: frameHeader,
          transform: `scale(${1 / scale})`,
          marginBottom: frameHeader / scale - frameHeader,
        }}
      >
        <strong className="truncate">{name}</strong>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">
          {size.width} × {size.height}
        </span>
        <Button
          size="icon-micro"
          variant="ghost"
          aria-label={gt`Reload frame`}
          onClick={() => {
            onReload();
            setVersion((v) => v + 1);
          }}
        >
          <RotateCw />
        </Button>
        <Button
          size="icon-micro"
          variant="ghost"
          aria-label={gt`Open externally`}
          onClick={() => void external()}
        >
          <ExternalLink />
        </Button>
        <Button size="icon-micro" variant="ghost" aria-label={gt`Remove frame`} onClick={onRemove}>
          <X />
        </Button>
      </header>
      <div
        className="relative overflow-hidden rounded-sm bg-background shadow-sm ring-1 ring-border"
        style={{ width: size.width, height: size.height }}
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
            style={{ transform: `scale(${1 / scale})`, width: size.width * scale }}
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
