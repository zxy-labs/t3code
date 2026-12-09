import type {
  AgentTeamSpecialty,
  AgentTeamThinkingLevel,
  TeamMemberRunStatus,
  TeamRunSnapshot,
} from "@t3tools/contracts";
import { msg } from "gt-react";

import type { MessageResolver } from "~/i18n/messages";
import type { TeamDraftIssue } from "./teamLayout.logic";

export function teamRunStatusLabel(
  status: TeamRunSnapshot["status"],
  resolve: MessageResolver,
): string {
  switch (status) {
    case "planning":
      return resolve(msg({ context: "team run status" })`Planning`);
    case "awaiting_approval":
      return resolve(msg({ context: "team run status" })`Awaiting approval`);
    case "running":
      return resolve(msg({ context: "team run status" })`Running`);
    case "completed":
      return resolve(msg({ context: "team run status" })`Completed`);
    case "failed":
      return resolve(msg({ context: "team run status" })`Failed`);
    case "cancelled":
      return resolve(msg({ context: "team run status" })`Cancelled`);
  }
}

export function teamMemberStatusLabel(
  status: TeamMemberRunStatus,
  resolve: MessageResolver,
): string {
  switch (status) {
    case "pending":
      return resolve(msg({ context: "team member run status" })`Pending`);
    case "blocked":
      return resolve(msg({ context: "team member run status" })`Blocked`);
    case "running":
      return resolve(msg({ context: "team member run status" })`Running`);
    case "waiting_approval":
      return resolve(msg({ context: "team member run status" })`Waiting for approval`);
    case "completed":
      return resolve(msg({ context: "team member run status" })`Completed`);
    case "failed":
      return resolve(msg({ context: "team member run status" })`Failed`);
    case "cancelled":
      return resolve(msg({ context: "team member run status" })`Cancelled`);
  }
}

export function thinkingLevelLabel(
  level: AgentTeamThinkingLevel,
  resolve: MessageResolver,
): string {
  switch (level) {
    case "off":
      return resolve(msg({ context: "model thinking level" })`Off`);
    case "minimal":
      return resolve(msg({ context: "model thinking level" })`Minimal`);
    case "low":
      return resolve(msg({ context: "model thinking level" })`Low`);
    case "medium":
      return resolve(msg({ context: "model thinking level" })`Medium`);
    case "high":
      return resolve(msg({ context: "model thinking level" })`High`);
    case "xhigh":
      return resolve(msg({ context: "model thinking level" })`Extra high`);
    case "max":
      return resolve(msg({ context: "model thinking level" })`Max`);
    case "auto":
      return resolve(msg({ context: "model thinking level" })`Auto`);
  }
}

export function specialtyLabel(specialty: AgentTeamSpecialty, resolve: MessageResolver): string {
  switch (specialty) {
    case "architecture":
      return resolve(msg({ context: "agent specialty" })`Architecture`);
    case "backend":
      return resolve(msg({ context: "agent specialty" })`Backend`);
    case "frontend":
      return resolve(msg({ context: "agent specialty" })`Frontend`);
    case "review":
      return resolve(msg({ context: "agent specialty" })`Review`);
    case "testing":
      return resolve(msg({ context: "agent specialty" })`Testing`);
    case "debugging":
      return resolve(msg({ context: "agent specialty" })`Debugging`);
    case "research":
      return resolve(msg({ context: "agent specialty" })`Research`);
    case "design":
      return resolve(msg({ context: "agent specialty" })`Design`);
    case "general":
      return resolve(msg({ context: "agent specialty" })`General`);
  }
}

export function teamDraftIssueLabel(issue: TeamDraftIssue, resolve: MessageResolver): string {
  switch (issue) {
    case "name":
      return resolve(msg`Give the team a name.`);
    case "slug":
      return resolve(msg`Use a slug of lowercase words separated by hyphens.`);
    case "members":
      return resolve(msg`Add at least one teammate.`);
    case "member":
      return resolve(msg`Every teammate needs a name and a role.`);
    case "duplicate":
      return resolve(msg`Each teammate needs a distinct id.`);
    case "invalid":
      return resolve(msg`This team is missing a required field.`);
  }
}
