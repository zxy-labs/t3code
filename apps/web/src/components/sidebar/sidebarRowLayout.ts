import {
  resolveSidebarRowLayout,
  type SidebarRowToken,
  type StoredSidebarRowLayout,
} from "@t3tools/client-runtime/thread-row-layout";
import { useTheme } from "~/hooks/useTheme";
import { resolveThemeHalf } from "~/themePalette";

export * from "@t3tools/client-runtime/thread-row-layout";

const CODEX_SIDEBAR_ROW_DEFAULTS = {
  top: [
    "projectIcon",
    "title",
    "environment:compact",
    "terminals",
    "subagents",
    "pullRequest",
    "issues",
    "time",
  ],
  middle: [],
  bottom: [],
  hidden: ["projectName", "branch:wide", "agents"],
} as const;

export function useSidebarRowLayoutDefaults() {
  const { theme, themeHalves, resolvedTheme } = useTheme();
  return resolveThemeHalf(theme, themeHalves, resolvedTheme) === "codex"
    ? CODEX_SIDEBAR_ROW_DEFAULTS
    : undefined;
}

export function resolveWorkspaceSidebarRowLayout(
  stored: StoredSidebarRowLayout,
  defaults: ReturnType<typeof useSidebarRowLayoutDefaults>,
) {
  const hasSavedLayout = (["top", "middle", "bottom", "hidden"] as const).some(
    (line) => (stored[line]?.length ?? 0) > 0,
  );
  return resolveSidebarRowLayout(stored, hasSavedLayout ? undefined : defaults);
}

const SHARED_TEXT_CLASS_NAME = "min-w-0 max-w-max basis-0 grow-[100]";

/**
 * Text items split a crowded line evenly and give back what they don't need, so a short branch
 * keeps its full width beside a long project name. Spacers get only what the text leaves over.
 */
export function sidebarRowItemFlexClassName(token: SidebarRowToken, titleStretches: boolean) {
  switch (token.id) {
    case "spacer":
      return "min-w-0 flex-1";
    case "title":
      // A crowded line still leaves the title a few characters.
      return titleStretches
        ? "min-w-12 basis-0 grow-[100]"
        : "min-w-12 max-w-max basis-0 grow-[100]";
    case "projectName":
      return SHARED_TEXT_CLASS_NAME;
    case "branch":
    case "environment":
      return token.form === "compact" ? "shrink-0" : SHARED_TEXT_CLASS_NAME;
    default:
      return "shrink-0";
  }
}
