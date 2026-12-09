import {
  type AgentTeamDefinition,
  type ExplicitTeamInvocation,
  type AgentTeamDraft,
  type AgentTeamMember,
  type AgentTeamSpecialty,
  type AgentTeamThinkingLevel,
  AgentTeamDraft as AgentTeamDraftSchema,
  ProviderInstanceId,
  type TeamAssignmentOverride,
  type TeamMemberRunState,
  type TeamMemberRunStatus,
  type TeamRoutingPlan,
  type TeamRunSnapshot,
  type ServerProvider,
  type TeamSubtaskAssignment,
} from "@t3tools/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { formatDuration } from "@t3tools/shared/orchestrationTiming";

const isTeamDraft = Schema.is(AgentTeamDraftSchema);
const isProviderInstanceId = Schema.is(ProviderInstanceId);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

export const TEAM_THINKING_LEVELS = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
  "auto",
] as const satisfies readonly AgentTeamThinkingLevel[];

export const TEAM_SPECIALTIES = [
  "architecture",
  "backend",
  "frontend",
  "review",
  "testing",
  "debugging",
  "research",
  "design",
  "general",
] as const satisfies readonly AgentTeamSpecialty[];

export const TEAM_MEMBER_STATUSES = [
  "pending",
  "blocked",
  "running",
  "waiting_approval",
  "completed",
  "failed",
  "cancelled",
] as const satisfies readonly TeamMemberRunStatus[];

export type TeamDraftIssue = "name" | "slug" | "members" | "member" | "duplicate" | "invalid";

export interface ExecutionStage<T> {
  readonly stage: number;
  readonly members: readonly T[];
}

export interface TeamRunProgress {
  readonly total: number;
  readonly completed: number;
  readonly percent: number;
  readonly counts: Readonly<Record<TeamMemberRunStatus, number>>;
}

export interface ExplicitInvocationQuery {
  readonly kind: "team" | "agent";
  readonly filter: string;
  readonly start: number;
  readonly token: string;
}

export interface InvokeSuggestion {
  readonly kind: "team" | "agent";
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly insert: string;
}

interface DependencyNode {
  readonly subtaskId: string;
  readonly dependsOn: readonly string[];
}

const INVOCATION = /(?:^|\s)(@(team|agent):(?:"([^"\r\n]*)|'([^'\r\n]*)|([^\s"']*)))$/iu;
const SUGGESTION_LIMIT = 12;

function isOneOf<const T extends string>(value: string | null, options: readonly T[]): value is T {
  return value !== null && options.some((option) => option === value);
}

export function brandedProviderInstanceId(value: string) {
  return isProviderInstanceId(value) ? value : null;
}

export function isTeamThinkingLevel(value: string | null): value is AgentTeamThinkingLevel {
  return isOneOf(value, TEAM_THINKING_LEVELS);
}

export function isTeamSpecialty(value: string | null): value is AgentTeamSpecialty {
  return isOneOf(value, TEAM_SPECIALTIES);
}

export function isTeamExecutionMode(
  value: string | null,
): value is AgentTeamDraft["executionMode"] {
  return value === "approval" || value === "auto";
}

export function isTeamIsolation(
  value: string | null,
): value is AgentTeamMember["workspaceIsolation"] {
  return value === "shared" || value === "worktree";
}

export function isTerminalTeamRun(status: TeamRunSnapshot["status"]): boolean {
  return status === "completed" || status === "failed" || status === "cancelled";
}

export function canCancelMember(status: TeamMemberRunStatus): boolean {
  return (
    status === "pending" ||
    status === "blocked" ||
    status === "running" ||
    status === "waiting_approval"
  );
}

export function canReassignMember(status: TeamMemberRunStatus): boolean {
  return status === "failed" || status === "cancelled";
}

export function slugifyTeamName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 100)
    .replace(/-+$/gu, "");
  return SLUG.test(slug) ? slug : "";
}

export function emptyTeamMember(newId: () => string): AgentTeamMember {
  return {
    id: newId(),
    name: "",
    role: "",
    specialty: "general",
    description: "",
    systemPrompt: "",
    defaultThinkingLevel: "medium",
    workspaceIsolation: "shared",
    enabled: true,
  };
}

export function emptyTeamDraft(newId: () => string): AgentTeamDraft {
  return {
    name: "",
    slug: "",
    description: "",
    executionMode: "approval",
    members: [emptyTeamMember(newId)],
  };
}

export function teamToDraft(team: AgentTeamDefinition): AgentTeamDraft {
  return {
    name: team.name,
    slug: team.slug,
    description: team.description,
    executionMode: team.executionMode,
    members: team.members.map((member) => ({ ...member })),
  };
}

export function cloneTeamDraft(team: AgentTeamDefinition, newId: () => string): AgentTeamDraft {
  const base = slugifyTeamName(team.slug) || "team";
  const suffix = "-copy";
  const slug = `${base.slice(0, Math.max(1, 100 - suffix.length)).replace(/-+$/gu, "")}${suffix}`;
  const name = `${team.name} copy`.trim().slice(0, 200).trim();
  return {
    name: name.length > 0 ? name : team.name,
    slug: SLUG.test(slug) ? slug : "team-copy",
    description: team.description,
    executionMode: team.executionMode,
    members: team.members.map((member) => ({ ...member, id: newId() })),
  };
}

function memberForDraft(member: AgentTeamMember): AgentTeamMember {
  const preferred = {
    ...(member.preferredDriverKind === undefined
      ? {}
      : { preferredDriverKind: member.preferredDriverKind }),
    ...(member.preferredProviderInstanceId === undefined
      ? {}
      : { preferredProviderInstanceId: member.preferredProviderInstanceId }),
    ...(member.preferredModel === undefined || member.preferredModel.trim().length === 0
      ? {}
      : { preferredModel: member.preferredModel.trim() }),
  };
  return {
    id: member.id.trim(),
    name: member.name.trim(),
    role: member.role.trim(),
    specialty: member.specialty,
    description: member.description.trim(),
    systemPrompt: member.systemPrompt.trim(),
    defaultThinkingLevel: member.defaultThinkingLevel,
    workspaceIsolation: member.workspaceIsolation,
    enabled: member.enabled,
    ...preferred,
  };
}

export function normalizeTeamDraft(draft: AgentTeamDraft): AgentTeamDraft {
  return {
    name: draft.name.trim(),
    slug: draft.slug.trim(),
    description: draft.description.trim(),
    executionMode: draft.executionMode,
    members: draft.members.map(memberForDraft),
  };
}

export function teamDraftIssue(draft: AgentTeamDraft): TeamDraftIssue | null {
  if (draft.name.trim().length === 0) return "name";
  if (!SLUG.test(draft.slug) || draft.slug.length > 100) return "slug";
  if (draft.members.length === 0) return "members";
  const ids = new Set<string>();
  for (const member of draft.members) {
    if (member.name.trim().length === 0 || member.role.trim().length === 0) return "member";
    if (ids.has(member.id)) return "duplicate";
    ids.add(member.id);
  }
  return isTeamDraft(draft) ? null : "invalid";
}

/** Stages follow dependsOn. A cycle is kept together after every acyclic stage. */
export function executionStages<T extends DependencyNode>(
  members: readonly T[],
): readonly ExecutionStage<T>[] {
  const byId = new Map(members.map((member) => [member.subtaskId, member]));
  const indegree = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const member of members) {
    const dependencies = [
      ...new Set(member.dependsOn.filter((id) => id !== member.subtaskId && byId.has(id))),
    ];
    indegree.set(member.subtaskId, dependencies.length);
    for (const dependency of dependencies) {
      const next = dependents.get(dependency) ?? [];
      next.push(member.subtaskId);
      dependents.set(dependency, next);
    }
  }

  const seen = new Set<string>();
  const stages: T[][] = [];
  let ready = members
    .filter((member) => (indegree.get(member.subtaskId) ?? 0) === 0)
    .map((member) => member.subtaskId);
  while (ready.length > 0) {
    const stage: T[] = [];
    const following: string[] = [];
    for (const id of ready) {
      if (seen.has(id)) continue;
      seen.add(id);
      const member = byId.get(id);
      if (member) stage.push(member);
      for (const next of dependents.get(id) ?? []) {
        const left = (indegree.get(next) ?? 1) - 1;
        indegree.set(next, left);
        if (left === 0) following.push(next);
      }
    }
    if (stage.length > 0) stages.push(stage);
    ready = following;
  }

  const cyclic = members.filter((member) => !seen.has(member.subtaskId));
  if (cyclic.length > 0) stages.push(cyclic);
  return stages.map((stage, index) => ({ stage: index + 1, members: stage }));
}

export function teamRunProgress(
  members: readonly Pick<TeamMemberRunState, "status">[],
): TeamRunProgress {
  const counts: Record<TeamMemberRunStatus, number> = {
    pending: 0,
    blocked: 0,
    running: 0,
    waiting_approval: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const member of members) counts[member.status] += 1;
  const total = members.length;
  const completed = counts.completed;
  return {
    total,
    completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    counts,
  };
}

export function sortTeamRuns(runs: readonly TeamRunSnapshot[]): readonly TeamRunSnapshot[] {
  return [...runs].sort((left, right) => {
    if (left.updatedAt === right.updatedAt) return right.runId < left.runId ? -1 : 1;
    return left.updatedAt < right.updatedAt ? 1 : -1;
  });
}

export function mergeTeamRuns(
  current: readonly TeamRunSnapshot[],
  incoming: readonly TeamRunSnapshot[],
): readonly TeamRunSnapshot[] {
  const byId = new Map(current.map((run) => [run.runId, run]));
  for (const run of incoming) {
    const existing = byId.get(run.runId);
    if (existing === undefined || existing.updatedAt <= run.updatedAt) byId.set(run.runId, run);
  }
  return sortTeamRuns([...byId.values()]);
}

export function memberElapsedLabel(
  member: Pick<TeamMemberRunState, "startedAt" | "completedAt" | "status">,
  nowMs: number,
): string | null {
  if (member.startedAt === undefined) return null;
  const start = Date.parse(member.startedAt);
  if (!Number.isFinite(start)) return null;
  const live = member.status === "running" || member.status === "waiting_approval";
  const end = live
    ? nowMs
    : member.completedAt === undefined
      ? null
      : Date.parse(member.completedAt);
  if (end === null || !Number.isFinite(end)) return null;
  return formatDuration(Math.max(0, end - start));
}

export function dependencyLabel(
  member: Pick<TeamMemberRunState, "dependsOn">,
  members: readonly Pick<TeamMemberRunState, "subtaskId" | "memberName">[],
): string {
  return member.dependsOn
    .map((id) => members.find((candidate) => candidate.subtaskId === id)?.memberName ?? id)
    .join(", ");
}

export function formatMention(kind: "team" | "agent", target: string): string {
  const body = /[\s"']/u.test(target) ? `"${target.replaceAll('"', "")}"` : target;
  return `@${kind}:${body} `;
}

export function findExplicitInvocationQuery(text: string): ExplicitInvocationQuery | null {
  const match = INVOCATION.exec(text);
  const token = match?.[1];
  const kind = match?.[2]?.toLowerCase();
  if (match === null || token === undefined || (kind !== "team" && kind !== "agent")) return null;
  const filter = match[3] ?? match[4] ?? match[5] ?? "";
  const leading = match[0].startsWith("@") ? 0 : match[0].length - token.length;
  return { kind, filter, start: match.index + leading, token };
}

function matchesFilter(filter: string, values: readonly string[]): boolean {
  const needle = filter.trim().toLowerCase();
  if (needle.length === 0) return true;
  return values.some((value) => value.toLowerCase().includes(needle));
}

function sharedAgentRoles(teams: readonly AgentTeamDefinition[]) {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const team of teams) {
    for (const member of team.members) {
      if (!member.enabled) continue;
      const role = member.role.toLowerCase();
      if (seen.has(role)) shared.add(role);
      seen.add(role);
    }
  }
  return shared;
}

export function explicitInvocationSuggestions(
  text: string,
  teams: readonly AgentTeamDefinition[],
): {
  readonly query: ExplicitInvocationQuery;
  readonly suggestions: readonly InvokeSuggestion[];
} | null {
  const query = findExplicitInvocationQuery(text);
  if (query === null) return null;
  const sharedRoles = query.kind === "agent" ? sharedAgentRoles(teams) : null;
  const suggestions =
    query.kind === "team"
      ? teams
          .filter((team) => matchesFilter(query.filter, [team.slug, team.name]))
          .slice(0, SUGGESTION_LIMIT)
          .map((team): InvokeSuggestion => ({
            kind: "team",
            id: team.id,
            label: team.name,
            detail: team.slug,
            insert: formatMention("team", team.slug),
          }))
      : teams
          .flatMap((team) =>
            team.members
              .filter(
                (member) =>
                  member.enabled &&
                  matchesFilter(query.filter, [member.role, member.name, member.id]),
              )
              .map((member): InvokeSuggestion => ({
                kind: "agent",
                id: `${team.id}:${member.id}`,
                label: member.name,
                detail: `${member.role} · ${team.name}`,
                insert: formatMention(
                  "agent",
                  sharedRoles?.has(member.role.toLowerCase()) ? member.id : member.role,
                ),
              })),
          )
          .slice(0, SUGGESTION_LIMIT);
  return { query, suggestions };
}

export function resolveInvocationTarget(
  invocation: ExplicitTeamInvocation,
  teams: readonly AgentTeamDefinition[],
) {
  const normalize = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[\s_/]+/gu, "-");
  const target = normalize(invocation.target);
  for (const team of teams) {
    if (invocation.kind === "team") {
      if ([team.slug, team.name, team.id].some((value) => normalize(value) === target))
        return { teamId: team.id };
    } else {
      const member = team.members.find(
        (item) =>
          item.enabled &&
          [item.id, item.name, item.role].some((value) => normalize(value) === target),
      );
      if (member) return { teamId: team.id, explicitMemberId: member.id };
    }
  }
  return null;
}

export function applyExplicitInvocation(
  text: string,
  query: ExplicitInvocationQuery,
  suggestion: InvokeSuggestion,
): string {
  return `${text.slice(0, query.start)}${suggestion.insert}${text.slice(query.start + query.token.length)}`;
}

export interface AssignmentEditorDraft {
  readonly subtaskId: string;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly thinkingLevel: AgentTeamThinkingLevel;
  readonly prompt: string;
}

export function assignmentEditorDraft(assignment: TeamSubtaskAssignment): AssignmentEditorDraft {
  return {
    subtaskId: assignment.subtaskId,
    providerInstanceId: assignment.providerInstanceId,
    model: assignment.model,
    thinkingLevel: assignment.thinkingLevel,
    prompt: assignment.prompt,
  };
}

export function assignmentOverrides(
  plan: TeamRoutingPlan,
  drafts: readonly AssignmentEditorDraft[],
): readonly TeamAssignmentOverride[] {
  const byId = new Map(drafts.map((draft) => [draft.subtaskId, draft]));
  const overrides: TeamAssignmentOverride[] = [];
  for (const assignment of plan.assignments) {
    const draft = byId.get(assignment.subtaskId);
    if (draft === undefined) continue;
    const prompt = draft.prompt.trim();
    const model = draft.model.trim();
    const nextProvider = brandedProviderInstanceId(draft.providerInstanceId.trim());
    const providerPatch =
      nextProvider !== null && nextProvider !== assignment.providerInstanceId
        ? { providerInstanceId: nextProvider }
        : null;
    const modelChanged = model.length > 0 && model !== assignment.model;
    const thinkingChanged = draft.thinkingLevel !== assignment.thinkingLevel;
    const promptChanged = prompt.length > 0 && prompt !== assignment.prompt;
    if (providerPatch === null && !modelChanged && !thinkingChanged && !promptChanged) continue;
    const override = {
      subtaskId: assignment.subtaskId,
      ...(modelChanged ? { model } : {}),
      ...(thinkingChanged ? { thinkingLevel: draft.thinkingLevel } : {}),
      ...(promptChanged ? { prompt } : {}),
    };
    overrides.push(providerPatch === null ? override : { ...override, ...providerPatch });
  }
  return overrides;
}

export interface TeamModelOption {
  readonly value: string;
  readonly providerInstanceId: string;
  readonly model: string;
  readonly caption: string;
}

const decodeModelKey = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Tuple([Schema.String, Schema.String])),
);

export function teamModelOptions(
  providers: readonly Pick<
    ServerProvider,
    "instanceId" | "driver" | "displayName" | "models" | "enabled" | "installed"
  >[],
  current: { readonly providerInstanceId: string; readonly model: string } | null,
): readonly TeamModelOption[] {
  const options: TeamModelOption[] = [];
  for (const provider of providers) {
    if (!provider.enabled || !provider.installed) continue;
    const providerName = provider.displayName ?? provider.driver;
    for (const model of provider.models) {
      options.push({
        value: JSON.stringify([provider.instanceId, model.slug]),
        providerInstanceId: provider.instanceId,
        model: model.slug,
        caption: `${providerName} · ${model.name}`,
      });
    }
  }
  if (
    current !== null &&
    current.model.length > 0 &&
    current.providerInstanceId.length > 0 &&
    !options.some(
      (option) =>
        option.providerInstanceId === current.providerInstanceId && option.model === current.model,
    )
  ) {
    options.unshift({
      value: JSON.stringify([current.providerInstanceId, current.model]),
      providerInstanceId: current.providerInstanceId,
      model: current.model,
      caption: `${current.providerInstanceId} · ${current.model}`,
    });
  }
  return options;
}

export function parseTeamModelOption(
  value: string | null,
): { readonly providerInstanceId: string; readonly model: string } | null {
  if (value === null) return null;
  const decoded = decodeModelKey(value);
  if (Option.isNone(decoded)) return null;
  const [providerInstanceId, model] = decoded.value;
  if (providerInstanceId.length === 0 || model.length === 0) return null;
  return { providerInstanceId, model };
}
