import type {
  AgentTeamDefinition,
  AgentTeamMember,
  AgentTeamSpecialty,
  AgentTeamThinkingLevel,
} from "../../../../packages/contracts/src/agentTeam.ts";

const createdAt = "2026-12-09T00:00:00.000Z";

function member(
  role: string,
  name: string,
  specialty: AgentTeamSpecialty,
  description: string,
  systemPrompt: string,
  thinking: AgentTeamThinkingLevel,
  workspaceIsolation: AgentTeamMember["workspaceIsolation"] = "shared",
): AgentTeamMember {
  return {
    id: role,
    role,
    name,
    specialty,
    description,
    systemPrompt,
    defaultThinkingLevel: thinking,
    workspaceIsolation,
    enabled: true,
  };
}

function team(
  slug: string,
  name: string,
  description: string,
  members: ReadonlyArray<AgentTeamMember>,
): AgentTeamDefinition {
  return {
    id: slug,
    slug,
    name,
    description,
    members,
    builtIn: true,
    executionMode: "approval",
    createdAt,
    updatedAt: createdAt,
  };
}

export const builtInTeams: ReadonlyArray<AgentTeamDefinition> = [
  team(
    "fullstack-squad",
    "Fullstack Squad",
    "Plan and deliver changes that span the server and the interface.",
    [
      member(
        "architect",
        "Architect",
        "architecture",
        "Defines boundaries and integration contracts.",
        "Inspect existing interfaces. Provide a minimal implementation plan, ownership boundaries, compatibility constraints, and acceptance criteria. Leave files unchanged.",
        "high",
      ),
      member(
        "backend-engineer",
        "Backend Engineer",
        "backend",
        "Implements server behavior and shared contracts.",
        "Own server and contract changes. Keep existing callers working and verify error paths. Report changed interfaces, files, and test evidence.",
        "medium",
      ),
      member(
        "frontend-engineer",
        "Frontend/UI Engineer",
        "frontend",
        "Implements and verifies the user-facing flow.",
        "Own client and UI changes. Follow existing primitives and the agreed server contract. Cover loading, error, and keyboard behavior. Report files and verification.",
        "medium",
      ),
      member(
        "code-reviewer",
        "Code Reviewer",
        "review",
        "Looks for regressions and gaps in the delivered change.",
        "Inspect the implementation and verification evidence. Report actionable findings in severity order with file references. Leave implementation files unchanged.",
        "high",
      ),
    ],
  ),
  team(
    "refactor-review-squad",
    "Refactor & Review Squad",
    "Change code structure while preserving observable behavior.",
    [
      member(
        "planner",
        "Architect/Planner",
        "architecture",
        "Identifies invariants and safe refactoring seams.",
        "Trace callers and side effects. Identify the behavior that must stay stable, then propose the smallest refactoring sequence. Leave files unchanged.",
        "high",
      ),
      member(
        "refactor-specialist",
        "Refactor Specialist",
        "general",
        "Makes focused structural improvements.",
        "Implement the agreed refactor and preserve public behavior. Remove obsolete indirection only after tracing callers. Report changed files and unresolved risks.",
        "medium",
      ),
      member(
        "verification-engineer",
        "Test & Verification Engineer",
        "testing",
        "Verifies preserved behavior and edge cases.",
        "Run focused regression checks against the implementation. Add only tests within the assigned scope, and report commands, outcomes, and gaps.",
        "medium",
      ),
      member(
        "strict-reviewer",
        "Strict Reviewer",
        "review",
        "Checks behavior, compatibility, and maintainability.",
        "Review the resulting patch and test evidence. Report concrete regressions with references and clearly distinguish observed failures from risks. Leave files unchanged.",
        "high",
      ),
    ],
  ),
  team(
    "rapid-ui-sprint",
    "Rapid UI Sprint",
    "Take a focused UI change from design through verification.",
    [
      member(
        "design-architect",
        "Design Architect",
        "design",
        "Defines layout, interaction, and responsive behavior.",
        "Inspect the current flow and design system. Specify the minimum layout, hierarchy, accessibility, and responsive requirements. Leave implementation files unchanged.",
        "high",
      ),
      member(
        "ui-engineer",
        "UI Engineer",
        "frontend",
        "Builds the interface using the project's primitives.",
        "Implement the agreed UI with existing primitives, keeping navigation, keyboard behavior, and translated text in mind. Report where to try it and what you verified.",
        "medium",
      ),
      member(
        "qa-verifier",
        "QA Verifier",
        "testing",
        "Exercises the interface and reports reproducible issues.",
        "Verify the actual interaction at representative sizes, using keyboard and pointer paths where applicable. Report reproducible issues and any environment limits. Leave implementation files unchanged.",
        "low",
      ),
    ],
  ),
];
