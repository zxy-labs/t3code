import {
  buildTraitsTriggerDisplay,
  getDescriptorStringValue,
  isReasoningControl,
  localizeProviderOptionChoiceDescription,
  localizeProviderOptionChoiceLabel,
  localizeProviderOptionCurrentLabel,
  localizeProviderOptionLabel,
  selectableProviderOptionChoices,
} from "@t3tools/client-runtime/model-traits";
import type { ProviderOptionDescriptor, RuntimeMode } from "@t3tools/contracts";
import type { EffortDisplay } from "@t3tools/contracts/settings";
import { msg, T, useGT, useMessages } from "gt-react";
import { CheckIcon, ChevronDownIcon, ChevronUpIcon, WorkflowIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, use, useRef, useState } from "react";

import { m, type MessageResolver } from "~/i18n/messages";
import { cn } from "~/lib/utils";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuTrigger,
} from "../ui/menu";
import { Switch } from "../ui/switch";
import type { ComposerControlSize } from "./ComposerControl";
import { ComposerPermissionsSection, type RuntimeModeOption } from "./ComposerFooterControls";
import { ClaudeEffortPanel } from "./ClaudeEffortPanel";
import type { CodexEffortSpeedOption, CodexEffortSpeedTier } from "./CodexEffortSlider";
import { composerFloatingLayerProps, focusCheckedPermission } from "./composerEventScope";
import { EffortGlyph, FastBolt, resolveEffortGlyph } from "./EffortGlyph";
import { DockedPickerContext } from "./ProviderModelPicker";
import {
  getTraitsSectionVisibility,
  type TraitsSelectionInput,
  ULTRATHINK_IN_BODY_NOTE,
  useTraitsSelection,
} from "./TraitsPicker";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

type SelectDescriptor = Extract<ProviderOptionDescriptor, { type: "select" }>;
type BooleanDescriptor = Extract<ProviderOptionDescriptor, { type: "boolean" }>;

/** Service tiers, Claude's Fast mode, and Ultracode sit in the footer, not the column. */
function splitSpeed(
  selects: ReadonlyArray<SelectDescriptor>,
  toggles: ReadonlyArray<BooleanDescriptor>,
) {
  const speedSelect = selects.find((descriptor) => descriptor.id === "serviceTier") ?? null;
  const fastToggle = toggles.find((descriptor) => descriptor.id === "fastMode") ?? null;
  const ultracodeToggle = toggles.find((descriptor) => descriptor.id === "ultracode") ?? null;
  return {
    speedSelect,
    fastToggle,
    ultracodeToggle,
    columnSelects: selects.filter((descriptor) => descriptor !== speedSelect),
    columnToggles: toggles.filter(
      (descriptor) => descriptor !== fastToggle && descriptor !== ultracodeToggle,
    ),
  };
}

type ColumnControl =
  | { kind: "select"; descriptor: SelectDescriptor }
  | { kind: "boolean"; descriptor: BooleanDescriptor };

/**
 * The column lists the model's reasoning levels under the header that names it. Other options,
 * such as an agent's session mode, sit below as one row each.
 */
function columnControls(
  selects: ReadonlyArray<SelectDescriptor>,
  toggles: ReadonlyArray<BooleanDescriptor>,
) {
  const { columnSelects, columnToggles } = splitSpeed(selects, toggles);
  const controls: ReadonlyArray<ColumnControl> = [
    ...columnSelects.map((descriptor) => ({ kind: "select" as const, descriptor })),
    ...columnToggles.map((descriptor) => ({ kind: "boolean" as const, descriptor })),
  ];
  const effort = controls.find((control) => isReasoningControl(control.descriptor)) ?? null;
  return { effort, others: controls.filter((control) => control !== effort) };
}

/**
 * What the model trigger shows after the model name: the effort word (or bars, per the
 * Appearance setting), a bolt for Fast, a workflow icon for Ultracode, and other traits such as a
 * context window.
 */
export function describeComposerEffort(
  traits: TraitsSelectionInput | null,
  effortDisplay: EffortDisplay,
  size: ComposerControlSize,
  resolve: MessageResolver = m,
): { suffix: ReactNode; detail: string | null } {
  if (!traits) return { suffix: null, detail: null };
  const visibility = getTraitsSectionVisibility({ ...traits, resolve });
  if (!visibility.hasAnyControls) return { suffix: null, detail: null };
  const modelSelection =
    traits.instanceId && traits.model
      ? { instanceId: traits.instanceId, model: traits.model, options: traits.modelOptions ?? [] }
      : null;
  const primary = visibility.primarySelectDescriptor;
  const display = buildTraitsTriggerDisplay(
    {
      descriptors: visibility.descriptors,
      primarySelectDescriptorId: primary?.id ?? null,
      ultrathinkPromptControlled: visibility.ultrathinkPromptControlled,
      modelSelection,
      reportedModelSelection: traits.reportedModelSelection,
    },
    resolve,
  );
  // The same reasoning control the column lists, wherever the agent put it among its options.
  const reasoning =
    columnControls(visibility.selectDescriptors, visibility.booleanDescriptors).effort
      ?.descriptor ?? null;
  const ultrathink = visibility.ultrathinkPromptControlled && reasoning === primary;
  const reasoningValue =
    reasoning?.type === "select"
      ? ultrathink
        ? "ultrathink"
        : getDescriptorStringValue(reasoning, modelSelection, traits.reportedModelSelection)
      : null;
  const glyph = reasoning?.type === "select" ? resolveEffortGlyph(reasoning, reasoningValue) : null;
  // Workflow levels such as Ultracode always show their name; the setting names every level.
  const word =
    reasoning?.type === "select" && glyph
      ? glyph.special
        ? localizeProviderOptionChoiceLabel(
            reasoning,
            { id: reasoningValue ?? glyph.special, label: glyph.special },
            resolve,
          )
        : effortDisplay === "label"
          ? localizeProviderOptionChoiceLabel(
              reasoning,
              { id: reasoningValue ?? glyph.label, label: glyph.label },
              resolve,
            )
          : null
      : !reasoning
        ? null
        : reasoning.type === "boolean"
          ? reasoning.currentValue === true
            ? resolve(msg`${{ option: localizeProviderOptionLabel(reasoning, resolve) }} On`)
            : resolve(msg`${{ option: localizeProviderOptionLabel(reasoning, resolve) }} Off`)
          : ultrathink
            ? "Ultrathink"
            : (localizeProviderOptionCurrentLabel(
                reasoning,
                modelSelection,
                traits.reportedModelSelection,
                resolve,
              ) ??
              (reasoning.id === "thinking"
                ? localizeProviderOptionLabel(reasoning, resolve)
                : null));
  const fast = display.speedLabel === "Fast" || display.speedLabel === "Ultrafast";
  // Agent options such as modes live in the picker; the trigger adds only the context window.
  const contextWindow =
    visibility.contextWindowDescriptor &&
    localizeProviderOptionCurrentLabel(
      visibility.contextWindowDescriptor,
      modelSelection,
      traits.reportedModelSelection,
      resolve,
    );
  if (!word && !glyph && !fast && !display.ultracode && !contextWindow)
    return { suffix: null, detail: display.label };
  return {
    detail: display.label,
    suffix: (
      <span
        className={cn(
          "flex shrink-0 items-center gap-1.5 text-muted-foreground group-hover/model-trigger:text-foreground group-data-pressed/model-trigger:text-foreground group-data-popup-open/model-trigger:text-foreground codex:@max-[420px]/composer-surface:hidden",
          // A word space after the model name: the regular trigger's gap is wider than one.
          size === "sm" && "-ms-0.5",
        )}
      >
        {word ? (
          <span
            data-composer-control-label
            className={cn(
              "max-w-24 truncate codex:font-medium",
              "in-data-welcome-footer:text-(--codex-welcome-effort)!",
              reasoningValue === "persistent" && "codex-persistent-label",
            )}
          >
            {word}
          </span>
        ) : glyph ? (
          <EffortGlyph count={glyph.count} filled={glyph.filled} size={size} />
        ) : null}
        {fast ? <FastBolt ultra={display.speedLabel === "Ultrafast"} /> : null}
        {display.ultracode ? (
          <WorkflowIcon aria-hidden="true" data-composer-control-icon className="size-3" />
        ) : null}
        {contextWindow ? (
          <span
            // A label, so icon-only footers drop it; compacted rows drop it before the model.
            data-composer-control-label
            data-composer-secondary-trait
            className="max-w-24 truncate text-xs"
          >
            {contextWindow}
          </span>
        ) : null}
      </span>
    ),
  };
}

const COLUMN_ROW =
  "flex h-8 w-full shrink-0 cursor-pointer items-center gap-2 rounded-sm px-2 text-left text-sm text-foreground outline-none hover:bg-foreground/[0.09] focus-visible:bg-foreground/[0.09] disabled:cursor-not-allowed disabled:opacity-64";
const COLUMN_LABEL = "px-2 pt-1.5 pb-1 font-medium text-muted-foreground text-xs";

function ColumnRow(props: {
  label: string;
  /** Shown on hover; the column is too narrow to print it under the label. */
  description?: string | undefined;
  selected: boolean;
  /** The column's one tab stop: the selected level, else the first when none shows as selected. */
  tabStop: boolean;
  isDefault?: boolean | undefined;
  disabled?: boolean;
  onPick: () => void;
}) {
  const gt = useGT();
  const rowProps = {
    type: "button",
    role: "radio",
    "aria-checked": props.selected,
    disabled: props.disabled,
    "data-effort-row": true,
    // Focus lands on a level after a model pick, and a typed letter finds one by its label.
    "data-effort-level": props.label,
    // Up and Down move between rows.
    tabIndex: props.tabStop ? 0 : -1,
    className: COLUMN_ROW,
    onClick: props.onPick,
  } as const;
  const content = (
    <>
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
      {props.selected ? (
        <>
          {props.isDefault ? (
            <span className="sr-only">{gt({ context: "marks the default option" })`Default`}</span>
          ) : null}
          <CheckIcon aria-hidden="true" className="size-3.5" />
        </>
      ) : props.isDefault ? (
        <span className="text-muted-foreground/70 text-xs">
          {gt({ context: "marks the default option" })`Default`}
        </span>
      ) : null}
    </>
  );
  if (!props.description) return <button {...rowProps}>{content}</button>;
  return (
    <SharedTooltipTrigger
      render={<button {...rowProps} />}
      label={props.description}
      side="right"
      className="max-w-56"
    >
      {content}
    </SharedTooltipTrigger>
  );
}

function moveBetweenRows(event: KeyboardEvent<HTMLElement>) {
  const arrow = event.key === "ArrowDown" || event.key === "ArrowUp";
  if (
    !arrow &&
    (event.key.length !== 1 ||
      event.key.trim() === "" ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey ||
      event.nativeEvent.isComposing)
  )
    return;
  // An option's side menu is a React child here, but it moves through its own items.
  if (!event.currentTarget.contains(event.target as Node)) return;
  const rows = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-effort-row]:not(:disabled)"),
  );
  const index = rows.findIndex((row) => row === document.activeElement);
  const next = arrow
    ? rows[Math.min(rows.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)))]
    : [...rows.slice(index + 1), ...rows.slice(0, index + 1)].find((row) =>
        row.dataset.effortLevel?.toLowerCase().startsWith(event.key.toLowerCase()),
      );
  if (!next) return;
  event.preventDefault();
  event.stopPropagation();
  next.focus();
  next.scrollIntoView({ block: "nearest" });
}

function EffortLevels(props: { traits: TraitsSelectionInput }) {
  const messages = useMessages();
  const traits = useTraitsSelection(props.traits);
  const { effort, others } = columnControls(traits.selectDescriptors, traits.booleanDescriptors);
  if (traits.modelIsUnavailable) {
    return (
      <>
        {traits.descriptors.map((descriptor) => {
          const value = traits.currentLabel(descriptor);
          return value ? (
            <div key={descriptor.id}>
              <div className={COLUMN_LABEL}>
                {localizeProviderOptionLabel(descriptor, messages)}
              </div>
              <div className="px-2 pb-1.5 text-muted-foreground/80 text-xs">{value}</div>
            </div>
          ) : null;
        })}
      </>
    );
  }
  if (!effort && others.length === 0) return <NoEffortRow />;
  // Ultrathink in the prompt locks the levels; the first option then holds the tab stop.
  const locked =
    effort?.descriptor.id === traits.primarySelectDescriptor?.id && traits.ultrathinkInBodyText;
  return (
    <>
      {effort ? (
        <EffortRows
          control={effort}
          traits={traits}
          locked={locked}
          key={`${props.traits.instanceId}:${props.traits.model}:${effort.descriptor.id}`}
        />
      ) : null}
      {others.length > 0 ? (
        <div className={cn("flex flex-wrap items-center gap-1.5", effort && "mt-2.5")}>
          {others.map((control, index) =>
            control.kind === "boolean" ? (
              <OptionSwitchRow
                key={control.descriptor.id}
                descriptor={control.descriptor}
                traits={traits}
                tabStop={(!effort || locked) && index === 0}
              />
            ) : (
              <OptionMenuRow
                key={control.descriptor.id}
                descriptor={control.descriptor}
                traits={traits}
                tabStop={(!effort || locked) && index === 0}
              />
            ),
          )}
        </div>
      ) : null}
    </>
  );
}

type TraitsSelection = ReturnType<typeof useTraitsSelection>;

function EffortRows(props: { control: ColumnControl; traits: TraitsSelection; locked: boolean }) {
  const gt = useGT();
  const messages = useMessages();
  const picker = use(DockedPickerContext);
  const { control, traits } = props;
  const { descriptor } = control;
  const descriptorLabel = localizeProviderOptionLabel(descriptor, messages);
  if (control.kind === "boolean") {
    return (
      <div role="radiogroup" aria-label={descriptorLabel} className="flex flex-col gap-0.5">
        {([true, false] as const).map((value) => (
          <ColumnRow
            key={String(value)}
            label={
              value ? gt({ context: "option state" })`On` : gt({ context: "option state" })`Off`
            }
            selected={(control.descriptor.currentValue === true) === value}
            tabStop={(control.descriptor.currentValue === true) === value}
            onPick={() => traits.changeBoolean(descriptor.id, value)}
          />
        ))}
      </div>
    );
  }
  const { locked } = props;
  const value = traits.selectValue(control.descriptor);
  const choices = selectableProviderOptionChoices(control.descriptor);
  if (choices.length >= 2) {
    const { speedSelect, fastToggle } = splitSpeed(
      traits.selectDescriptors,
      traits.booleanDescriptors,
    );
    const speedChoices = speedSelect ? selectableProviderOptionChoices(speedSelect) : [];
    const standardSpeed =
      speedChoices.find((option) => option.id === "default" || option.id === "standard") ??
      speedChoices[0];
    const fastSpeed = speedChoices.find(
      (option) => option.id === "fast" || option.label === "Fast",
    );
    const ultrafastSpeed = speedChoices.find(
      (option) => option.id === "ultrafast" || option.label === "Ultrafast",
    );
    const currentSpeedId = speedSelect ? traits.selectValue(speedSelect) : "";
    const speedOptions: CodexEffortSpeedOption[] = [];
    if (speedSelect && standardSpeed) {
      if (fastSpeed) {
        speedOptions.push({
          tier: "fast",
          label: localizeProviderOptionChoiceLabel(speedSelect, fastSpeed, messages),
          description: localizeProviderOptionChoiceDescription(fastSpeed, messages),
        });
      }
      if (ultrafastSpeed) {
        speedOptions.push({
          tier: "ultrafast",
          label: localizeProviderOptionChoiceLabel(speedSelect, ultrafastSpeed, messages),
          description: localizeProviderOptionChoiceDescription(ultrafastSpeed, messages),
        });
      }
    } else if (fastToggle) {
      speedOptions.push({
        tier: "fast",
        label: gt({ context: "response speed" })`Fast`,
      });
    }
    const activeSpeedTier: CodexEffortSpeedTier = speedSelect
      ? ultrafastSpeed && currentSpeedId === ultrafastSpeed.id
        ? "ultrafast"
        : fastSpeed && currentSpeedId === fastSpeed.id
          ? "fast"
          : "standard"
      : fastToggle?.currentValue === true
        ? "fast"
        : "standard";
    const handlePickSpeedTier = (tier: CodexEffortSpeedTier) => {
      if (speedSelect && standardSpeed) {
        if (tier === "ultrafast" && ultrafastSpeed) {
          traits.changeSelect(speedSelect, ultrafastSpeed.id);
        } else if (tier === "fast" && fastSpeed) {
          traits.changeSelect(speedSelect, fastSpeed.id);
        } else {
          traits.changeSelect(speedSelect, standardSpeed.id);
        }
      } else if (fastToggle) {
        traits.changeBoolean(fastToggle.id, tier !== "standard");
      }
    };
    const defaultChoice = choices.find((option) => option.isDefault);
    const localizedChoices = choices.map((option) => ({
      id: option.id,
      label: localizeProviderOptionChoiceLabel(control.descriptor, option, messages),
      description: localizeProviderOptionChoiceDescription(option, messages),
      isDefault: option.isDefault,
    }));
    return (
      <div>
        {locked ? (
          <div className="px-2 pb-1.5 text-muted-foreground/80 text-xs">
            {messages(ULTRATHINK_IN_BODY_NOTE)}
          </div>
        ) : null}
        <ClaudeEffortPanel
          label={descriptorLabel}
          modelLabel={picker.modelLabel}
          choices={localizedChoices}
          selectedId={value}
          disabled={locked}
          standardSpeedLabel={
            speedSelect && standardSpeed
              ? localizeProviderOptionChoiceLabel(speedSelect, standardSpeed, messages)
              : undefined
          }
          standardSpeedDescription={
            standardSpeed
              ? localizeProviderOptionChoiceDescription(standardSpeed, messages)
              : undefined
          }
          speedOptions={speedOptions}
          activeSpeedTier={activeSpeedTier}
          onPickSpeedTier={handlePickSpeedTier}
          {...(defaultChoice
            ? {
                canResetToDefault: value !== defaultChoice.id,
                onResetToDefault: () => traits.changeSelect(control.descriptor, defaultChoice.id),
              }
            : {})}
          onSelect={(nextId) => traits.changeSelect(control.descriptor, nextId)}
        />
      </div>
    );
  }
  // An "Ultrathink:" prefix selects a level the column does not offer.
  const shown = choices.some((option) => option.id === value);
  return (
    <div role="radiogroup" aria-label={descriptorLabel} className="flex flex-col gap-0.5">
      {locked ? (
        <div className="px-2 pb-1.5 text-muted-foreground/80 text-xs">
          {messages(ULTRATHINK_IN_BODY_NOTE)}
        </div>
      ) : null}
      {choices.map((option, index) => (
        <ColumnRow
          key={option.id}
          label={localizeProviderOptionChoiceLabel(control.descriptor, option, messages)}
          selected={option.id === value}
          tabStop={shown ? option.id === value : index === 0}
          description={localizeProviderOptionChoiceDescription(option, messages)}
          isDefault={option.isDefault}
          disabled={locked}
          onPick={() => traits.changeSelect(control.descriptor, option.id)}
        />
      ))}
    </div>
  );
}

const OPTION_CHIP =
  "inline-flex h-7 w-fit max-w-full shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border/60 bg-foreground/[0.045] px-2.5 text-left text-xs text-foreground outline-none transition-colors hover:bg-foreground/[0.08] focus-visible:bg-foreground/[0.09] disabled:cursor-not-allowed disabled:opacity-64";

/** Compact inline option label + value pair inside an expandable select button. */
function OptionRowText(props: { label: string; value: string }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="shrink-0 text-muted-foreground">{props.label}</span>
      <span className="min-w-0 truncate font-medium text-foreground">{props.value}</span>
    </span>
  );
}

/**
 * One select besides reasoning, such as an agent's session mode or access tier. Renders as a
 * compact expandable select button instead of stretching across the full popover width.
 */
function OptionMenuRow(props: {
  descriptor: SelectDescriptor;
  traits: TraitsSelection;
  /** Holds the column's tab stop when the model has no levels. */
  tabStop: boolean;
}) {
  const gt = useGT();
  const messages = useMessages();
  const { descriptor, traits } = props;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const choices = selectableProviderOptionChoices(descriptor);
  const value = traits.selectValue(descriptor);
  const descriptorLabel = localizeProviderOptionLabel(descriptor, messages);
  const currentChoice = choices.find((choice) => choice.id === value);
  const current = currentChoice
    ? localizeProviderOptionChoiceLabel(descriptor, currentChoice, messages)
    : "";
  return (
    <Menu
      open={open}
      // A modal menu would cover the picker, so the next click there would only close it.
      modal={false}
      onOpenChange={setOpen}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) return;
        const checked = popupRef.current?.querySelector<HTMLElement>(
          '[role="menuitemradio"][aria-checked="true"]',
        );
        checked?.focus({ preventScroll: true });
        checked?.scrollIntoView({ block: "nearest" });
      }}
    >
      {/* No hover opening: an opened menu takes focus, which would steal typing from search. */}
      <MenuTrigger
        render={
          <button
            ref={triggerRef}
            type="button"
            data-effort-row
            tabIndex={props.tabStop ? 0 : -1}
            aria-label={`${descriptorLabel}: ${current}`}
            className={cn(OPTION_CHIP, "data-popup-open:bg-foreground/[0.09]")}
            onKeyDown={(event) => {
              if (event.key !== "ArrowRight") return;
              event.preventDefault();
              event.stopPropagation();
              setOpen(true);
            }}
          />
        }
      >
        <OptionRowText label={descriptorLabel} value={current} />
        <ChevronDownIcon
          aria-hidden="true"
          className={cn(
            "-me-0.5 size-3 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180",
          )}
        />
      </MenuTrigger>
      <MenuPopup
        ref={popupRef}
        side="bottom"
        align="start"
        sideOffset={6}
        collisionAvoidance={{ fallbackAxisSide: "end" }}
        className="max-w-72"
        data-model-picker-option-menu
        {...composerFloatingLayerProps}
        onBlur={(event) => {
          // Base UI skips focus-out dismissal when a shortcut moves focus programmatically.
          // Check the positioner, not the popup, so Tab through its focus guards still works.
          const container = event.currentTarget.parentElement ?? event.currentTarget;
          if (
            event.relatedTarget instanceof Node &&
            !container.contains(event.relatedTarget) &&
            !triggerRef.current?.contains(event.relatedTarget)
          ) {
            setOpen(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft") return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }}
      >
        <MenuRadioGroup
          aria-label={descriptorLabel}
          value={value}
          onValueChange={(next: string) => {
            if (next !== value) traits.changeSelect(descriptor, next);
          }}
        >
          {choices.map((choice) => {
            const description = localizeProviderOptionChoiceDescription(choice, messages);
            return (
              <MenuRadioItem key={choice.id} value={choice.id} closeOnClick>
                <span className="flex items-center gap-3">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">
                      {localizeProviderOptionChoiceLabel(descriptor, choice, messages)}
                    </span>
                    {description ? (
                      <span className="line-clamp-2 text-muted-foreground text-xs">
                        {description}
                      </span>
                    ) : null}
                  </span>
                  {choice.isDefault ? (
                    <span className="text-muted-foreground/70 text-xs">
                      {gt({ context: "marks the default option" })`Default`}
                    </span>
                  ) : null}
                  <MenuRadioItemIndicator />
                </span>
              </MenuRadioItem>
            );
          })}
        </MenuRadioGroup>
      </MenuPopup>
    </Menu>
  );
}

/** A two-state option toggles in place; a menu would add a click for nothing. */
function OptionSwitchRow(props: {
  descriptor: BooleanDescriptor;
  traits: TraitsSelection;
  tabStop: boolean;
}) {
  const gt = useGT();
  const messages = useMessages();
  const { descriptor, traits } = props;
  const descriptorLabel = localizeProviderOptionLabel(descriptor, messages);
  const checked = descriptor.currentValue === true;
  return (
    <label className={cn(OPTION_CHIP, "gap-2 has-focus-visible:bg-foreground/[0.09]")}>
      <OptionRowText
        label={descriptorLabel}
        value={checked ? gt({ context: "option state" })`On` : gt({ context: "option state" })`Off`}
      />
      <Switch
        size="sm"
        checked={checked}
        onCheckedChange={(next) => traits.changeBoolean(descriptor.id, next)}
        aria-label={descriptorLabel}
        data-effort-row
        tabIndex={props.tabStop ? 0 : -1}
      />
    </label>
  );
}

function NoEffortRow() {
  return (
    <div className="flex h-8 items-center px-2 text-muted-foreground text-sm">
      <T>No effort levels</T>
    </div>
  );
}

/** The model picker's effort column: the selected model's levels and its other options. */
export function ComposerEffortColumn(props: { traits: TraitsSelectionInput | null }) {
  const gt = useGT();
  const messages = useMessages();
  const picker = use(DockedPickerContext);
  const visibility = props.traits
    ? getTraitsSectionVisibility({ ...props.traits, resolve: messages })
    : null;
  const controls =
    props.traits && visibility
      ? columnControls(visibility.selectDescriptors, visibility.booleanDescriptors)
      : null;
  const usesSlider =
    controls?.effort?.kind === "select" &&
    !visibility?.modelIsUnavailable &&
    selectableProviderOptionChoices(controls.effort.descriptor).length >= 2;
  return (
    <>
      {!usesSlider ? (
        <div className="shrink-0 px-3 pt-2.5">
          <div className="flex h-7 items-center gap-2 border-b border-border/55 pb-1.5 text-xs font-medium">
            <span className="text-muted-foreground">
              {controls?.effort
                ? localizeProviderOptionLabel(controls.effort.descriptor, messages)
                : controls?.others.length
                  ? gt({ context: "heading for model options" })`Options`
                  : gt({ context: "heading for reasoning effort levels" })`Effort`}
            </span>
            <span className="ms-auto min-w-0 truncate text-muted-foreground text-xs">
              {picker.modelLabel}
            </span>
          </div>
        </div>
      ) : null}
      <div
        className="flex min-h-0 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 pt-2.5 pb-2"
        // Capture, so Up and Down on an option row move rows instead of opening its menu.
        onKeyDownCapture={moveBetweenRows}
      >
        {props.traits ? <EffortLevels traits={props.traits} /> : <NoEffortRow />}
      </div>
    </>
  );
}

const FOOTER_SEGMENT =
  "flex h-6 cursor-pointer items-center justify-center gap-1 px-2 text-muted-foreground text-xs outline-none first:rounded-l-md last:rounded-r-md hover:text-foreground data-checked:bg-input/72 data-checked:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset forced-colors:data-checked:outline-2 forced-colors:data-checked:outline-solid forced-colors:data-checked:-outline-offset-2 forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-dashed forced-colors:focus-visible:-outline-offset-2 forced-colors:data-checked:focus-visible:outline-4 forced-colors:data-checked:focus-visible:outline-double forced-colors:data-checked:focus-visible:-outline-offset-4";

function SpeedSegment(props: {
  checked: boolean;
  label: string;
  /** The untranslated speed name that picks the bolt, when `label` is translated. */
  speed?: string;
  description?: string | undefined;
  onPick: () => void;
}) {
  const speed = props.speed ?? props.label;
  const buttonProps = {
    type: "button",
    role: "radio",
    "aria-checked": props.checked,
    "data-checked": props.checked || undefined,
    className: FOOTER_SEGMENT,
    onClick: props.onPick,
  } as const;
  const content = (
    <>
      {speed === "Fast" || speed === "Ultrafast" ? (
        <FastBolt ultra={speed === "Ultrafast"} />
      ) : null}
      {props.label}
    </>
  );
  if (!props.description) return <button {...buttonProps}>{content}</button>;
  return (
    <SharedTooltipTrigger render={<button {...buttonProps} />} label={props.description}>
      {content}
    </SharedTooltipTrigger>
  );
}

function SpeedControl(props: { traits: TraitsSelectionInput; hideWhenSliderOwns?: boolean }) {
  const gt = useGT();
  const messages = useMessages();
  const traits = useTraitsSelection(props.traits);
  const { effort } = columnControls(traits.selectDescriptors, traits.booleanDescriptors);
  const { speedSelect, fastToggle } = splitSpeed(
    traits.selectDescriptors,
    traits.booleanDescriptors,
  );
  if (traits.modelIsUnavailable || (!speedSelect && !fastToggle)) return null;
  const sliderShowsEffort =
    effort?.kind === "select" && selectableProviderOptionChoices(effort.descriptor).length >= 2;
  const speedChoices = speedSelect ? selectableProviderOptionChoices(speedSelect) : [];
  const sliderCoversAllSpeeds = speedSelect
    ? speedChoices.every(
        (option) =>
          option.id === "default" ||
          option.id === "standard" ||
          option.id === "fast" ||
          option.id === "ultrafast" ||
          option.label === "Standard" ||
          option.label === "Fast" ||
          option.label === "Ultrafast",
      )
    : Boolean(fastToggle);
  // Standard / Fast / Ultrafast toggles live on the slider card; keep the footer pill only for fallback cases.
  if (props.hideWhenSliderOwns && sliderShowsEffort && sliderCoversAllSpeeds) {
    return null;
  }
  const ariaLabel = speedSelect
    ? localizeProviderOptionLabel(speedSelect, messages)
    : fastToggle
      ? localizeProviderOptionLabel(fastToggle, messages)
      : undefined;
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex rounded-lg bg-input/40 p-0.5">
      {speedSelect
        ? speedChoices.map((option) => (
            <SpeedSegment
              key={option.id}
              checked={option.id === traits.selectValue(speedSelect)}
              speed={option.label}
              label={localizeProviderOptionChoiceLabel(speedSelect, option, messages)}
              description={localizeProviderOptionChoiceDescription(option, messages)}
              onPick={() => traits.changeSelect(speedSelect, option.id)}
            />
          ))
        : fastToggle
          ? ([false, true] as const).map((value) => (
              <SpeedSegment
                key={String(value)}
                checked={(fastToggle.currentValue === true) === value}
                speed={value ? "Fast" : "Standard"}
                label={
                  value
                    ? gt({ context: "response speed" })`Fast`
                    : gt({ context: "response speed" })`Standard`
                }
                onPick={() => traits.changeBoolean(fastToggle.id, value)}
              />
            ))
          : null}
    </div>
  );
}

function UltracodeControl(props: { traits: TraitsSelectionInput }) {
  const traits = useTraitsSelection(props.traits);
  const { ultracodeToggle } = splitSpeed(traits.selectDescriptors, traits.booleanDescriptors);
  if (traits.modelIsUnavailable || !ultracodeToggle) return null;
  const on = ultracodeToggle.currentValue === true;
  return (
    <div className="flex rounded-lg bg-input/40 p-0.5">
      <button
        type="button"
        aria-pressed={on}
        data-checked={on || undefined}
        className={FOOTER_SEGMENT}
        onClick={() => traits.changeBoolean(ultracodeToggle.id, !on)}
      >
        <WorkflowIcon aria-hidden="true" className="size-3" />
        {ultracodeToggle.label}
      </button>
    </div>
  );
}

/** Permissions change rarely, so the footer names the mode and nests the choice in a menu. */
function PermissionsMenu(props: {
  runtimeMode: RuntimeMode;
  options: ReadonlyArray<RuntimeModeOption>;
  onChange: (mode: RuntimeMode) => void;
}) {
  const gt = useGT();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const current = props.options.find((option) => option.mode === props.runtimeMode);
  if (!current) return null;
  const CurrentIcon = current.icon;
  return (
    <Menu
      open={menuOpen}
      onOpenChange={setMenuOpen}
      onOpenChangeComplete={(open) => {
        if (open) focusCheckedPermission(triggerRef.current);
      }}
    >
      <MenuTrigger
        render={
          <button
            ref={triggerRef}
            type="button"
            data-composer-permissions-trigger
            aria-label={gt`Permissions: ${{ mode: current.label }}`}
            className={cn(
              "flex h-7 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs outline-none transition-colors hover:bg-foreground/[0.08] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-popup-open:bg-foreground/[0.08]",
              props.runtimeMode === "full-access"
                ? "text-muted-foreground hover:text-foreground codex:text-(--codex-permission-accent) codex:hover:text-(--codex-permission-accent)"
                : "text-muted-foreground hover:text-foreground",
            )}
          />
        }
      >
        <CurrentIcon aria-hidden="true" className="size-3.5" />
        {current.label}
        <ChevronUpIcon aria-hidden="true" className="size-3" />
      </MenuTrigger>
      <MenuPopup
        side="top"
        align="end"
        {...composerFloatingLayerProps}
        onBlur={(event) => {
          // Base UI skips focus-out dismissal when focus returns to the pre-open trigger.
          if (
            event.relatedTarget instanceof Node &&
            !event.currentTarget.contains(event.relatedTarget) &&
            !triggerRef.current?.contains(event.relatedTarget)
          ) {
            setMenuOpen(false);
          }
        }}
        onKeyDown={(event) => {
          const modified = event.shiftKey || event.altKey || event.ctrlKey || event.metaKey;
          if (event.key !== "Tab" || modified) return;
          // Tab past the last footer item hits the popover's guard and focuses its trigger.
          event.preventDefault();
          setMenuOpen(false);
          triggerRef.current?.focus();
        }}
      >
        <ComposerPermissionsSection
          runtimeMode={props.runtimeMode}
          runtimeModeOptions={props.options}
          onRuntimeModeChange={props.onChange}
        />
      </MenuPopup>
    </Menu>
  );
}

/** The model picker's footer: permissions on the left, optional extra speed tiers, and a clear Done action. */
export function ComposerPickerFooter(props: {
  traits: TraitsSelectionInput | null;
  runtimeMode: RuntimeMode;
  runtimeModeOptions: ReadonlyArray<RuntimeModeOption>;
  onRuntimeModeChange: (mode: RuntimeMode) => void;
}) {
  const gt = useGT();
  const picker = use(DockedPickerContext);
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/50 px-2.5 py-2">
      <PermissionsMenu
        runtimeMode={props.runtimeMode}
        options={props.runtimeModeOptions}
        onChange={props.onRuntimeModeChange}
      />
      {props.traits ? <SpeedControl traits={props.traits} hideWhenSliderOwns /> : null}
      {props.traits ? <UltracodeControl traits={props.traits} /> : null}
      <button
        type="button"
        onClick={picker.closePicker}
        className="ms-auto flex h-7 cursor-pointer items-center rounded-full bg-primary px-3.5 font-medium text-primary-foreground text-xs transition-opacity outline-none hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {gt({ context: "button that closes the model picker" })`Done`}
      </button>
    </div>
  );
}
