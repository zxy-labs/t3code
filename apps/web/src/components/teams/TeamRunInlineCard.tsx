import type { TeamRunSnapshot } from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { ArrowRightIcon } from "lucide-react";

import { Button } from "~/components/ui/button";
import { ComposerBanner } from "../chat/ComposerBanner";
import { TeamChip, TeamProgressBar, TeamStatusDot } from "./teamFields";
import { teamRunStatusLabel } from "./teamLabels";
import { teamRunProgress } from "./teamLayout.logic";

export interface TeamRunInlineCardProps {
  readonly run: TeamRunSnapshot;
  readonly onOpen: () => void;
}

export function TeamRunInlineCard(props: TeamRunInlineCardProps) {
  const gt = useGT();
  const resolve = useMessages();
  const progress = teamRunProgress(props.run.memberRuns);
  return (
    <ComposerBanner.Surface
      detached
      className="@container flex min-w-0 items-center gap-2 rounded-xl px-3 py-2 before:rounded-xl"
    >
      <TeamStatusDot status={props.run.status} />
      <h3 className="min-w-0 truncate text-xs font-medium">{props.run.teamName}</h3>
      <TeamChip>{teamRunStatusLabel(props.run.status, resolve)}</TeamChip>
      <div className="ms-auto flex shrink-0 items-center gap-2">
        <div className="w-8 @min-[24rem]:w-14">
          <TeamProgressBar label={gt`Team progress`} percent={progress.percent} />
        </div>
        <span className="text-2xs text-muted-foreground tabular-nums">
          <span aria-hidden="true">
            {progress.completed}/{progress.total}
          </span>
          <span className="sr-only">{gt`${{ completed: progress.completed }} of ${{ total: progress.total }} finished`}</span>
        </span>
      </div>
      <Button size="xs" variant="ghost-muted" onClick={props.onOpen}>
        <span className="sr-only @min-[24rem]:not-sr-only">
          <T>Open topology</T>
        </span>
        <ArrowRightIcon aria-hidden="true" />
      </Button>
    </ComposerBanner.Surface>
  );
}
