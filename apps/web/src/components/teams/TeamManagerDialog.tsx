import type {
  AgentTeamDefinition,
  AgentTeamDraft,
  AgentTeamMember,
  ServerProvider,
} from "@t3tools/contracts";
import { T, useGT, useMessages } from "gt-react";
import { PlusIcon, UsersRoundIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { cn, randomUUID } from "~/lib/utils";
import { TeamChoiceSelect, TeamField } from "./teamFields";
import { specialtyLabel, teamDraftIssueLabel, thinkingLevelLabel } from "./teamLabels";
import {
  TEAM_SPECIALTIES,
  TEAM_THINKING_LEVELS,
  cloneTeamDraft,
  emptyTeamDraft,
  emptyTeamMember,
  isTeamExecutionMode,
  isTeamIsolation,
  isTeamSpecialty,
  isTeamThinkingLevel,
  normalizeTeamDraft,
  slugifyTeamName,
  teamDraftIssue,
  teamToDraft,
  type TeamDraftIssue,
} from "./teamLayout.logic";
import type { AgentTeamsController } from "./useAgentTeams";

export interface TeamManagerDialogProps {
  readonly open: boolean;
  readonly providers: readonly ServerProvider[];
  readonly controller: AgentTeamsController;
  readonly onOpenChange: (open: boolean) => void;
}

interface EditorState {
  readonly key: string;
  readonly sourceId: string | null;
  readonly builtIn: boolean;
  readonly draft: AgentTeamDraft;
}

function editorFrom(team: AgentTeamDefinition): EditorState {
  return {
    key: `${team.id}:${team.updatedAt}`,
    sourceId: team.id,
    builtIn: team.builtIn,
    draft: teamToDraft(team),
  };
}

function withoutPreferences(member: AgentTeamMember): AgentTeamMember {
  return {
    id: member.id,
    name: member.name,
    role: member.role,
    specialty: member.specialty,
    description: member.description,
    systemPrompt: member.systemPrompt,
    defaultThinkingLevel: member.defaultThinkingLevel,
    workspaceIsolation: member.workspaceIsolation,
    enabled: member.enabled,
  };
}

export function TeamManagerDialog(props: TeamManagerDialogProps) {
  const gt = useGT();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const first = props.controller.teams[0];
  const selected = editor ?? (first === undefined ? null : editorFrom(first));

  const save = (draft: AgentTeamDraft) => {
    if (selected === null || selected.builtIn) return;
    const request =
      selected.sourceId === null
        ? props.controller.createTeam(draft)
        : props.controller.updateTeam(selected.sourceId, draft);
    void request.then((team) => {
      if (team) setEditor(editorFrom(team));
    });
  };

  const remove = () => {
    if (selected?.sourceId === null || selected === null || selected.builtIn) return;
    const sourceId = selected.sourceId;
    void props.controller.deleteTeam(sourceId).then((removed) => {
      if (!removed) return;
      const next = props.controller.teams.find((team) => team.id !== sourceId);
      setConfirmDelete(false);
      setEditor(next === undefined ? null : editorFrom(next));
    });
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            <T>Teams</T>
          </DialogTitle>
          <DialogDescription>
            <T>Browse built-in squads, or create a squad with its own roles and models.</T>
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <div className="grid gap-4 md:grid-cols-[12rem_minmax(0,1fr)] md:gap-5">
            <div className="flex min-w-0 flex-col gap-2 border-b border-border/60 pb-3 md:border-e md:border-b-0 md:pe-4 md:pb-0">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setConfirmDelete(false);
                  setEditor({
                    key: `new:${randomUUID()}`,
                    sourceId: null,
                    builtIn: false,
                    draft: emptyTeamDraft(randomUUID),
                  });
                }}
              >
                <PlusIcon aria-hidden="true" />
                <T>New team</T>
              </Button>
              <div className="flex flex-col gap-1">
                {props.controller.teams.map((team) => {
                  const shown =
                    selected?.sourceId === team.id || (editor === null && first?.id === team.id);
                  return (
                    <button
                      key={team.id}
                      aria-pressed={shown}
                      className={cn(
                        "flex w-full min-w-0 items-center gap-2 rounded-lg px-2.5 py-2 text-start focus-visible:outline-2 focus-visible:outline-ring",
                        shown ? "bg-accent text-accent-foreground" : "hover:bg-accent/60",
                      )}
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setEditor(editorFrom(team));
                      }}
                    >
                      <UsersRoundIcon
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-muted-foreground"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{team.name}</span>
                        <span className="block text-2xs text-muted-foreground">
                          {team.builtIn ? <T>Built-in</T> : <T>Custom</T>}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            {selected === null ? (
              <p className="text-xs leading-5 text-muted-foreground">
                <T>Create a team to choose who works together.</T>
              </p>
            ) : (
              <TeamDraftEditor
                key={selected.key}
                builtIn={selected.builtIn}
                draft={selected.draft}
                providers={props.providers}
                slugLocked={selected.sourceId !== null}
                onSave={save}
              />
            )}
          </div>
          {props.controller.error ? (
            <p className="text-sm text-destructive" role="alert">
              {props.controller.error}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          {selected !== null && !selected.builtIn && selected.sourceId !== null ? (
            confirmDelete ? (
              <Button variant="destructive" disabled={props.controller.busy} onClick={remove}>
                <T>Delete team</T>
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setConfirmDelete(true)}>
                <T>Delete</T>
              </Button>
            )
          ) : null}
          <Button
            disabled={
              props.controller.teams.find((team) => team.id === selected?.sourceId) === undefined
            }
            variant="outline"
            onClick={() => {
              const source = props.controller.teams.find((team) => team.id === selected?.sourceId);
              if (source === undefined) return;
              setConfirmDelete(false);
              setEditor({
                key: `new:${randomUUID()}`,
                sourceId: null,
                builtIn: false,
                draft: cloneTeamDraft(source, randomUUID),
              });
            }}
          >
            <T>Clone</T>
          </Button>
          <Button variant="outline" onClick={() => props.onOpenChange(false)}>
            {gt`Close`}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function TeamDraftEditor(props: {
  readonly draft: AgentTeamDraft;
  readonly builtIn: boolean;
  readonly slugLocked: boolean;
  readonly providers: readonly ServerProvider[];
  readonly onSave: (draft: AgentTeamDraft) => void;
}) {
  const gt = useGT();
  const resolve = useMessages();
  const [draft, setDraft] = useState(props.draft);
  const [slugTouched, setSlugTouched] = useState(props.slugLocked);
  const [issue, setIssue] = useState<TeamDraftIssue | null>(null);
  const locked = props.builtIn;
  const thinkingOptions = TEAM_THINKING_LEVELS.map((level) => ({
    value: level,
    caption: thinkingLevelLabel(level, resolve),
  }));
  const specialtyOptions = TEAM_SPECIALTIES.map((specialty) => ({
    value: specialty,
    caption: specialtyLabel(specialty, resolve),
  }));
  const updateMember = (id: string, update: (member: AgentTeamMember) => AgentTeamMember) => {
    setDraft((current) => ({
      ...current,
      members: current.members.map((member) => (member.id === id ? update(member) : member)),
    }));
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {locked ? (
        <p className="text-xs leading-5 text-muted-foreground">
          <T>Built-in teams stay as they are. Clone one to edit a copy.</T>
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <TeamField label={<T>Name</T>}>
          <Input
            disabled={locked}
            value={draft.name}
            onChange={(event) => {
              const name = event.target.value;
              setDraft((current) => ({
                ...current,
                name,
                slug: slugTouched ? current.slug : slugifyTeamName(name),
              }));
            }}
          />
        </TeamField>
        <TeamField label={<T>Slug</T>}>
          <Input
            disabled={locked}
            value={draft.slug}
            onChange={(event) => {
              setSlugTouched(true);
              setDraft((current) => ({ ...current, slug: event.target.value }));
            }}
          />
        </TeamField>
      </div>
      <TeamField label={<T>Description</T>}>
        <Textarea
          disabled={locked}
          rows={2}
          size="sm"
          value={draft.description}
          onChange={(event) =>
            setDraft((current) => ({ ...current, description: event.target.value }))
          }
        />
      </TeamField>
      <TeamField label={<T>Execution</T>}>
        <TeamChoiceSelect
          disabled={locked}
          label={gt`Execution`}
          options={[
            { value: "approval", caption: gt`Approval` },
            { value: "auto", caption: gt`Auto` },
          ]}
          value={draft.executionMode}
          onChange={(value) => {
            if (!isTeamExecutionMode(value)) return;
            setDraft((current) => ({ ...current, executionMode: value }));
          }}
        />
      </TeamField>
      <div className="flex flex-col gap-3">
        {draft.members.map((member, index) => {
          const providerValue = member.preferredProviderInstanceId ?? "any";
          const provider = props.providers.find((item) => item.instanceId === providerValue);
          const models = provider?.models ?? [];
          const providerOptions = [
            { value: "any", caption: gt`Any provider` },
            ...props.providers
              .filter((item) => item.enabled && item.installed)
              .map((item) => ({
                value: item.instanceId,
                caption: item.displayName ?? item.driver,
              })),
          ];
          if (
            providerValue !== "any" &&
            !providerOptions.some((option) => option.value === providerValue)
          ) {
            providerOptions.push({ value: providerValue, caption: providerValue });
          }
          const modelOptions = [
            { value: "default", caption: gt`Provider default` },
            ...models.map((model) => ({ value: model.slug, caption: model.name })),
          ];
          const modelValue = member.preferredModel ?? "default";
          if (
            modelValue !== "default" &&
            !modelOptions.some((option) => option.value === modelValue)
          ) {
            modelOptions.push({ value: modelValue, caption: modelValue });
          }
          return (
            <article
              key={member.id}
              className="flex flex-col gap-3 rounded-xl border border-border/60 bg-card/70 p-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
                <h3 className="text-sm font-medium">{gt`Teammate ${{ index: index + 1 }}`}</h3>
                <Button
                  disabled={locked || draft.members.length === 1}
                  size="xs"
                  variant="ghost"
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      members: current.members.filter((item) => item.id !== member.id),
                    }))
                  }
                >
                  <T>Remove</T>
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <TeamField label={<T>Name</T>}>
                  <Input
                    disabled={locked}
                    value={member.name}
                    onChange={(event) =>
                      updateMember(member.id, (current) => ({
                        ...current,
                        name: event.target.value,
                      }))
                    }
                  />
                </TeamField>
                <TeamField label={<T>Role</T>}>
                  <Input
                    disabled={locked}
                    value={member.role}
                    onChange={(event) =>
                      updateMember(member.id, (current) => ({
                        ...current,
                        role: event.target.value,
                      }))
                    }
                  />
                </TeamField>
                <TeamField label={<T>Specialty</T>}>
                  <TeamChoiceSelect
                    disabled={locked}
                    label={gt`Specialty`}
                    options={specialtyOptions}
                    value={member.specialty}
                    onChange={(value) => {
                      if (!isTeamSpecialty(value)) return;
                      updateMember(member.id, (current) => ({ ...current, specialty: value }));
                    }}
                  />
                </TeamField>
                <TeamField label={<T>Thinking</T>}>
                  <TeamChoiceSelect
                    disabled={locked}
                    label={gt`Thinking`}
                    options={thinkingOptions}
                    value={member.defaultThinkingLevel}
                    onChange={(value) => {
                      if (!isTeamThinkingLevel(value)) return;
                      updateMember(member.id, (current) => ({
                        ...current,
                        defaultThinkingLevel: value,
                      }));
                    }}
                  />
                </TeamField>
                <TeamField label={<T>Provider</T>}>
                  <TeamChoiceSelect
                    disabled={locked}
                    label={gt`Provider`}
                    options={providerOptions}
                    value={providerValue}
                    onChange={(value) => {
                      const next = props.providers.find((item) => item.instanceId === value);
                      updateMember(member.id, (current) => {
                        const base = withoutPreferences(current);
                        if (next === undefined) return base;
                        return {
                          ...base,
                          preferredDriverKind: next.driver,
                          preferredProviderInstanceId: next.instanceId,
                        };
                      });
                    }}
                  />
                </TeamField>
                <TeamField label={<T>Model</T>}>
                  <TeamChoiceSelect
                    disabled={locked || provider === undefined}
                    label={gt`Model`}
                    options={modelOptions}
                    value={modelValue}
                    onChange={(value) =>
                      updateMember(member.id, (current) => {
                        const base = { ...withoutPreferences(current) };
                        const preferred = {
                          ...(current.preferredDriverKind === undefined
                            ? {}
                            : { preferredDriverKind: current.preferredDriverKind }),
                          ...(current.preferredProviderInstanceId === undefined
                            ? {}
                            : { preferredProviderInstanceId: current.preferredProviderInstanceId }),
                          ...(value === "default" ? {} : { preferredModel: value }),
                        };
                        return { ...base, ...preferred };
                      })
                    }
                  />
                </TeamField>
                <TeamField label={<T>Isolation</T>}>
                  <TeamChoiceSelect
                    disabled={locked}
                    label={gt`Isolation`}
                    options={[
                      { value: "shared", caption: gt`Shared workspace` },
                      { value: "worktree", caption: gt`Own worktree` },
                    ]}
                    value={member.workspaceIsolation}
                    onChange={(value) => {
                      if (!isTeamIsolation(value)) return;
                      updateMember(member.id, (current) => ({
                        ...current,
                        workspaceIsolation: value,
                      }));
                    }}
                  />
                </TeamField>
                <div className="flex items-center justify-between gap-3 pt-6">
                  <span className="text-sm">
                    <T>Enabled</T>
                  </span>
                  <Switch
                    checked={member.enabled}
                    disabled={locked}
                    aria-label={member.enabled ? gt`Disable teammate` : gt`Enable teammate`}
                    onCheckedChange={(enabled) =>
                      updateMember(member.id, (current) => ({ ...current, enabled }))
                    }
                  />
                </div>
              </div>
              <TeamField label={<T>What they do</T>}>
                <Textarea
                  disabled={locked}
                  rows={2}
                  size="sm"
                  value={member.description}
                  onChange={(event) =>
                    updateMember(member.id, (current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </TeamField>
              <TeamField label={<T>System prompt</T>}>
                <Textarea
                  disabled={locked}
                  rows={3}
                  size="sm"
                  value={member.systemPrompt}
                  onChange={(event) =>
                    updateMember(member.id, (current) => ({
                      ...current,
                      systemPrompt: event.target.value,
                    }))
                  }
                />
              </TeamField>
            </article>
          );
        })}
      </div>
      {locked ? null : (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              setDraft((current) => ({
                ...current,
                members: [...current.members, emptyTeamMember(randomUUID)],
              }))
            }
          >
            <T>Add teammate</T>
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const normalized = normalizeTeamDraft(draft);
              const nextIssue = teamDraftIssue(normalized);
              setIssue(nextIssue);
              if (nextIssue === null) props.onSave(normalized);
            }}
          >
            <T>Save team</T>
          </Button>
        </div>
      )}
      {issue === null ? null : (
        <p className="text-sm text-destructive" role="alert">
          {teamDraftIssueLabel(issue, resolve)}
        </p>
      )}
    </div>
  );
}
