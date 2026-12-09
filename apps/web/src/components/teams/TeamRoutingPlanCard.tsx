import type { ServerProvider, TeamAssignmentOverride, TeamRoutingPlan } from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { TeamChoiceSelect, TeamField } from "./teamFields";
import { thinkingLevelLabel } from "./teamLabels";
import {
  TEAM_THINKING_LEVELS,
  assignmentEditorDraft,
  assignmentOverrides,
  isTeamThinkingLevel,
  parseTeamModelOption,
  teamModelOptions,
  type AssignmentEditorDraft,
} from "./teamLayout.logic";

export interface TeamRoutingPlanCardProps {
  readonly plan: TeamRoutingPlan;
  readonly providers: readonly ServerProvider[];
  readonly pending?: boolean;
  readonly onApprove: (overrides: readonly TeamAssignmentOverride[]) => void;
  readonly onCancel: () => void;
}

export function TeamRoutingPlanCard(props: TeamRoutingPlanCardProps) {
  return <PlanEditor key={props.plan.planId} {...props} />;
}

function PlanEditor(props: TeamRoutingPlanCardProps) {
  const gt = useGT();
  const resolve = useMessages();
  const [drafts, setDrafts] = useState<readonly AssignmentEditorDraft[]>(() =>
    props.plan.assignments.map(assignmentEditorDraft),
  );
  const [issue, setIssue] = useState(false);
  const thinkingOptions = TEAM_THINKING_LEVELS.map((level) => ({
    value: level,
    caption: thinkingLevelLabel(level, resolve),
  }));
  const update = (subtaskId: string, next: AssignmentEditorDraft) => {
    setDrafts((current) => current.map((draft) => (draft.subtaskId === subtaskId ? next : draft)));
  };

  return (
    <section className="@container flex min-w-0 flex-col gap-3 rounded-xl border border-border/60 bg-card/80 p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-medium">
            <T>Routing plan</T>
          </h3>
          <span className="text-xs text-muted-foreground">
            {props.plan.routerSource === "llm" ? gt`Chosen by a model` : gt`Chosen by rules`}
          </span>
        </div>
        <p className="text-xs leading-5 wrap-anywhere text-muted-foreground">
          {props.plan.summary}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        {props.plan.assignments.map((assignment) => {
          const draft =
            drafts.find((item) => item.subtaskId === assignment.subtaskId) ??
            assignmentEditorDraft(assignment);
          const models = teamModelOptions(props.providers, draft);
          return (
            <article
              key={assignment.subtaskId}
              className="flex min-w-0 flex-col gap-3 border-t border-border/60 pt-3"
            >
              <div className="min-w-0">
                <h4 className="wrap-anywhere text-sm font-medium">{assignment.title}</h4>
                <p className="truncate text-xs text-muted-foreground">
                  {gt`${{ name: assignment.memberName }} · ${{ role: assignment.memberRole }}`}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">{assignment.rationale}</p>
              <div className="grid gap-2 @min-[22rem]:grid-cols-2">
                <TeamField label={<T>Model</T>}>
                  <TeamChoiceSelect
                    label={gt`Model`}
                    options={models.map((option) => ({
                      value: option.value,
                      caption: option.caption,
                    }))}
                    value={JSON.stringify([draft.providerInstanceId, draft.model])}
                    onChange={(value) => {
                      const parsed = parseTeamModelOption(value);
                      if (parsed === null) return;
                      update(draft.subtaskId, { ...draft, ...parsed });
                    }}
                  />
                </TeamField>
                <TeamField label={<T>Thinking</T>}>
                  <TeamChoiceSelect
                    label={gt`Thinking`}
                    options={thinkingOptions}
                    value={draft.thinkingLevel}
                    onChange={(value) => {
                      if (!isTeamThinkingLevel(value)) return;
                      update(draft.subtaskId, { ...draft, thinkingLevel: value });
                    }}
                  />
                </TeamField>
              </div>
              <TeamField label={<T>Prompt</T>}>
                <Textarea
                  rows={3}
                  size="sm"
                  value={draft.prompt}
                  onChange={(event) =>
                    update(draft.subtaskId, { ...draft, prompt: event.target.value })
                  }
                />
              </TeamField>
            </article>
          );
        })}
      </div>
      {issue ? (
        <p className="text-sm text-destructive" role="alert">
          <T>Each prompt needs text before the team can launch.</T>
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
        <Button
          size="sm"
          disabled={props.pending === true}
          onClick={() => {
            if (
              drafts.some(
                (draft) => draft.prompt.trim().length === 0 || draft.model.trim().length === 0,
              )
            ) {
              setIssue(true);
              return;
            }
            setIssue(false);
            props.onApprove(assignmentOverrides(props.plan, drafts));
          }}
        >
          <T>Approve & launch team</T>
        </Button>
        <Button
          disabled={props.pending === true}
          size="sm"
          variant="ghost-muted"
          onClick={props.onCancel}
        >
          <T>Cancel</T>
        </Button>
      </div>
    </section>
  );
}
