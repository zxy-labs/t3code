import type { TeamMemberRunStatus, TeamRunSnapshot } from "@t3tools/contracts";
import type { ReactNode } from "react";

import { Label } from "~/components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { cn } from "~/lib/utils";

export function TeamField(props: { readonly label: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label>{props.label}</Label>
      {props.children}
    </div>
  );
}

export function TeamChoiceSelect(props: {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly onChange: (value: string) => void;
  readonly options: readonly { readonly value: string; readonly caption: string }[];
}) {
  return (
    <Select
      value={props.value}
      onValueChange={(value) => {
        if (value) props.onChange(value);
      }}
      {...(props.disabled ? { disabled: true } : {})}
    >
      <SelectTrigger size="sm" aria-label={props.label}>
        <SelectValue>
          {props.options.find((item) => item.value === props.value)?.caption ?? props.label}
        </SelectValue>
      </SelectTrigger>
      <SelectPopup>
        {props.options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.caption}
          </SelectItem>
        ))}
      </SelectPopup>
    </Select>
  );
}

const dotColors = {
  completed: "bg-success",
  failed: "bg-destructive",
  running: "bg-info",
  waiting_approval: "bg-warning",
  awaiting_approval: "bg-warning",
  blocked: "bg-warning",
  planning: "bg-warning",
  pending: "bg-muted-foreground/50",
  cancelled: "bg-muted-foreground/50",
} satisfies Record<TeamMemberRunStatus | TeamRunSnapshot["status"], string>;

export function TeamStatusDot({ status }: { status: keyof typeof dotColors }) {
  return (
    <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dotColors[status])} />
  );
}

export function TeamChip({ children }: { children: ReactNode }) {
  return (
    <span className="max-w-full truncate rounded-md bg-muted/60 px-1.5 py-0.5 text-2xs leading-4 text-muted-foreground">
      {children}
    </span>
  );
}

export function TeamProgressBar(props: { readonly percent: number; readonly label: string }) {
  const percent = Math.max(0, Math.min(100, props.percent));
  return (
    <div
      aria-label={props.label}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={percent}
      className="h-1 overflow-hidden rounded-full bg-muted"
      role="progressbar"
    >
      <div
        className="h-full rounded-full bg-foreground/75 motion-safe:transition-[width] motion-safe:duration-200"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
