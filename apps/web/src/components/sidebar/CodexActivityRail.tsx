import {
  ChartNoAxesColumnIcon,
  FolderIcon,
  GitBranchIcon,
  ChevronsUpDownIcon,
  InfoIcon,
  KeyboardIcon,
  LayoutGridIcon,
  PaletteIcon,
  SettingsIcon,
  WorkflowIcon,
} from "lucide-react";
import { useGT } from "gt-react";
import { useAtomValue } from "@effect/atom-react";
import { useLocation, useNavigate } from "@tanstack/react-router";

import { openCommandPalette } from "../../commandPaletteBus";
import { useHiddenNavigationEntries } from "../../hooks/useHiddenNavigationEntries";
import { shortcutLabelForCommand } from "../../keybindings";
import { primaryServerKeybindingsAtom } from "../../state/server";
import {
  useIssuesSupported,
  usePrimaryEnvironment,
  usePullRequestsSupported,
} from "../../state/environments";
import { IssueGlyph } from "../issue/issuePresentation";
import { readIssueListPreferences } from "../issue/issueListPreferences";
import { PullRequestGlyph } from "../pullRequest/pullRequestIcons";
import { readPullRequestListPreferences } from "../pullRequest/pullRequestListPreferences";
import {
  Menu,
  MenuItem,
  MenuItemLabel,
  MenuPopup,
  MenuSeparator,
  MenuShortcut,
  MenuTrigger,
} from "../ui/menu";
import { SidebarMenuButton } from "../ui/sidebar";
import { useWorkflowEnvironmentIds } from "../workflows/useWorkflowEnvironmentIds";

function avatarInitialsOf(label: string | null | undefined): string {
  const cleaned = label?.trim();
  if (!cleaned) return "T3";
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function CodexWorkspaceNavigation() {
  const gt = useGT();
  const navigate = useNavigate();
  const pathname = useLocation({ select: (location) => location.pathname });
  const pullRequestsSupported = usePullRequestsSupported();
  const issuesSupported = useIssuesSupported();
  const workflowsReachable = useWorkflowEnvironmentIds().length > 0;
  const [hiddenEntries] = useHiddenNavigationEntries();

  return (
    <nav
      aria-label={gt`Workspace navigation`}
      className="hidden max-h-[28dvh] overflow-y-auto md:block"
    >
      {pullRequestsSupported && !hiddenEntries.includes("pullRequests") ? (
        <SidebarMenuButton
          variant="navigation"
          isActive={pathname === "/pull-requests"}
          aria-current={pathname === "/pull-requests" ? "page" : undefined}
          onClick={() =>
            void navigate({ to: "/pull-requests", search: readPullRequestListPreferences() })
          }
        >
          <PullRequestGlyph.pullRequest />
          <span>{gt`Pull requests`}</span>
        </SidebarMenuButton>
      ) : null}
      {issuesSupported && !hiddenEntries.includes("issues") ? (
        <SidebarMenuButton
          variant="navigation"
          isActive={pathname === "/issues"}
          aria-current={pathname === "/issues" ? "page" : undefined}
          onClick={() => void navigate({ to: "/issues", search: readIssueListPreferences() })}
        >
          <IssueGlyph.issue />
          <span>{gt({ context: "sidebar link to the list of issues" })`Issues`}</span>
        </SidebarMenuButton>
      ) : null}
      {workflowsReachable ? (
        <SidebarMenuButton
          variant="navigation"
          isActive={pathname === "/workflows"}
          aria-current={pathname === "/workflows" ? "page" : undefined}
          onClick={() => void navigate({ to: "/workflows" })}
        >
          <WorkflowIcon strokeWidth={1.7} />
          <span>{gt`Workflows`}</span>
        </SidebarMenuButton>
      ) : null}
      {!hiddenEntries.includes("usage") ? (
        <SidebarMenuButton
          variant="navigation"
          isActive={pathname === "/usage"}
          aria-current={pathname === "/usage" ? "page" : undefined}
          onClick={() => void navigate({ to: "/usage" })}
        >
          <ChartNoAxesColumnIcon strokeWidth={1.7} />
          <span>{gt`Usage`}</span>
        </SidebarMenuButton>
      ) : null}
    </nav>
  );
}

export function CodexAccountMenu() {
  const gt = useGT();
  const navigate = useNavigate();
  const primaryEnvironment = usePrimaryEnvironment();
  const keybindings = useAtomValue(primaryServerKeybindingsAtom);
  const commandShortcut = shortcutLabelForCommand(keybindings, "commandPalette.toggle");
  const environmentName = primaryEnvironment?.label ?? "T3 Code";

  return (
    <Menu>
      <MenuTrigger
        render={
          <SidebarMenuButton
            type="button"
            variant="navigation"
            data-codex-account-trigger=""
            aria-label={environmentName}
          />
        }
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-sidebar-row-selected text-2xs font-semibold tracking-tight">
          {avatarInitialsOf(primaryEnvironment?.label)}
        </span>
        <span className="min-w-0 flex-1 truncate">{environmentName}</span>
        <ChevronsUpDownIcon strokeWidth={1.6} />
      </MenuTrigger>
      <MenuPopup side="top" align="start" sideOffset={8} className="w-60">
        <MenuItem onClick={() => openCommandPalette()}>
          <LayoutGridIcon />
          <MenuItemLabel>{gt`Command palette`}</MenuItemLabel>
          {commandShortcut ? <MenuShortcut>{commandShortcut}</MenuShortcut> : null}
        </MenuItem>
        <MenuItem onClick={() => void navigate({ to: "/settings/projects" })}>
          <FolderIcon />
          <MenuItemLabel>{gt`Projects`}</MenuItemLabel>
        </MenuItem>
        <MenuItem onClick={() => void navigate({ to: "/settings/source-control" })}>
          <GitBranchIcon />
          <MenuItemLabel>{gt`Source control`}</MenuItemLabel>
        </MenuItem>
        <MenuSeparator />
        <MenuItem onClick={() => void navigate({ to: "/settings/general" })}>
          <SettingsIcon />
          <MenuItemLabel>{gt`Settings`}</MenuItemLabel>
        </MenuItem>
        <MenuItem onClick={() => void navigate({ to: "/settings/appearance" })}>
          <PaletteIcon />
          <MenuItemLabel>{gt`Appearance`}</MenuItemLabel>
        </MenuItem>
        <MenuItem onClick={() => void navigate({ to: "/settings/keybindings" })}>
          <KeyboardIcon />
          <MenuItemLabel>{gt`Keybindings`}</MenuItemLabel>
        </MenuItem>
        <MenuItem onClick={() => void navigate({ to: "/settings/about" })}>
          <InfoIcon />
          <MenuItemLabel>{gt`About`}</MenuItemLabel>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
