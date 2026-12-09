import { msg, T, useGT, useMessages } from "gt-react";
// oxlint-disable-next-line t3code/no-sparkles-icon -- the composer design specifies Sparkles for prompt optimization
import { SparklesIcon } from "lucide-react";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTitle, PopoverTrigger } from "../ui/popover";
import type { usePromptAssist } from "./usePromptAssist";

const styles = [
  ["engineering", msg("Engineering")],
  ["architect", msg("Architect")],
  ["concise", msg("Concise")],
  ["ui-design", msg("UI Design")],
] as const;

export function PromptOptimizePopover({
  assist,
  draft,
}: {
  assist: ReturnType<typeof usePromptAssist>;
  draft: string;
}) {
  const gt = useGT();
  const messages = useMessages();
  const state = assist.optimization;
  return (
    <Popover
      open={state !== null}
      onOpenChange={(open) => {
        if (open) assist.optimizePrompt(draft, "engineering");
        else assist.dismissOptimization();
      }}
    >
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost-muted"
            size="icon-xs"
            aria-label={gt`Optimize prompt`}
            aria-keyshortcuts="Control+Shift+O Meta+Shift+O"
            title={gt`Optimize prompt`}
            disabled={!draft.trim()}
          />
        }
      >
        <SparklesIcon aria-hidden />
      </PopoverTrigger>
      <PopoverPopup width="lg" side="top" align="end">
        {state && (
          <div className="grid max-h-[min(28rem,65dvh)] gap-3 overflow-y-auto overscroll-contain codex:gap-3.5">
            <PopoverTitle>
              <T>Optimize prompt</T>
            </PopoverTitle>
            <div className="flex flex-wrap gap-1 codex:w-fit codex:max-w-full codex:rounded-xl codex:bg-muted codex:p-1">
              {styles.map(([style, label]) => (
                <Button
                  key={style}
                  type="button"
                  size="xs-pill"
                  variant={state.job.style === style ? "secondary" : "ghost-muted"}
                  aria-pressed={state.job.style === style}
                  onClick={() => assist.optimizePrompt(draft, style)}
                >
                  {messages(label)}
                </Button>
              ))}
            </div>
            {state.error ? (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            ) : state.result ? (
              <>
                <p className="text-sm codex:leading-relaxed">{state.result.summary}</p>
                <ul className="list-disc space-y-1 ps-5 text-xs text-muted-foreground">
                  {[...new Set(state.result.improvements)].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <p
                  className="max-h-48 overflow-y-auto whitespace-pre-wrap wrap-anywhere rounded-md bg-muted px-3 py-2 text-sm codex:rounded-xl codex:border codex:border-border codex:bg-background codex:py-2.5 codex:leading-relaxed"
                  dir="auto"
                >
                  {state.result.optimizedPrompt}
                </p>
              </>
            ) : (
              <p role="status" className="text-sm text-muted-foreground">
                <T>Optimizing prompt…</T>
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-1.5 codex:border-t codex:border-border codex:pt-3">
              <Button
                type="button"
                size="compact"
                variant="ghost-muted"
                onClick={assist.dismissOptimization}
              >
                <T>Dismiss</T>
              </Button>
              <Button
                type="button"
                size="compact"
                variant="outline"
                disabled={!state.result && !state.error}
                onClick={() => assist.optimizePrompt(draft, state.job.style)}
              >
                <T>Regenerate</T>
              </Button>
              <Button
                type="button"
                size="compact"
                disabled={!state.result?.optimizedPrompt}
                onClick={assist.applyOptimization}
              >
                <T>Apply</T>
              </Button>
            </div>
          </div>
        )}
      </PopoverPopup>
    </Popover>
  );
}
