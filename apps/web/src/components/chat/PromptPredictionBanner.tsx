import { T, useGT } from "gt-react";
import { XIcon } from "lucide-react";
import { Button } from "../ui/button";
import type { usePromptAssist } from "./usePromptAssist";

export function PromptPredictionBanner({ assist }: { assist: ReturnType<typeof usePromptAssist> }) {
  const gt = useGT();
  if (!assist.canUndo && !assist.inlineCompletion && !assist.suggestions.length) return null;
  return (
    <div className="mb-2 flex min-w-0 flex-wrap items-center gap-1.5">
      {assist.canUndo && (
        <Button type="button" size="xs-pill" variant="outline" onClick={assist.undoOptimization}>
          <T>Undo optimization</T>
        </Button>
      )}
      {assist.inlineCompletion && (
        <div className="flex min-w-0 items-center gap-1 text-muted-foreground">
          <Button
            type="button"
            size="xs-pill"
            variant="secondary"
            onClick={assist.acceptInline}
            title={assist.inlineCompletion}
          >
            <span className="max-w-[min(48ch,50vw)] truncate" dir="auto">
              {assist.inlineCompletion}
            </span>
            <kbd>Tab</kbd>
          </Button>
          <Button
            type="button"
            size="icon-micro"
            variant="ghost-muted"
            onClick={assist.dismissInline}
            aria-label={gt`Dismiss suggestion`}
            title={gt`Dismiss suggestion`}
          >
            <XIcon />
          </Button>
        </div>
      )}
      {assist.suggestions.map((suggestion) => (
        <Button
          key={suggestion.prompt}
          type="button"
          size="xs-pill"
          variant="outline"
          title={suggestion.prompt}
          onClick={() => assist.insertSuggestion(suggestion.prompt)}
        >
          <span className="max-w-[min(40ch,65vw)] truncate" dir="auto">
            {suggestion.label}
          </span>
        </Button>
      ))}
    </div>
  );
}
