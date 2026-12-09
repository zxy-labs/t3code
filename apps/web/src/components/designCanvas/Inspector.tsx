import { useState } from "react";
import { msg, useGT, useMessages } from "gt-react";
import {
  AuthFilesystemReadScope,
  AuthFilesystemWriteScope,
  type ScopedThreadRef,
} from "@t3tools/contracts";
import { X, Undo2 } from "lucide-react";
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
      className="flex max-h-[48%] min-h-0 flex-col border-t border-border bg-background text-xs"
    >
      <header className="flex items-center gap-2 px-3 py-1.5">
        <strong className="min-w-0 flex-1 truncate">
          {element.component || `<${element.tag}>`}
        </strong>
        <span className="text-muted-foreground tabular-nums">
          {Math.round(element.rect.width)} × {Math.round(element.rect.height)}
        </span>
        <Button variant="ghost" size="icon-xs" aria-label={gt`Close inspector`} onClick={onClose}>
          <X />
        </Button>
      </header>
      <div className="min-h-0 overflow-y-auto px-3 pb-2">
        <code className="block break-all text-muted-foreground">{element.selector}</code>
        {(element.filePath || element.hint) && (
          <code className="block break-all">
            {element.filePath ? `${element.filePath}:${element.line}` : element.hint}
          </code>
        )}
        {(!element.filePath || !element.line) && (
          <p className="mt-1 text-muted-foreground">{gt`No source location. Send this selection to the agent to edit it.`}</p>
        )}
        {groups.map((group, i) => (
          <details
            key={group.name}
            open={i === 0 || undefined}
            className="mt-2 border-t border-border pt-1"
          >
            <summary className="cursor-pointer py-1 font-medium">{m(group.name)}</summary>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">
              {group.keys.map((key) => (
                <label key={key} className="grid min-w-0 gap-1 text-muted-foreground">
                  {key}
                  <Input
                    value={edits.styles[key] ?? element.styles[key]}
                    onChange={(e) =>
                      update({ ...edits, styles: { ...edits.styles, [key]: e.target.value } })
                    }
                  />
                </label>
              ))}
            </div>
          </details>
        ))}
        <label className="mt-2 grid gap-1">
          {gt`Tailwind classes`}
          <Input
            value={edits.className ?? element.className}
            onChange={(e) => update({ ...edits, className: e.target.value })}
          />
        </label>
        <label className="mt-2 grid gap-1">
          {gt`Note for the agent`}
          <Input value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </div>
      <footer className="flex flex-wrap items-center gap-1 border-t border-border p-2">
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
        >{gt`Apply to source`}</Button>
        <Button size="xs" onClick={send}>{gt`Send to agent`}</Button>
      </footer>
      {status && (
        <p role="status" className="px-3 pb-2">
          {status}
        </p>
      )}
    </section>
  );
}
