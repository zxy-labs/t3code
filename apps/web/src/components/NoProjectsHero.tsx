import { workspaceAreaProps } from "../lib/workspaceFocus";
import { T, useGT } from "gt-react";
import { FolderOpenIcon, MessageSquareDashedIcon, PlusIcon } from "lucide-react";

import { openCommandPalette } from "../commandPaletteBus";
import { isElectron } from "../env";
import { useScratchProject } from "../hooks/useScratchProject";
import { usePrimaryEnvironmentId } from "../state/environments";
import { Button } from "./ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "./ui/empty";
import { SidebarInset } from "./ui/sidebar";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

export function NoProjectsHero() {
  const gt = useGT();
  const contentArea = workspaceAreaProps("home", 1, gt`Home`);
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const { scratchEnvironmentId, startScratchThread } = useScratchProject();
  const scratchTargetEnvironmentId = scratchEnvironmentId(primaryEnvironmentId);

  return (
    <SidebarInset
      {...contentArea}
      role="main"
      className="h-dvh min-h-0 overflow-hidden overscroll-y-none"
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden bg-background">
        {/* The desktop window only moves where CSS opts in, so keep a titlebar strip. */}
        {isElectron ? <WorkspacePageHeader electron /> : null}
        <div className="scrollbar-gutter-both flex min-h-0 flex-1 overflow-y-auto">
          <Empty size="hero" className="my-auto">
            <FolderOpenIcon
              aria-hidden
              className="size-9 text-muted-foreground"
              strokeWidth={1.5}
            />
            <EmptyHeader>
              <EmptyTitle>
                <T>What should we work on?</T>
              </EmptyTitle>
              <EmptyDescription>
                {scratchTargetEnvironmentId === null
                  ? gt`Add a project to start your first thread.`
                  : gt`Add a project, or start without one.`}
              </EmptyDescription>
            </EmptyHeader>
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => openCommandPalette({ open: "add-project" })}>
                <PlusIcon className="size-4" />
                <T>Add project</T>
              </Button>
              {scratchTargetEnvironmentId === null ? null : (
                <Button
                  variant="outline"
                  onClick={() => void startScratchThread(scratchTargetEnvironmentId)}
                >
                  <MessageSquareDashedIcon className="size-4" />
                  <T>Start without a project</T>
                </Button>
              )}
            </div>
          </Empty>
        </div>
      </div>
    </SidebarInset>
  );
}
