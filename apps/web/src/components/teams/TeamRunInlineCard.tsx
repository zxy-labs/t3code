import type { TeamRunSnapshot } from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";

import { Button } from "~/components/ui/button";
import { TeamMemberStatusBadge, TeamProgressBar, TeamRunStatusBadge } from "./teamFields";
import { thinkingLevelLabel } from "./teamLabels";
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
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card px-3 py-2">
      <div className="flex min-w-0 items-center justify-between gap-2">
        <h3 className="truncate text-sm font-medium">{props.run.teamName}</h3>
        <TeamRunStatusBadge status={props.run.status} />
      </div>
      <TeamProgressBar label={gt`Team progress`} percent={progress.percent} />
      <p className="text-xs text-muted-foreground">
        {gt`${{ completed: progress.completed }} of ${{ total: progress.total }} finished`}
      </p>
      <div className="flex flex-wrap gap-1">
        {props.run.memberRuns.map((member) => (
          <span key={member.subtaskId} className="inline-flex max-w-full items-center gap-1">
            <TeamMemberStatusBadge status={member.status} />
            <span className="truncate text-xs">{member.memberName}</span>
            <span className="truncate text-xs text-muted-foreground">{member.model}</span>
            <span className="text-xs text-muted-foreground">
              {thinkingLevelLabel(member.thinkingLevel, resolve)}
            </span>
          </span>
        ))}
      </div>
      <div>
        <Button size="xs" variant="outline" onClick={props.onOpen}>
          <T>Open topology</T>
        </Button>
      </div>
    </section>
  );
}
