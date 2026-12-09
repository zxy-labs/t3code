import {
  isProviderAvailable,
  type ModelSelection,
  type ServerProvider,
  type ServerProviderModel,
} from "@t3tools/contracts";
import { randomUuidV4 } from "@t3tools/provider-core/server/randomUuid";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import type {
  AgentTeamDefinition,
  AgentTeamMember,
  AgentTeamSpecialty,
  AgentTeamThinkingLevel,
  TeamRoutingPlan,
  TeamSubtaskAssignment,
} from "../../../../packages/contracts/src/agentTeam.ts";

export class TeamRoutingError extends Schema.TaggedError<TeamRoutingError>()("TeamRoutingError", {
  reason: Schema.Literals([
    "no_enabled_members",
    "member_not_found",
    "no_available_model",
    "model_unavailable",
  ]),
}) {
  override get message() {
    switch (this.reason) {
      case "no_enabled_members":
        return "The team has no enabled members.";
      case "member_not_found":
        return "No enabled team member matches the requested specialist.";
      case "no_available_model":
        return "No enabled provider has an available model for this project.";
      case "model_unavailable":
        return "The selected provider or model is unavailable for this project.";
    }
  }
}

const signals = {
  architecture:
    /\b(architect(?:ure)?|plan|design system|migration|schema design)\b|架构|规划|迁移/iu,
  backend:
    /\b(back[ -]?end|server|api|database|effect|rpc|sql|postgres|auth)\b|后端|服务端|数据库/iu,
  frontend: /\b(front[ -]?end|ui|react|css|component|layout|page|forms?)\b|前端|界面|页面|布局/iu,
  review: /\b(review|audit|inspect)\b|审查|评审/iu,
  testing: /\b(tests?|testing|verif\w*|coverage|regression)\b|测试|验证/iu,
  debugging: /\b(debug\w*|diagnos\w*|crash|triage|investigate)\b|排查|调试|崩溃/iu,
  research: /\b(research|survey|compare|benchmark)\b|调研|研究/iu,
  design: /\b(mockup|prototype|interaction|wireframe|visual design)\b|原型|视觉设计|交互设计/iu,
} satisfies Partial<Record<AgentTeamSpecialty, RegExp>>;

const implementation =
  /\b(implement|build|create|add|fix|change|update|refactor|rewrite|ship|deliver|introduce)\b|实现|新增|构建|修复|修改|重构/iu;
const refactoring = /\b(refactor\w*|restructure|tech debt)\b|重构|技术债/iu;
const scopeComplex =
  /\b(complex|multi[ -]?step|redesign|migration|rewrite|large[ -]scale|end[ -]to[ -]end|across|distributed)\b|复杂|迁移|重写|端到端/iu;
const scopeSimple =
  /\b(typo|rename|copy edit|readme|documentation|docs|one[ -]line|wording|small|simple)\b|错别字|文档|简单|措辞/iu;
const directive =
  /^\s*(?:please\s+)?(review|audit|inspect|test|verify|debug|diagnose|investigate|research|compare|plan|architect|design)\b/iu;
const implementationAfter =
  /\b(?:then|and then|and)\s+(?:implement|build|add|fix|change|update|refactor|ship|deliver)\b|然后(?:实现|修改|修复)/iu;

function analyze(objective: string) {
  const detected = Object.entries(signals).flatMap(([specialty, pattern]) =>
    pattern.test(objective) ? [specialty as Exclude<AgentTeamSpecialty, "general">] : [],
  );
  const imperative = directive.exec(objective)?.[1]?.toLowerCase();
  const pureSpecialty =
    imperative && !implementationAfter.test(objective)
      ? imperative === "review" || imperative === "audit" || imperative === "inspect"
        ? "review"
        : imperative === "test" || imperative === "verify"
          ? "testing"
          : imperative === "debug" || imperative === "diagnose" || imperative === "investigate"
            ? "debugging"
            : imperative === "research" || imperative === "compare"
              ? "research"
              : imperative === "design" && detected.includes("frontend")
                ? "design"
                : "architecture"
      : undefined;
  const spansStack = detected.includes("frontend") && detected.includes("backend");
  const complexity =
    pureSpecialty === undefined && spansStack
      ? "multi-domain"
      : scopeComplex.test(objective) || objective.length > 600
        ? "complex"
        : scopeSimple.test(objective) && objective.length < 220
          ? "trivial"
          : "moderate";
  return { detected, pureSpecialty, complexity, refactor: refactoring.test(objective) } as const;
}

export function defaultTeamSlug(objective: string) {
  const { detected, pureSpecialty, refactor } = analyze(objective);
  if (refactor || pureSpecialty === "review" || pureSpecialty === "testing")
    return "refactor-review-squad";
  if (
    (detected.includes("frontend") && !detected.includes("backend")) ||
    pureSpecialty === "design"
  )
    return "rapid-ui-sprint";
  return "fullstack-squad";
}

export function matchingTeamMember(team: AgentTeamDefinition, target: string) {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[\s_/]+/gu, "-");
  const key = normalize(target);
  return team.members.find(
    (member) =>
      member.enabled &&
      [member.id, member.role, member.name].some((value) => normalize(value) === key),
  );
}

const levels = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/gu, "");
const levelAliases = new Map<string, AgentTeamThinkingLevel>(
  Object.entries({
    off: "off",
    none: "off",
    disabled: "off",
    minimal: "minimal",
    low: "low",
    fast: "low",
    medium: "medium",
    normal: "medium",
    balanced: "medium",
    high: "high",
    slow: "high",
    deep: "high",
    plan: "high",
    xhigh: "xhigh",
    extrahigh: "xhigh",
    veryhigh: "xhigh",
    max: "max",
    maximum: "max",
    auto: "auto",
    adaptive: "auto",
    default: "auto",
  } satisfies Record<string, AgentTeamThinkingLevel>),
);

export function resolveTeamThinking(model: ServerProviderModel, requested: AgentTeamThinkingLevel) {
  const descriptor =
    model.capabilities?.optionDescriptors?.find(
      (option) => option.type === "select" && option.role === "reasoning",
    ) ??
    model.capabilities?.optionDescriptors?.find(
      (option) =>
        option.role !== "mode" &&
        /^(reasoning(?:effort|level)?|effort|thinking(?:level)?|thoughtlevel)$/u.test(
          normalize(option.id),
        ),
    );
  if (descriptor?.type !== "select") return { level: "auto" as const };
  const choices = descriptor.options.flatMap((choice) => {
    const level =
      levelAliases.get(normalize(choice.id)) ?? levelAliases.get(normalize(choice.label));
    return level === undefined ? [] : [{ choice, level }];
  });
  const index = requested === "auto" ? -1 : levels.indexOf(requested);
  const best =
    choices.find(({ level }) => level === requested) ??
    (requested === "off" || requested === "auto"
      ? undefined
      : choices
          .filter(({ level }) => level !== "off" && level !== "auto")
          .sort(
            (left, right) =>
              Math.abs(levels.findIndex((level) => level === left.level) - index) -
              Math.abs(levels.findIndex((level) => level === right.level) - index),
          )[0]);
  return best === undefined
    ? { level: "auto" as const }
    : {
        level: best.level,
        option: { id: descriptor.id, value: best.choice.id },
      };
}

export function teamModelSelection(
  provider: ServerProvider,
  model: ServerProviderModel,
  thinkingLevel: AgentTeamThinkingLevel,
): ModelSelection {
  const { option } = resolveTeamThinking(model, thinkingLevel);
  return {
    instanceId: provider.instanceId,
    model: model.slug,
    ...(option === undefined ? {} : { options: [option] }),
  };
}

export function isRoutableProvider(provider: ServerProvider) {
  return (
    provider.enabled &&
    provider.installed &&
    isProviderAvailable(provider) &&
    (provider.status === "ready" || provider.status === "warning") &&
    provider.auth.status !== "unauthenticated"
  );
}

const reasoningModel =
  /(?:^|[^a-z0-9])(opus|pro|gpt[- ]?6(?:\.\d+)?[- ]?sol|reasoning|slow|plan|deepseek[- ]?r1)(?:$|[^a-z0-9])/iu;
const codingModel = /(?:^|[^a-z0-9])(sonnet|codex|coder|sol)(?:$|[^a-z0-9])/iu;
const fastModel = /(?:^|[^a-z0-9])(haiku|mini|nano|flash|luna|smol|fast|lite)(?:$|[^a-z0-9])/iu;

function preferredThinking(
  member: AgentTeamMember,
  complexity: ReturnType<typeof analyze>["complexity"],
) {
  if (member.defaultThinkingLevel === "off") return "off";
  if (complexity === "trivial") return "low";
  if (
    member.specialty === "architecture" ||
    member.specialty === "review" ||
    member.specialty === "design"
  ) {
    return member.defaultThinkingLevel === "auto" ? "high" : member.defaultThinkingLevel;
  }
  return member.defaultThinkingLevel !== "auto"
    ? member.defaultThinkingLevel
    : complexity === "complex"
      ? "high"
      : "medium";
}

function scoreModel(
  member: AgentTeamMember,
  provider: ServerProvider,
  model: ServerProviderModel,
  requested: AgentTeamThinkingLevel,
) {
  const label = `${model.slug} ${model.name}`;
  const priority = requested === "high" || requested === "xhigh" || requested === "max";
  const quick = requested === "low" || requested === "minimal" || requested === "off";
  return (
    (member.preferredProviderInstanceId === provider.instanceId ? 120 : 0) +
    (member.preferredDriverKind === provider.driver ? 50 : 0) +
    (member.preferredModel === model.slug || model.aliases?.includes(member.preferredModel ?? "")
      ? 90
      : 0) +
    (priority && reasoningModel.test(label) ? 24 : 0) +
    (quick && fastModel.test(label) ? 24 : 0) +
    (!quick && codingModel.test(label) ? 10 : 0) +
    (resolveTeamThinking(model, requested).option === undefined ? 0 : 8) +
    (model.isDefault ? 3 : 0) -
    (model.isLegacy ? 12 : 0) -
    (provider.status === "warning" ? 2 : 0)
  );
}

interface PlannedMember {
  readonly member: AgentTeamMember;
  readonly brief: string;
  readonly phase: "plan" | "implement" | "verify" | "review";
}

function planMembers(
  members: ReadonlyArray<AgentTeamMember>,
  team: AgentTeamDefinition,
  objective: string,
): ReadonlyArray<PlannedMember> {
  const { complexity, detected, pureSpecialty, refactor } = analyze(objective);
  const specialist = (specialty: AgentTeamSpecialty) =>
    members.find((member) => member.specialty === specialty);
  const primary = (specialty: AgentTeamSpecialty) =>
    specialist(specialty) ??
    (specialty === "testing" ? specialist("review") : undefined) ??
    (specialty === "research" || specialty === "design" ? specialist("architecture") : undefined) ??
    specialist("general") ??
    specialist("backend") ??
    specialist("frontend") ??
    members[0]!;
  const single = (specialty: AgentTeamSpecialty): ReadonlyArray<PlannedMember> => [
    {
      member: primary(specialty),
      brief: "Complete the requested task within your specialty.",
      phase: "implement",
    },
  ];
  if (pureSpecialty !== undefined) return single(pureSpecialty);
  const domains = detected.filter((domain) => domain === "backend" || domain === "frontend");
  const main = refactor ? "general" : (domains[0] ?? detected[0] ?? "general");
  if (complexity === "trivial") return single(main);
  if (domains.length === 0 && !implementation.test(objective) && detected.length > 0)
    return single(main);

  const result: PlannedMember[] = [];
  const add = (
    member: AgentTeamMember | undefined,
    phase: PlannedMember["phase"],
    brief: string,
  ) => {
    if (member !== undefined && !result.some((entry) => entry.member.id === member.id))
      result.push({ member, phase, brief });
  };
  const implementers =
    refactor || domains.length < 2 ? [primary(main)] : [...new Set(domains.map(primary))];
  const staged =
    complexity === "complex" ||
    complexity === "multi-domain" ||
    refactor ||
    team.id === "rapid-ui-sprint";
  const planner =
    main === "frontend"
      ? (specialist("design") ?? specialist("architecture"))
      : specialist("architecture");
  if (staged && planner !== undefined && !implementers.includes(planner)) {
    add(
      planner,
      "plan",
      "Inspect the workspace and define the implementation boundaries, acceptance criteria, and integration constraints.",
    );
  }
  for (const member of implementers) {
    const ownership =
      member.specialty === "backend"
        ? "Implement the server and contract portion."
        : member.specialty === "frontend"
          ? "Implement the interface and client portion."
          : "Implement the requested change.";
    add(member, "implement", ownership);
  }
  if (staged || detected.includes("testing"))
    add(
      specialist("testing"),
      "verify",
      "Verify the implementation and report reproducible failures or missing coverage.",
    );
  if (staged || detected.includes("review"))
    add(
      specialist("review"),
      "review",
      "Review the implementation and verification evidence for concrete regressions.",
    );
  return result;
}

export class TaskAutoRouter extends Context.Service<
  TaskAutoRouter,
  {
    readonly route: (input: {
      readonly objective: string;
      readonly team: AgentTeamDefinition;
      readonly availableProviders: ReadonlyArray<ServerProvider>;
      readonly explicitMemberId?: string;
      readonly projectCwd: string;
      readonly canCreateWorktrees?: boolean;
    }) => Effect.Effect<TeamRoutingPlan, TeamRoutingError>;
  }
>()("t3/teams/TaskAutoRouter") {}

const route = Effect.fn("TaskAutoRouter.route")(function* (
  input: Parameters<TaskAutoRouter["Service"]["route"]>[0],
) {
  const { objective, team, explicitMemberId } = input;
  const members = team.members.filter((member) => member.enabled);
  if (members.length === 0) return yield* new TeamRoutingError({ reason: "no_enabled_members" });
  const explicit =
    explicitMemberId === undefined ? undefined : matchingTeamMember(team, explicitMemberId);
  if (explicitMemberId !== undefined && explicit === undefined)
    return yield* new TeamRoutingError({ reason: "member_not_found" });
  const catalog = input.availableProviders
    .filter(isRoutableProvider)
    .flatMap((provider) => provider.models.map((model) => ({ provider, model })));
  if (catalog.length === 0) return yield* new TeamRoutingError({ reason: "no_available_model" });
  const { complexity } = analyze(objective);
  const planned =
    explicit === undefined
      ? planMembers(members, team, objective)
      : [
          {
            member: explicit,
            brief: "Complete the requested task as the explicitly selected specialist.",
            phase: "implement" as const,
          },
        ];
  const ids = new Map(
    yield* Effect.forEach(planned, ({ member }) =>
      Effect.map(randomUuidV4, (id) => [member.id, id] as const),
    ),
  );
  const parallelImplementers = planned.filter(({ phase }) => phase === "implement").length > 1;
  const assignments = planned.map(({ member, brief, phase }, index): TeamSubtaskAssignment => {
    const requested = preferredThinking(member, complexity);
    const selected = catalog.reduce((best, candidate) =>
      scoreModel(member, candidate.provider, candidate.model, requested) >
      scoreModel(member, best.provider, best.model, requested)
        ? candidate
        : best,
    );
    const { provider, model } = selected;
    const thinking = resolveTeamThinking(model, requested);
    const prerequisites = planned
      .slice(0, index)
      .filter(
        (previous) =>
          phase === "review" ||
          (phase === "verify" && previous.phase !== "verify") ||
          (phase === "implement" && previous.phase === "plan"),
      );
    const matchesPreference =
      member.preferredProviderInstanceId === provider.instanceId ||
      member.preferredDriverKind === provider.driver ||
      member.preferredModel === model.slug;
    const modelReason = matchesPreference
      ? "matches a member preference"
      : requested === "high" && reasoningModel.test(`${model.slug} ${model.name}`)
        ? "matches the reasoning demands"
        : requested === "low" && fastModel.test(`${model.slug} ${model.name}`)
          ? "fits a short, focused task"
          : "fits the task and is available in the project catalog";
    const reasoning =
      thinking.option === undefined
        ? "uses the provider's default thinking"
        : `offers ${thinking.level} thinking via ${thinking.option.id}`;
    return {
      subtaskId: ids.get(member.id)!,
      title: member.name,
      prompt: [member.systemPrompt, brief, `Objective\n${objective}`].filter(Boolean).join("\n\n"),
      memberId: member.id,
      memberName: member.name,
      memberRole: member.role,
      dependsOn: prerequisites.map((entry) => ids.get(entry.member.id)!),
      providerInstanceId: provider.instanceId,
      driverKind: provider.driver,
      model: model.slug,
      thinkingLevel: thinking.level,
      workspaceIsolation:
        input.canCreateWorktrees === false
          ? "shared"
          : phase === "implement" && parallelImplementers
            ? "worktree"
            : member.workspaceIsolation,
      rationale: `${member.name} ${explicit ? "was explicitly selected" : `covers ${member.specialty} for a ${complexity} task`}. ${model.name} on ${provider.displayName ?? provider.driver} ${modelReason} and ${reasoning}.`,
    };
  });
  return {
    planId: yield* randomUuidV4,
    teamId: team.id,
    objective,
    summary: `${complexity[0]!.toUpperCase()}${complexity.slice(1)} task assigned to ${assignments.map((item) => item.memberName).join(", ")}.`,
    executionMode: team.executionMode,
    assignments,
    routerSource: "heuristic" as const,
    createdAt: DateTime.formatIso(yield* DateTime.now),
  };
});

export const layer = Layer.succeed(TaskAutoRouter, TaskAutoRouter.of({ route }));
