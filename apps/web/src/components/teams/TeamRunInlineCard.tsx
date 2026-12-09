import type { TeamRunSnapshot } from "@t3tools/contracts";
import { T, useGT } from "gt-react";

import { Button } from "~/components/ui/button";
import { ComposerBanner } from "../chat/ComposerBanner";
import { TeamProgressBar, TeamRunStatusBadge } from "./teamFields";
import { teamRunProgress } from "./teamLayout.logic";

export interface TeamRunInlineCardProps {
  readonly run: TeamRunSnapshot;
  readonly onOpen: () => void;
}

export function TeamRunInlineCard(props: TeamRunInlineCardProps) {
  const gt = useGT();
  const progress = teamRunProgress(props.run.memberRuns);
  return (
    <ComposerBanner.Surface detached className="grid gap-1.5 px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <h3 className="truncate text-sm font-medium">{props.run.teamName}</h3>
        <TeamRunStatusBadge status={props.run.status} />
        <div className="ms-auto shrink-0">
          <Button size="xs" variant="ghost-muted" onClick={props.onOpen}>
            <T>Open topology</T>
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <TeamProgressBar label={gt`Team progress`} percent={progress.percent} />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{gt`${{ completed: progress.completed }} of ${{ total: progress.total }} finished`}</span>
      </div>
    </ComposerBanner.Surface>
  );
}
