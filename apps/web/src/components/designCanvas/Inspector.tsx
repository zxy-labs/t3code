import { useState } from "react";
import { msg, useGT, useMessages } from "gt-react";
import {
  AuthFilesystemReadScope,
  AuthFilesystemWriteScope,
  type ScopedThreadRef,
} from "@t3tools/contracts";
import { ArrowUpRight, Braces, ChevronRight, Code2, FileCode2, Send, X, Undo2 } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { useEnvironmentScope } from "~/state/session";
import { useComposerDraftStore, type ComposerThreadTarget } from "~/composerDraftStore";
import { handoff, type CanvasElement, type Edits, type Size } from "./model";
import { writeStyles } from "./transport";

const groups = [
  {
    name: msg("Layout"),
    keys: ["display", "flex", "flexDirection", "justifyContent", "alignItems", "gap"],
  },
  { name: msg("Spacing"), keys: ["padding", "margin"] },
  { name: msg("Typography"), keys: ["fontSize", "fontWeight", "textAlign"] },
  { name: msg("Appearance"), keys: ["color", "backgroundColor", "borderRadius", "border"] },
] as const;
export function Inspector({
  element,
  frame,
  target,
  threadRef,
  draftTarget,
  onPreview,
  onClose,
}: {
  element: CanvasElement;
  frame: Size;
  target: string;
  threadRef: ScopedThreadRef;
  draftTarget: ComposerThreadTarget;
  onPreview: (edits: Edits) => void;
  onClose: () => void;
}) {
  const gt = useGT(),
    m = useMessages();
  const [history, setHistory] = useState<Edits[]>([{ styles: {} }]);
  const [note, setNote] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const read = useEnvironmentScope(threadRef.environmentId, AuthFilesystemReadScope),
    write = useEnvironmentScope(threadRef.environmentId, AuthFilesystemWriteScope);
  const edits = history[history.length - 1]!;
  const changed = Object.keys(edits.styles).length > 0 || edits.className !== undefined;
  function update(next: Edits) {
    const stripped = Object.fromEntries(
      Object.entries(next.styles).filter(
        ([k, v]) => element.styles[k as keyof CanvasElement["styles"]] !== v,
      ),
    );
    const clean = {
      styles: stripped,
      ...(next.className === undefined || next.className === element.className
        ? {}
        : { className: next.className }),
    };
    setHistory([...history.slice(-99), clean]);
    onPreview(clean);
    setStatus("");
  }
  function restore(all: boolean) {
    const next = all ? [{ styles: {} }] : history.slice(0, -1);
    setHistory(next);
    onPreview(next[next.length - 1]!);
    setStatus("");
  }
  async function apply() {
    setBusy(true);
    try {
      const r = await writeStyles(threadRef.environmentId, {
        threadId: threadRef.threadId,
        filePath: element.filePath,
        line: element.line,
        tag: element.tag,
        originalClass: element.className,
        ...edits,
      });
      setStatus(r.summary);
    } catch {
      setStatus(gt`Could not save the source. Send the selection to the agent.`);
    }
    setBusy(false);
  }
  function send() {
    const store = useComposerDraftStore.getState();
    const prompt = store.getComposerDraft(draftTarget)?.prompt ?? "";
    store.setPrompt(
      draftTarget,
      [prompt, handoff(target, frame, element, edits, note)].filter(Boolean).join("\n\n"),
    );
    setStatus(gt`Added to the composer draft.`);
  }
  return (
    <section
      aria-label={gt`Style inspector`}
      className="flex max-h-[48%] min-h-0 flex-col border-t border-border bg-card text-xs @min-[52rem]/canvas:max-h-none @min-[52rem]/canvas:w-72 @min-[52rem]/canvas:shrink-0 @min-[52rem]/canvas:border-s @min-[52rem]/canvas:border-t-0"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border/70 px-3 py-2">
        <Code2 className="size-4 shrink-0 text-muted-foreground" />
        <h2 className="min-w-0 flex-1 truncate font-medium">
          {element.component || `<${element.tag}>`}
        </h2>
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {Math.round(element.rect.width)} × {Math.round(element.rect.height)}
        </span>
        <Button
          variant="ghost-muted"
          size="icon-xs"
          aria-label={gt`Close inspector`}
          onClick={onClose}
        >
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 divide-y divide-border/70 overflow-y-auto">
        <section className="grid gap-1.5 px-3 py-3">
          <h3 className="flex items-center gap-1.5 font-medium">
            <FileCode2 className="size-3.5 text-muted-foreground" />
            {gt({ context: "link to source code" })`Source`}
          </h3>
          <code className="break-all text-muted-foreground">{element.selector}</code>
          {(element.filePath || element.hint) && (
            <code className="break-all">
              {element.filePath ? `${element.filePath}:${element.line}` : element.hint}
            </code>
          )}
          {(!element.filePath || !element.line) && (
            <p className="text-muted-foreground">{gt`No source location. Send this selection to the agent to edit it.`}</p>
          )}
        </section>
        {groups.map((group, i) => (
          <details key={group.name} open={i === 0 || undefined} className="group px-3">
            <summary className="flex cursor-pointer list-none items-center justify-between py-2.5 font-medium focus-visible:outline-ring">
              {m(group.name)}
              <ChevronRight className="size-3.5 text-muted-foreground group-open:rotate-90" />
            </summary>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-2 gap-y-2.5 pb-3">
              {group.keys.map((key) => {
                const value = edits.styles[key] ?? element.styles[key];
                return (
                  <label key={key} className="grid min-w-0 gap-1">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      {(key === "color" || key === "backgroundColor") && (
                        <span
                          aria-hidden="true"
                          className="size-3 shrink-0 rounded-sm border border-border"
                          style={{ backgroundColor: value }}
                        />
                      )}
                      {key}
                    </span>
                    <Input
                      size="compact"
                      font="mono"
                      value={value}
                      onChange={(e) =>
                        update({ ...edits, styles: { ...edits.styles, [key]: e.target.value } })
                      }
                    />
                  </label>
                );
              })}
            </div>
          </details>
        ))}
        <label className="grid gap-2 px-3 py-3">
          <span className="flex items-center gap-1.5 font-medium">
            <Braces className="size-3.5 text-muted-foreground" />
            {gt`Tailwind classes`}
          </span>
          <Input
            size="compact"
            font="mono"
            value={edits.className ?? element.className}
            onChange={(e) => update({ ...edits, className: e.target.value })}
          />
        </label>
        <label className="grid gap-2 px-3 py-3">
          <span className="font-medium">{gt`Note for the agent`}</span>
          <Input size="compact" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <footer className="shrink-0 border-t border-border bg-background px-3 py-2">
        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={gt`Undo`}
            disabled={history.length < 2}
            onClick={() => restore(false)}
          >
            <Undo2 />
          </Button>
          <Button
            size="xs"
            variant="ghost"
            disabled={!changed}
            onClick={() => restore(true)}
          >{gt`Reset`}</Button>
          <Button
            size="xs"
            variant="outline"
            disabled={!changed || !element.filePath || !element.line || !read || !write || busy}
            onClick={() => void apply()}
          >
            <ArrowUpRight />
            {gt`Apply to source`}
          </Button>
          <div className="ms-auto @min-[52rem]/canvas:mt-1 @min-[52rem]/canvas:grid @min-[52rem]/canvas:w-full">
            <Button size="compact" onClick={send}>
              <Send />
              {gt`Send to agent`}
            </Button>
          </div>
        </div>
        {status && (
          <p role="status" className="pt-2 text-muted-foreground">
            {status}
          </p>
        )}
      </footer>
    </section>
  );
}
