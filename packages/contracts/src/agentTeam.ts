import * as Schema from "effect/Schema";

import {
  IsoDateTime,
  NonNegativeInt,
  ProjectId,
  ThreadId,
  TrimmedNonEmptyString,
} from "./baseSchemas.ts";
import { ProviderDriverKind, ProviderInstanceId } from "./providerInstance.ts";

const Id = TrimmedNonEmptyString.check(Schema.isMaxLength(200));
const Slug = TrimmedNonEmptyString.check(
  Schema.isPattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  Schema.isMaxLength(100),
);
const Objective = TrimmedNonEmptyString.check(Schema.isMaxLength(100_000));
const Prompt = TrimmedNonEmptyString.check(Schema.isMaxLength(112_000));
const Description = Schema.String.check(Schema.isMaxLength(10_000));
const Isolation = Schema.Literals(["shared", "worktree"]);
const ExecutionMode = Schema.Literals(["approval", "auto"]);

export const AgentTeamThinkingLevel = Schema.Literals([
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "auto",
]);
export type AgentTeamThinkingLevel = typeof AgentTeamThinkingLevel.Type;

export const AgentTeamSpecialty = Schema.Literals([
  "architecture",
  "backend",
  "frontend",
  "review",
  "testing",
  "debugging",
  "research",
  "design",
  "general",
]);
export type AgentTeamSpecialty = typeof AgentTeamSpecialty.Type;

export const AgentTeamMember = Schema.Struct({
  id: Id,
  name: Id,
  role: Id,
  specialty: AgentTeamSpecialty,
  description: Description,
  systemPrompt: Description,
  preferredDriverKind: Schema.optionalKey(ProviderDriverKind),
  preferredProviderInstanceId: Schema.optionalKey(ProviderInstanceId),
  preferredModel: Schema.optionalKey(Id),
  defaultThinkingLevel: AgentTeamThinkingLevel,
  workspaceIsolation: Isolation,
  enabled: Schema.Boolean,
});
export type AgentTeamMember = typeof AgentTeamMember.Type;

export const AgentTeamDraft = Schema.Struct({
  name: Id,
  slug: Slug,
  description: Description,
  executionMode: ExecutionMode,
  members: Schema.Array(AgentTeamMember).check(Schema.isMaxLength(32)),
});
export type AgentTeamDraft = typeof AgentTeamDraft.Type;

export const AgentTeamPatch = AgentTeamDraft.mapFields((fields) => ({
  name: Schema.optionalKey(fields.name),
  slug: Schema.optionalKey(fields.slug),
  description: Schema.optionalKey(fields.description),
  executionMode: Schema.optionalKey(fields.executionMode),
  members: Schema.optionalKey(fields.members),
}));
export type AgentTeamPatch = typeof AgentTeamPatch.Type;

export const AgentTeamDefinition = Schema.Struct({
  ...AgentTeamDraft.fields,
  id: Id,
  builtIn: Schema.Boolean,
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
});
export type AgentTeamDefinition = typeof AgentTeamDefinition.Type;

export const TeamSubtaskAssignment = Schema.Struct({
  subtaskId: Id,
  title: Id,
  prompt: Prompt,
  memberId: Id,
  memberName: Id,
  memberRole: Id,
  dependsOn: Schema.Array(Id),
  providerInstanceId: ProviderInstanceId,
  driverKind: ProviderDriverKind,
  model: Id,
  thinkingLevel: AgentTeamThinkingLevel,
  workspaceIsolation: Isolation,
  rationale: TrimmedNonEmptyString,
});
export type TeamSubtaskAssignment = typeof TeamSubtaskAssignment.Type;

export const TeamRoutingPlan = Schema.Struct({
  planId: Id,
  teamId: Id,
  objective: Objective,
  summary: TrimmedNonEmptyString,
  executionMode: ExecutionMode,
  assignments: Schema.Array(TeamSubtaskAssignment),
  routerSource: Schema.Literals(["heuristic", "llm"]),
  createdAt: IsoDateTime,
});
export type TeamRoutingPlan = typeof TeamRoutingPlan.Type;

export const TeamMemberRunStatus = Schema.Literals([
  "pending",
  "blocked",
  "running",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
]);
export type TeamMemberRunStatus = typeof TeamMemberRunStatus.Type;

export const TeamHandoffRecord = Schema.Struct({
  id: Id,
  fromSubtaskId: Id,
  toSubtaskId: Schema.optionalKey(Id),
  fromMemberName: Id,
  summary: Schema.String,
  artifacts: Schema.Array(Schema.String),
  createdAt: IsoDateTime,
});
export type TeamHandoffRecord = typeof TeamHandoffRecord.Type;

export const TeamMemberRunState = Schema.Struct({
  subtaskId: Id,
  memberId: Id,
  memberName: Id,
  memberRole: Id,
  title: Id,
  status: TeamMemberRunStatus,
  providerInstanceId: ProviderInstanceId,
  model: Id,
  thinkingLevel: AgentTeamThinkingLevel,
  workspaceIsolation: Isolation,
  childThreadId: Schema.optionalKey(ThreadId),
  startedAt: Schema.optionalKey(IsoDateTime),
  completedAt: Schema.optionalKey(IsoDateTime),
  summary: Schema.optionalKey(Schema.String),
  error: Schema.optionalKey(Schema.String),
  toolCallsCount: Schema.optionalKey(NonNegativeInt),
  dependsOn: Schema.Array(Id),
});
export type TeamMemberRunState = typeof TeamMemberRunState.Type;

export const TeamRunSnapshot = Schema.Struct({
  runId: Id,
  teamId: Id,
  teamName: Id,
  parentThreadId: Schema.optionalKey(ThreadId),
  projectId: Schema.optionalKey(ProjectId),
  cwd: TrimmedNonEmptyString,
  objective: Objective,
  status: Schema.Literals([
    "planning",
    "awaiting_approval",
    "running",
    "completed",
    "failed",
    "cancelled",
  ]),
  plan: TeamRoutingPlan,
  memberRuns: Schema.Array(TeamMemberRunState),
  handoffs: Schema.Array(TeamHandoffRecord),
  createdAt: IsoDateTime,
  updatedAt: IsoDateTime,
  completedAt: Schema.optionalKey(IsoDateTime),
});
export type TeamRunSnapshot = typeof TeamRunSnapshot.Type;

export const TeamRunInput = Schema.Struct({
  teamId: Schema.optionalKey(Id),
  explicitMemberId: Schema.optionalKey(Id),
  objective: Objective,
  cwd: Schema.optionalKey(TrimmedNonEmptyString),
  parentThreadId: Schema.optionalKey(ThreadId),
  projectId: Schema.optionalKey(ProjectId),
  executionMode: Schema.optionalKey(ExecutionMode),
});
export type TeamRunInput = typeof TeamRunInput.Type;

export const TeamAssignmentChanges = Schema.Struct({
  providerInstanceId: Schema.optionalKey(ProviderInstanceId),
  model: Schema.optionalKey(Id),
  thinkingLevel: Schema.optionalKey(AgentTeamThinkingLevel),
  prompt: Schema.optionalKey(Prompt),
});
export type TeamAssignmentChanges = typeof TeamAssignmentChanges.Type;

export const TeamAssignmentOverride = Schema.Struct({
  subtaskId: Id,
  ...TeamAssignmentChanges.fields,
});
export type TeamAssignmentOverride = typeof TeamAssignmentOverride.Type;

export const ExplicitTeamInvocation = Schema.Struct({
  kind: Schema.Literals(["team", "agent"]),
  target: Id,
  prompt: Objective,
});
export type ExplicitTeamInvocation = typeof ExplicitTeamInvocation.Type;
const isExplicitTeamInvocation = Schema.is(ExplicitTeamInvocation);

/** Match a leading mention. Quote display names that contain spaces. */
export function parseExplicitTeamInvocation(input: string): ExplicitTeamInvocation | undefined {
  const match = /^@(team|agent):(?:"([^"\r\n]+)"|'([^'\r\n]+)'|([^\s"']+))\s+([\s\S]+)$/iu.exec(
    input.trim(),
  );
  if (match === null) return undefined;
  const kind = match[1]?.toLowerCase();
  const target = (match[2] ?? match[3] ?? match[4])?.trim();
  const prompt = match[5]?.trim();
  const invocation = { kind, target, prompt };
  return isExplicitTeamInvocation(invocation) ? invocation : undefined;
}
