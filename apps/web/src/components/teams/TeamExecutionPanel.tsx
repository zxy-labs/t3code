import type {
  EnvironmentId,
  ProjectId,
  ServerProvider,
  TeamAssignmentChanges,
  TeamMemberRunState,
  ThreadId,
} from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { ScrollArea } from "~/components/ui/scroll-area";
import { Textarea } from "~/components/ui/textarea";
import { useNowSecond } from "~/hooks/useNowSecond";
import { TeamExplicitInvokeMenu } from "./TeamExplicitInvokeMenu";
import { TeamManagerDialog } from "./TeamManagerDialog";
import { TeamRoutingPlanCard } from "./TeamRoutingPlanCard";
import {
  TeamChoiceSelect,
  TeamField,
  TeamMemberStatusBadge,
  TeamProgressBar,
  TeamRunStatusBadge,
} from "./teamFields";
import { thinkingLevelLabel } from "./teamLabels";
import {
  TEAM_THINKING_LEVELS,
  applyExplicitInvocation,
  brandedProviderInstanceId,
  canCancelMember,
  canReassignMember,
  dependencyLabel,
  executionStages,
  explicitInvocationSuggestions,
  isTeamThinkingLevel,
  memberElapsedLabel,
  parseTeamModelOption,
  teamModelOptions,
  teamRunProgress,
} from "./teamLayout.logic";
import { useAgentTeams, type AgentTeamsController } from "./useAgentTeams";

export interface TeamExecutionPanelProps {
  readonly environmentId: EnvironmentId | null;
  readonly providers: readonly ServerProvider[];
  readonly parentThreadId?: ThreadId;
  readonly projectId?: ProjectId;
  readonly cwd?: string;
  readonly controller?: AgentTeamsController;
  readonly onOpenChildThread: (threadId: ThreadId) => void;
}

export function TeamExecutionPanel(props: TeamExecutionPanelProps) {
  return props.controller ? (
    <TeamPanelContent {...props} controller={props.controller} />
  ) : (
    <StandaloneTeamPanel {...props} />
  );
}

function StandaloneTeamPanel(props: TeamExecutionPanelProps) {
  const controller = useAgentTeams({
    environmentId: props.environmentId,
    threadId: props.parentThreadId,
  });
  return <TeamPanelContent {...props} controller={controller} />;
}

function TeamPanelContent(props: TeamExecutionPanelProps & { controller: AgentTeamsController }) {
  const { controller } = props;
  const gt = useGT();
  const resolve = useMessages();
  const nowMs = useNowSecond();
  const [objective, setObjective] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [menuHiddenFor, setMenuHiddenFor] = useState<string | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [reassignId, setReassignId] = useState<string | null>(null);
  const [reassignModel, setReassignModel] = useState("");
  const [reassignThinking, setReassignThinking] =
    useState<(typeof TEAM_THINKING_LEVELS)[number]>("medium");
  const selectedTeamId = controller.teams.some((team) => team.id === teamId) ? teamId : null;
  const run = controller.activeRun;
  const stages = executionStages(run?.memberRuns ?? []);
  const progress = teamRunProgress(run?.memberRuns ?? []);
  const menuText = menuHiddenFor === objective ? "" : objective;

  const start = () => {
    const text = objective.trim();
    if (text.length === 0 || controller.busy || !controller.connected) return;
    void controller.launch({
      objective: text,
      ...(selectedTeamId === null ? {} : { teamId: selectedTeamId }),
      ...(props.parentThreadId === undefined ? {} : { parentThreadId: props.parentThreadId }),
      ...(props.projectId === undefined ? {} : { projectId: props.projectId }),
      ...(props.cwd === undefined || props.cwd.length === 0 ? {} : { cwd: props.cwd }),
    });
  };

  const reassign = (member: TeamMemberRunState) => {
    if (run === null) return;
    const parsed = parseTeamModelOption(reassignModel);
    if (parsed === null) return;
    const providerInstanceId = brandedProviderInstanceId(parsed.providerInstanceId);
    if (providerInstanceId === null) return;
    const changes: TeamAssignmentChanges = {
      providerInstanceId,
      model: parsed.model,
      thinkingLevel: reassignThinking,
    };
    void controller.reassignSubtask(run.runId, member.subtaskId, changes).then((next) => {
      if (next) setReassignId(null);
    });
  };

  return (
    <section
      aria-label={gt`Agent team`}
      className="flex h-full min-h-0 flex-col bg-background text-foreground"
      data-slot="team-execution-panel"
    >
      <header className="relative z-10 flex flex-col gap-2.5 border-b border-border/70 bg-card p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1">
            <TeamChoiceSelect
              label={gt`Team`}
              options={[
                { value: "auto", caption: gt`Auto-route` },
                ...controller.teams.map((team) => ({ value: team.id, caption: team.name })),
              ]}
              value={selectedTeamId ?? "auto"}
              onChange={(value) => setTeamId(value === "auto" ? null : value)}
            />
          </div>
          <Button size="sm" variant="outline" onClick={() => setManagerOpen(true)}>
            <T>Manage teams</T>
          </Button>
        </div>
        <div className="relative">
          <Textarea
            placeholder={gt`What should this team do? Use @team: or @agent: to aim it.`}
            rows={2}
            size="sm"
            value={objective}
            onChange={(event) => {
              setObjective(event.target.value);
              setHighlight(0);
              setMenuHiddenFor(null);
            }}
            onKeyDown={(event) => {
              const match = explicitInvocationSuggestions(menuText, controller.teams);
              const count = match?.suggestions.length ?? 0;
              if (count > 0 && match !== null && event.key === "ArrowDown") {
                event.preventDefault();
                setHighlight((value) => (value + 1) % count);
                return;
              }
              if (count > 0 && event.key === "ArrowUp") {
                event.preventDefault();
                setHighlight((value) => (value - 1 + count) % count);
                return;
              }
              if (count > 0 && event.key === "Escape") {
                event.preventDefault();
                setMenuHiddenFor(objective);
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (count > 0 && match !== null) {
                  const suggestion = match.suggestions[((highlight % count) + count) % count];
                  if (suggestion !== undefined) {
                    setObjective(applyExplicitInvocation(menuText, match.query, suggestion));
                    setHighlight(0);
                    return;
                  }
                }
                start();
              }
            }}
          />
          <div className="absolute inset-x-0 top-full z-20 mt-1">
            <TeamExplicitInvokeMenu
              highlightedIndex={highlight}
              teams={controller.teams}
              text={menuText}
              onInsert={(next) => {
                setObjective(next);
                setHighlight(0);
                setMenuHiddenFor(null);
              }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={objective.trim().length === 0 || controller.busy || !controller.connected}
            onClick={start}
          >
            <T>Start team</T>
          </Button>
          {controller.runs.length === 0 ? null : (
            <div className="min-w-32 flex-1">
              <TeamChoiceSelect
                label={gt`Run history`}
                options={controller.runs.map((item) => ({
                  value: item.runId,
                  caption: item.objective,
                }))}
                value={controller.selectedRunId ?? ""}
                onChange={(value) => controller.selectRun(value)}
              />
            </div>
          )}
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <ScrollArea>
          <div className="flex flex-col gap-4 p-3">
            {props.environmentId !== null && !controller.connected ? (
              <p className="text-sm text-muted-foreground">
                <T>Connecting to the environment…</T>
              </p>
            ) : null}
            {controller.error ? (
              <p className="text-sm text-destructive" role="alert">
                {controller.error}
              </p>
            ) : null}
            {controller.loading && controller.teams.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                <T>Loading teams…</T>
              </p>
            ) : null}
            {run?.status === "awaiting_approval" ? (
              <TeamRoutingPlanCard
                pending={controller.busy}
                plan={run.plan}
                providers={props.providers}
                onApprove={(overrides) => void controller.approve(run.runId, overrides)}
                onCancel={() => void controller.cancelRun(run.runId)}
              />
            ) : null}
            {run === null ? (
              <p className="text-sm text-muted-foreground">
                <T>Start a team to see each stage, handoff, and live status here.</T>
              </p>
            ) : (
              <>
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="truncate text-sm font-medium">{run.teamName}</h2>
                    <TeamRunStatusBadge status={run.status} />
                  </div>
                  <TeamProgressBar label={gt`Team progress`} percent={progress.percent} />
                  <p className="text-xs text-muted-foreground">
                    {gt`${{ completed: progress.completed }} of ${{ total: progress.total }} finished`}
                  </p>
                  {run.status === "running" || run.status === "awaiting_approval" ? (
                    <div>
                      <Button
                        disabled={controller.busy}
                        size="xs"
                        variant="outline"
                        onClick={() => void controller.cancelRun(run.runId)}
                      >
                        <T>Cancel run</T>
                      </Button>
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-col gap-4">
                  {stages.map((stage, index) => (
                    <section key={stage.stage} className="flex flex-col gap-2">
                      {index === 0 ? null : (
                        <div
                          aria-hidden="true"
                          className="flex items-center gap-2 text-xs text-muted-foreground"
                        >
                          <span className="h-px flex-1 bg-border" />
                          <T>Then</T>
                          <span className="h-px flex-1 bg-border" />
                        </div>
                      )}
                      <h3 className="text-xs font-medium text-muted-foreground">
                        {gt`Stage ${{ stage: stage.stage }}`}
                      </h3>
                      <div className="flex flex-col gap-2">
                        {stage.members.map((member) => {
                          const elapsed = memberElapsedLabel(member, nowMs);
                          const depends = dependencyLabel(member, run.memberRuns);
                          const threadId = member.childThreadId;
                          return (
                            <article
                              key={member.subtaskId}
                              className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h4 className="truncate text-sm font-medium">
                                    {member.memberName}
                                  </h4>
                                  <p className="truncate text-xs text-muted-foreground">
                                    {member.title}
                                  </p>
                                </div>
                                <TeamMemberStatusBadge status={member.status} />
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                <Badge size="sm" variant="outline">
                                  {member.model}
                                </Badge>
                                <Badge size="sm" variant="secondary">
                                  {thinkingLevelLabel(member.thinkingLevel, resolve)}
                                </Badge>
                                <Badge size="sm" variant="outline">
                                  {member.workspaceIsolation === "worktree" ? (
                                    <T>Worktree</T>
                                  ) : (
                                    <T>Shared</T>
                                  )}
                                </Badge>
                                {elapsed === null ? null : (
                                  <span className="text-xs text-muted-foreground">{elapsed}</span>
                                )}
                              </div>
                              {depends.length === 0 ? null : (
                                <p className="text-xs text-muted-foreground">
                                  {gt`After ${{ names: depends }}`}
                                </p>
                              )}
                              {member.summary === undefined ? null : (
                                <p className="line-clamp-3 text-xs">{member.summary}</p>
                              )}
                              {member.error === undefined ? null : (
                                <p className="line-clamp-3 text-xs text-destructive">
                                  {member.error}
                                </p>
                              )}
                              <div className="flex flex-wrap gap-1">
                                {threadId === undefined ? null : (
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    onClick={() => props.onOpenChildThread(threadId)}
                                  >
                                    <T>Open thread</T>
                                  </Button>
                                )}
                                {canCancelMember(member.status) ? (
                                  <Button
                                    disabled={controller.busy}
                                    size="xs"
                                    variant="ghost"
                                    onClick={() =>
                                      void controller.cancelSubtask(run.runId, member.subtaskId)
                                    }
                                  >
                                    <T>Cancel subtask</T>
                                  </Button>
                                ) : null}
                                {canReassignMember(member.status) ? (
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    onClick={() => {
                                      const firstOption = teamModelOptions(
                                        props.providers,
                                        member,
                                      )[0];
                                      if (firstOption === undefined) return;
                                      setReassignId(member.subtaskId);
                                      setReassignModel(firstOption.value);
                                      setReassignThinking(member.thinkingLevel);
                                    }}
                                  >
                                    <T>Reassign</T>
                                  </Button>
                                ) : null}
                              </div>
                              {reassignId !== member.subtaskId ? null : (
                                <div className="flex flex-col gap-2 rounded-md border p-2">
                                  <TeamField label={<T>New model</T>}>
                                    <TeamChoiceSelect
                                      label={gt`New model`}
                                      options={teamModelOptions(props.providers, member).map(
                                        (option) => ({
                                          value: option.value,
                                          caption: option.caption,
                                        }),
                                      )}
                                      value={reassignModel}
                                      onChange={setReassignModel}
                                    />
                                  </TeamField>
                                  <TeamField label={<T>Thinking</T>}>
                                    <TeamChoiceSelect
                                      label={gt`Thinking`}
                                      options={TEAM_THINKING_LEVELS.map((level) => ({
                                        value: level,
                                        caption: thinkingLevelLabel(level, resolve),
                                      }))}
                                      value={reassignThinking}
                                      onChange={(value) => {
                                        if (isTeamThinkingLevel(value)) setReassignThinking(value);
                                      }}
                                    />
                                  </TeamField>
                                  <div className="flex gap-2">
                                    <Button
                                      disabled={controller.busy}
                                      size="xs"
                                      onClick={() => reassign(member)}
                                    >
                                      <T>Run again</T>
                                    </Button>
                                    <Button
                                      size="xs"
                                      variant="ghost"
                                      onClick={() => setReassignId(null)}
                                    >
                                      <T>Close</T>
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  ))}
                </div>
                <section className="flex flex-col gap-2">
                  <h3 className="text-xs font-medium text-muted-foreground">
                    <T>Handoffs</T>
                  </h3>
                  {run.handoffs.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      <T>Handoffs show up here as agents pass work downstream.</T>
                    </p>
                  ) : (
                    <ol className="flex flex-col gap-2">
                      {run.handoffs.map((handoff) => (
                        <li key={handoff.id} className="rounded-md border px-3 py-2">
                          <p className="text-sm font-medium">{handoff.fromMemberName}</p>
                          <p className="text-xs text-muted-foreground">{handoff.summary}</p>
                          {handoff.artifacts.length === 0 ? null : (
                            <ul className="mt-1 flex flex-col gap-0.5">
                              {handoff.artifacts.map((artifact) => (
                                <li key={artifact}>
                                  <code className="text-xs">{artifact}</code>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              </>
            )}
          </div>
        </ScrollArea>
      </div>
      <TeamManagerDialog
        controller={controller}
        open={managerOpen}
        providers={props.providers}
        onOpenChange={setManagerOpen}
      />
    </section>
  );
}
