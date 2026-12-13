import { useGT } from "gt-react";
import { HistoryIcon, PlusIcon, SearchIcon, SquarePenIcon, XIcon } from "lucide-react";
import type {
  ComponentProps,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  RefObject,
} from "react";

import { openCommandPalette } from "../../commandPaletteBus";
import { CodexWorkspaceNavigation } from "./CodexActivityRail";
import { useIsCodexTheme } from "~/hooks/useTheme";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { Kbd } from "../ui/kbd";
import { SidebarInput, SidebarMenuButton, useSidebarMobile } from "../ui/sidebar";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { Menu, MenuTrigger, MenuPopup, MenuItem, MenuItemLabel, MenuSeparator } from "../ui/menu";
import { useSearchQueryHistoryStore } from "../../searchQueryHistoryStore";

export interface SidebarThreadHeaderProps {
  hasProjects: boolean;
  projectScope: ReactNode;
  onNewThread: (event: ReactMouseEvent) => void;
  newThreadDisabled: boolean;
  newThreadShortcutLabel: string | null | undefined;
  newThreadInProjectShortcutLabel: string | null | undefined;
  showNewThreadInProjectHint: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchKeyDown: (event: ReactKeyboardEvent<HTMLInputElement>) => void;
  isSearching: boolean;
  searchResultCount: number;
  activeSearchResultIndex: number;
  onClearSearch: () => void;
}

export function SidebarThreadHeader({
  hasProjects,
  projectScope,
  onNewThread,
  newThreadDisabled,
  newThreadShortcutLabel,
  newThreadInProjectShortcutLabel,
  showNewThreadInProjectHint,
  searchInputRef,
  searchQuery,
  onSearchQueryChange,
  onSearchKeyDown,
  isSearching,
  searchResultCount,
  activeSearchResultIndex,
  onClearSearch,
}: SidebarThreadHeaderProps) {
  const gt = useGT();
  const isCodexTheme = useIsCodexTheme();
  const { isMobile, setOpenMobile } = useSidebarMobile();
  const history = useSearchQueryHistoryStore();
  const resultsVisible = isSearching && searchResultCount > 0;
  // Shrinking results can remove the active option; never leave aria-activedescendant pointing at it.
  const activeResultExists = resultsVisible && activeSearchResultIndex < searchResultCount;
  const newThreadLabel = newThreadShortcutLabel
    ? gt`New thread (${{ shortcut: newThreadShortcutLabel }})`
    : gt`New thread`;
  const newThreadTooltip = showNewThreadInProjectHint ? (
    <span className="flex flex-col gap-0.5">
      <span>{newThreadLabel}</span>
      <span className="text-muted-foreground">
        {newThreadInProjectShortcutLabel
          ? gt`New thread in current project: Shift+click (${{ shortcut: newThreadInProjectShortcutLabel }})`
          : gt`New thread in current project: Shift+click`}
      </span>
    </span>
  ) : (
    newThreadLabel
  );

  const searchField = (
    <div
      className={cn(
        "flex h-8 min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-sm font-medium text-sidebar-muted-foreground hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-within:bg-sidebar-row-hover focus-within:text-sidebar-foreground focus-within:ring-1 focus-within:ring-inset focus-within:ring-ring/70",
        isCodexTheme ? "h-9 gap-2.5 rounded-lg text-sidebar-foreground" : "rounded-md",
      )}
    >
      <label className="flex min-w-0 flex-1 items-center gap-2 self-stretch codex:gap-2.5">
        <SearchIcon
          className="size-4 shrink-0 text-(--sidebar-icon-color) codex:text-sidebar-foreground/90"
          strokeWidth={1.7}
        />
        <SidebarInput
          ref={searchInputRef}
          nativeInput
          type="search"
          value={searchQuery}
          onChange={(event) => onSearchQueryChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (isCodexTheme && event.key === "Escape" && !isSearching) {
              event.currentTarget.blur();
              return;
            }
            onSearchKeyDown(event);
          }}
          placeholder={gt({ context: "search field placeholder" })`Search`}
          aria-label={gt`Search threads`}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={resultsVisible}
          aria-controls={resultsVisible ? "sidebar-thread-search-results" : undefined}
          aria-activedescendant={
            activeResultExists
              ? `sidebar-thread-search-result-${activeSearchResultIndex}`
              : undefined
          }
          className="min-w-0 flex-1"
        />
      </label>
      {history.queries.length > 0 ? (
        <Menu>
          <MenuTrigger
            render={
              <Button size="icon-micro" variant="ghost-muted" aria-label={gt`Recent searches`} />
            }
          >
            <HistoryIcon className="size-3" />
          </MenuTrigger>
          <MenuPopup align="end" finalFocus={searchInputRef}>
            {history.queries.map((query) => (
              <MenuItem key={query} onClick={() => onSearchQueryChange(query)}>
                <MenuItemLabel>{query}</MenuItemLabel>
              </MenuItem>
            ))}
            <MenuSeparator />
            <MenuItem
              onClick={() => {
                onSearchQueryChange("");
                history.clear();
              }}
            >
              <MenuItemLabel>{gt`Clear search history`}</MenuItemLabel>
            </MenuItem>
          </MenuPopup>
        </Menu>
      ) : null}
      {isSearching ? (
        <Button
          type="button"
          size="icon-micro"
          variant="ghost-muted"
          className="shrink-0"
          aria-label={gt`Clear thread search`}
          onClick={() => {
            onClearSearch();
            searchInputRef.current?.focus();
          }}
        >
          <XIcon className="size-3" />
        </Button>
      ) : null}
    </div>
  );

  if (isCodexTheme) {
    return (
      <div className="isolate flex flex-col">
        <div className="@container/new-thread flex">
          <SharedTooltipTrigger
            render={
              <SidebarMenuButton
                type="button"
                variant="navigation"
                disabled={newThreadDisabled}
                onClick={onNewThread}
              />
            }
            label={newThreadTooltip}
          >
            <SquarePenIcon strokeWidth={1.7} />
            <span className="min-w-0 flex-1 truncate">{gt`New thread`}</span>
            {newThreadShortcutLabel ? (
              <Kbd
                aria-hidden
                className="max-w-[42%] shrink-0 pointer-coarse:hidden @max-[210px]/new-thread:hidden"
              >
                <span className="truncate">{newThreadShortcutLabel}</span>
              </Kbd>
            ) : null}
          </SharedTooltipTrigger>
        </div>
        <div className="flex items-center">{searchField}</div>
        {!isMobile ? <CodexWorkspaceNavigation /> : null}
        <div className="mt-4 flex items-center justify-between gap-2 px-2">
          <h2 className="truncate text-xs font-medium text-sidebar-muted-foreground">
            {gt`Threads`}
          </h2>
          <div className="-mr-1 flex shrink-0 items-center gap-0.5">
            {hasProjects ? projectScope : null}
            <SidebarHeaderIconButton
              label={gt`New thread in...`}
              disabled={newThreadDisabled}
              onClick={() => {
                if (isMobile) setOpenMobile(false);
                openCommandPalette({ open: "new-thread-in" });
              }}
            >
              <PlusIcon strokeWidth={1.7} />
            </SidebarHeaderIconButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="isolate flex items-center gap-1">
      {searchField}
      <div className="flex shrink-0 items-center">
        {hasProjects ? projectScope : null}
        <SidebarHeaderIconButton
          label={gt`New thread`}
          tooltip={newThreadTooltip}
          disabled={newThreadDisabled}
          onClick={onNewThread}
        >
          <SquarePenIcon />
        </SidebarHeaderIconButton>
      </div>
    </div>
  );
}

export function SidebarHeaderIconButton({
  label,
  tooltip = label,
  className,
  children,
  ...rest
}: {
  label: string;
  tooltip?: ReactNode;
  className?: string | undefined;
  children?: ReactNode;
} & Omit<
  ComponentProps<typeof SidebarMenuButton>,
  "children" | "className" | "tooltip" | "isActive" | "aria-label"
>) {
  return (
    <SharedTooltipTrigger
      render={
        <SidebarMenuButton
          size="icon"
          type="button"
          aria-label={label}
          {...rest}
          className={cn("relative size-7 shrink-0 not-pointer-fine:overflow-visible", className)}
        />
      }
      label={tooltip}
    >
      {children}
      <span
        aria-hidden
        className="absolute left-1/2 top-1/2 -z-10 size-[max(100%,3rem)] -translate-1/2 pointer-fine:hidden"
      />
    </SharedTooltipTrigger>
  );
}
