import type { AgentTeamDefinition } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { UserRoundIcon, UsersRoundIcon } from "lucide-react";

import { cn } from "~/lib/utils";
import { applyExplicitInvocation, explicitInvocationSuggestions } from "./teamLayout.logic";

export interface TeamExplicitInvokeMenuProps {
  readonly listId?: string;
  readonly teams: readonly AgentTeamDefinition[];
  readonly text: string;
  readonly highlightedIndex?: number;
  readonly onInsert: (nextText: string) => void;
}

/** Suggestion list for a trailing `@team:` or `@agent:` mention. Mount it in a relative composer. */
export function TeamExplicitInvokeMenu(props: TeamExplicitInvokeMenuProps) {
  const gt = useGT();
  const match = explicitInvocationSuggestions(props.text, props.teams);
  if (match === null || match.suggestions.length === 0) return null;
  const count = match.suggestions.length;
  const highlighted = props.highlightedIndex ?? 0;
  const active = ((highlighted % count) + count) % count;
  return (
    <div
      id={props.listId}
      aria-label={gt`Team mentions`}
      className="max-h-64 overflow-auto overscroll-contain rounded-xl border border-border/70 bg-popover p-1 shadow-md"
      role="listbox"
    >
      {match.suggestions.map((suggestion, index) => {
        const Icon = suggestion.kind === "team" ? UsersRoundIcon : UserRoundIcon;
        const selected = index === active;
        return (
          <button
            key={suggestion.id}
            id={props.listId ? `${props.listId}-team-${index}` : undefined}
            aria-selected={selected}
            className={cn(
              "flex w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 py-2 text-start focus-visible:outline-2 focus-visible:outline-ring",
              selected ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
            )}
            role="option"
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() =>
              props.onInsert(applyExplicitInvocation(props.text, match.query, suggestion))
            }
          >
            <Icon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{suggestion.label}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {suggestion.detail}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
