import type { TeamMemberRunStatus, TeamRunSnapshot } from "@t3tools/contracts";
import { useMessages } from "gt-react";
import type { ReactNode } from "react";

import { Badge } from "~/components/ui/badge";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { teamMemberStatusLabel, teamRunStatusLabel } from "./teamLabels";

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

function memberStatusVariant(
  status: TeamMemberRunStatus,
): "success" | "error" | "info" | "warning" | "outline" | "secondary" {
  switch (status) {
    case "completed":
      return "success";
    case "failed":
      return "error";
    case "running":
      return "info";
    case "waiting_approval":
    case "blocked":
      return "warning";
    case "cancelled":
      return "outline";
    case "pending":
      return "secondary";
  }
}

function runStatusVariant(
  status: TeamRunSnapshot["status"],
): "success" | "error" | "info" | "warning" | "outline" | "secondary" {
  switch (status) {
    case "completed":
      return "success";
    case "failed":
      return "error";
    case "running":
      return "info";
    case "awaiting_approval":
    case "planning":
      return "warning";
    case "cancelled":
      return "outline";
  }
}

export function TeamMemberStatusBadge(props: { readonly status: TeamMemberRunStatus }) {
  const resolve = useMessages();
  return (
    <Badge size="sm" variant={memberStatusVariant(props.status)}>
      {teamMemberStatusLabel(props.status, resolve)}
    </Badge>
  );
}

export function TeamRunStatusBadge(props: { readonly status: TeamRunSnapshot["status"] }) {
  const resolve = useMessages();
  return (
    <Badge size="sm" variant={runStatusVariant(props.status)}>
      {teamRunStatusLabel(props.status, resolve)}
    </Badge>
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
      className="h-1.5 overflow-hidden rounded-full bg-muted"
      role="progressbar"
    >
      <div className="h-full bg-primary" style={{ width: `${percent}%` }} />
    </div>
  );
}
