import type {
  EnvironmentId,
  ProjectId,
  ServerProvider,
  TeamAssignmentChanges,
  TeamMemberRunState,
  ThreadId,
} from "@t3tools/contracts";
import { formatDuration } from "@t3tools/shared/orchestrationTiming";
import { T, useGT, useMessages } from "gt-react";
import {
  ArrowUpIcon,
  ArrowUpRightIcon,
  ChevronDownIcon,
  HistoryIcon,
  SlidersHorizontalIcon,
  UsersRoundIcon,
} from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "~/components/ui/button";
import { Menu, MenuTrigger, MenuPopup, MenuRadioGroup, MenuRadioItem } from "~/components/ui/menu";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { ScrollArea } from "~/components/ui/scroll-area";
import { useNowSecond } from "~/hooks/useNowSecond";
import { TeamExplicitInvokeMenu } from "./TeamExplicitInvokeMenu";
import { TeamManagerDialog } from "./TeamManagerDialog";
import { TeamRoutingPlanCard } from "./TeamRoutingPlanCard";
import {
  TeamChoiceSelect,
  TeamField,
  TeamChip,
  TeamProgressBar,
  TeamStatusDot,
} from "./teamFields";
import { teamMemberStatusLabel, teamRunStatusLabel, thinkingLevelLabel } from "./teamLabels";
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
  isTerminalTeamRun,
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
  const listId = useId();
  const objectiveRef = useRef<HTMLTextAreaElement>(null);
  const [objective, setObjective] = useState("");
  const [teamId, setTeamId] = useState<string | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [menuHiddenFor, setMenuHiddenFor] = useState<string | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [reassignId, setReassignId] = useState<string | null>(null);
  const [reassignModel, setReassignModel] = useState("");
  const [reassignThinking, setReassignThinking] =
    useState<(typeof TEAM_THINKING_LEVELS)[number]>("medium");
  const selectedTeam = controller.teams.find((team) => team.id === teamId);
  const run = controller.activeRun;
  const stages = executionStages(run?.memberRuns ?? []);
  const progress = teamRunProgress(run?.memberRuns ?? []);
  const menuText = menuHiddenFor === objective ? "" : objective;

  const match = explicitInvocationSuggestions(menuText, controller.teams);
  const count = match?.suggestions.length ?? 0;
  const activeOption =
    count === 0 ? undefined : `${listId}-team-${((highlight % count) + count) % count}`;

  const start = () => {
    const text = objective.trim();
    if (text.length === 0 || controller.busy || !controller.connected) return;
    void controller.launch({
      objective: text,
      ...(selectedTeam === undefined ? {} : { teamId: selectedTeam.id }),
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
      <header className="flex shrink-0 items-center gap-1 border-b border-border/60 px-3 py-2">
        <div className="flex min-w-0 flex-1">
          <Menu>
            <MenuTrigger
              render={<Button variant="secondary" size="sm-pill" className="max-w-full" />}
            >
              <UsersRoundIcon aria-hidden="true" />
              <span className="sr-only">{gt`Team`}</span>
              <span className="truncate">{selectedTeam?.name ?? gt`Auto-route`}</span>
              <ChevronDownIcon aria-hidden="true" className="size-3 opacity-60" />
            </MenuTrigger>
            <MenuPopup align="start">
              <MenuRadioGroup
                value={selectedTeam?.id ?? "auto"}
                onValueChange={(value) => setTeamId(value === "auto" ? null : value)}
              >
                <MenuRadioItem closeOnClick value="auto">{gt`Auto-route`}</MenuRadioItem>
                {controller.teams.map((team) => (
                  <MenuRadioItem closeOnClick key={team.id} value={team.id}>
                    <span className="block max-w-64 truncate">{team.name}</span>
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuPopup>
          </Menu>
        </div>
        {controller.runs.length > 0 && (
          <Menu>
            <Tooltip>
              <TooltipTrigger
                render={
                  <MenuTrigger
                    render={
                      <Button size="icon-sm" variant="ghost-muted" aria-label={gt`Run history`} />
                    }
                  />
                }
              >
                <HistoryIcon aria-hidden="true" />
              </TooltipTrigger>
              <TooltipPopup>{gt`Run history`}</TooltipPopup>
            </Tooltip>
            <MenuPopup align="end">
              <MenuRadioGroup
                value={controller.selectedRunId}
                onValueChange={(value) => controller.selectRun(value)}
              >
                {controller.runs.map((item) => (
                  <MenuRadioItem closeOnClick key={item.runId} value={item.runId}>
                    <span className="block max-w-64 text-start text-xs wrap-anywhere">
                      {item.objective}
                    </span>
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuPopup>
          </Menu>
        )}
        <Tooltip>
          <TooltipTrigger
            render={
              <Button size="icon-sm" variant="ghost-muted" onClick={() => setManagerOpen(true)} />
            }
          >
            <SlidersHorizontalIcon aria-hidden="true" />
            <span className="sr-only">
              <T>Manage teams</T>
            </span>
          </TooltipTrigger>
          <TooltipPopup>
            <T>Manage teams</T>
          </TooltipPopup>
        </Tooltip>
      </header>
      <div className="min-h-0 flex-1">
        <ScrollArea>
          <div className="flex min-w-0 flex-col gap-4 p-3">
            <div className="relative rounded-xl border border-border/70 bg-card/80 pt-1 text-sm leading-5 motion-safe:transition-[border-color] focus-within:border-ring/60">
              <textarea
                ref={objectiveRef}
                className="block min-h-12 max-h-48 w-full resize-none bg-transparent px-2.5 py-1 outline-none field-sizing-content placeholder:text-muted-foreground"
                aria-controls={count > 0 ? listId : undefined}
                aria-activedescendant={activeOption}
                aria-autocomplete="list"
                aria-label={gt`What should this team do? Use @team: or @agent: to aim it.`}
                placeholder={gt`What should this team do? Use @team: or @agent: to aim it.`}
                rows={2}
                value={objective}
                onChange={(event) => {
                  setObjective(event.target.value);
                  setHighlight(0);
                  setMenuHiddenFor(null);
                }}
                onKeyDown={(event) => {
                  if (event.nativeEvent.isComposing) return;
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
              <div className="flex items-center justify-between gap-2 px-2 pb-2">
                <div className="flex items-center text-muted-foreground">
                  {(["@team:", "@agent:"] as const).map((mention) => (
                    <Button
                      key={mention}
                      size="micro"
                      variant="ghost-muted"
                      onClick={() => {
                        const prefix = objective.trimEnd();
                        setObjective(`${prefix}${prefix ? " " : ""}${mention}`);
                        setHighlight(0);
                        setMenuHiddenFor(null);
                        objectiveRef.current?.focus();
                      }}
                    >
                      {mention}
                    </Button>
                  ))}
                </div>
                <Button
                  size="icon-sm-pill"
                  disabled={
                    objective.trim().length === 0 || controller.busy || !controller.connected
                  }
                  onClick={start}
                >
                  <ArrowUpIcon aria-hidden="true" />
                  <span className="sr-only">
                    <T>Start team</T>
                  </span>
                </Button>
              </div>
              <div className="absolute inset-x-0 top-full z-20 mt-1">
                <TeamExplicitInvokeMenu
                  listId={listId}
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
                  <div className="flex items-center gap-2">
                    <TeamStatusDot status={run.status} />
                    <h2 className="min-w-0 truncate text-sm font-medium">{run.teamName}</h2>
                    <TeamChip>{teamRunStatusLabel(run.status, resolve)}</TeamChip>
                    {run.status === "running" || run.status === "awaiting_approval" ? (
                      <div className="ms-auto">
                        <Button
                          disabled={controller.busy}
                          size="xs"
                          variant="ghost-muted"
                          onClick={() => void controller.cancelRun(run.runId)}
                        >
                          <T>Cancel run</T>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                  <p className="text-xs leading-5 wrap-anywhere text-muted-foreground">
                    {run.objective}
                  </p>
                  <TeamProgressBar label={gt`Team progress`} percent={progress.percent} />
                  <div className="flex items-center gap-1.5 text-2xs text-muted-foreground tabular-nums">
                    {gt`${{ completed: progress.completed }} of ${{ total: progress.total }} finished`}
                    <span aria-hidden="true">·</span>
                    {!isTerminalTeamRun(run.status) ? (
                      <LiveElapsed start={run.createdAt} />
                    ) : (
                      formatDuration(
                        Date.parse(run.completedAt ?? run.updatedAt) - Date.parse(run.createdAt),
                      )
                    )}
                  </div>
                </div>
                <div className="ms-1.5 flex flex-col gap-4 border-s border-border/60 ps-3">
                  {stages.map((stage) => (
                    <section key={stage.stage} className="flex min-w-0 flex-col gap-2">
                      <h3 className="relative flex flex-wrap items-center gap-1.5 text-xs font-medium before:absolute before:-start-4 before:size-1.5 before:rounded-full before:bg-muted-foreground">
                        {gt`Stage ${{ stage: stage.stage }}`}
                        {stage.members.length > 1 && (
                          <span className="font-normal text-muted-foreground">
                            · {gt`${{ count: stage.members.length }} in parallel`}
                          </span>
                        )}
                      </h3>
                      <div className="flex flex-col gap-2">
                        {stage.members.map((member) => {
                          const statusLabel = teamMemberStatusLabel(member.status, resolve);
                          const depends = dependencyLabel(member, run.memberRuns);
                          const threadId = member.childThreadId;
                          return (
                            <article
                              key={member.subtaskId}
                              className="flex min-w-0 flex-col gap-2 rounded-xl border border-border/60 bg-card/70 p-3 hover:border-border"
                            >
                              <div className="flex items-center gap-2">
                                <TeamStatusDot status={member.status} />
                                <h4 className="min-w-0 flex-1 text-sm font-medium wrap-anywhere">
                                  {member.memberRole}
                                </h4>
                                <span className="text-2xs text-muted-foreground tabular-nums">
                                  {member.startedAt &&
                                  (member.status === "running" ||
                                    member.status === "waiting_approval") ? (
                                    <LiveElapsed start={member.startedAt} />
                                  ) : (
                                    memberElapsedLabel(member, 0)
                                  )}
                                </span>
                                {threadId !== undefined && (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <Button
                                          size="icon-xs"
                                          variant="ghost-muted"
                                          aria-label={gt`Open thread`}
                                          onClick={() => props.onOpenChildThread(threadId)}
                                        />
                                      }
                                    >
                                      <ArrowUpRightIcon aria-hidden="true" />
                                    </TooltipTrigger>
                                    <TooltipPopup>{gt`Open thread`}</TooltipPopup>
                                  </Tooltip>
                                )}
                              </div>
                              <div className="min-w-0 text-xs leading-5 wrap-anywhere text-muted-foreground">
                                <p className="text-2xs">
                                  {member.memberName} · {statusLabel}
                                </p>
                                <p>{member.title}</p>
                                {member.summary && <p className="line-clamp-3">{member.summary}</p>}
                                {depends.length > 0 && <p>{gt`After ${{ names: depends }}`}</p>}
                                {member.error && <p className="text-destructive">{member.error}</p>}
                              </div>
                              <div className="flex flex-wrap items-center gap-1">
                                <TeamChip>{member.model}</TeamChip>
                                <TeamChip>
                                  {thinkingLevelLabel(member.thinkingLevel, resolve)}
                                </TeamChip>
                                <TeamChip>
                                  {member.workspaceIsolation === "worktree" ? (
                                    <T>Worktree</T>
                                  ) : (
                                    <T>Shared</T>
                                  )}
                                </TeamChip>
                                {canCancelMember(member.status) ? (
                                  <Button
                                    disabled={controller.busy}
                                    size="micro"
                                    variant="ghost-muted"
                                    onClick={() =>
                                      void controller.cancelSubtask(run.runId, member.subtaskId)
                                    }
                                  >
                                    <T>Cancel subtask</T>
                                  </Button>
                                ) : null}
                                {canReassignMember(member.status) ? (
                                  <Button
                                    size="micro"
                                    variant="ghost-muted"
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
                {run.handoffs.length === 0 ? (
                  <p className="border-t border-border/60 pt-2 text-2xs text-muted-foreground">
                    <T>Handoffs show up here as agents pass work downstream.</T>
                  </p>
                ) : (
                  <section className="flex flex-col gap-2">
                    <h3 className="text-xs font-medium">
                      <T>Handoffs</T>
                    </h3>
                    <ol className="ms-1.5 flex flex-col gap-3 border-s border-border/60 ps-3">
                      {run.handoffs.map((handoff) => (
                        <li
                          key={handoff.id}
                          className="relative min-w-0 wrap-anywhere before:absolute before:top-2 before:-start-4 before:size-1.5 before:rounded-full before:bg-muted-foreground/70"
                        >
                          <p className="text-xs font-medium">{handoff.fromMemberName}</p>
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
                  </section>
                )}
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

function LiveElapsed({ start }: { start: string }) {
  const nowMs = useNowSecond();
  return formatDuration(Math.max(0, nowMs - Date.parse(start)));
}
