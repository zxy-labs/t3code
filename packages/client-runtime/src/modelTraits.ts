import type {
  ModelSelection,
  ProviderOptionChoice,
  ProviderOptionDescriptor,
} from "@t3tools/contracts";
import {
  buildProviderOptionSelectionsFromDescriptors,
  getProviderOptionCurrentLabel,
  getProviderOptionCurrentValue,
  isClaudeUltrathinkPrompt,
} from "@t3tools/shared/model";
import { REASONING_EFFORT_OPTION_IDS } from "./state/threadExecution.ts";
import { mFallback, msg, type M, type Msg } from "gt-i18n";

const DESCRIPTOR_LABELS_BY_LABEL: Readonly<Record<string, string | Msg>> = {
  Reasoning: msg({ context: "model option name" })`Reasoning`,
  "Reasoning effort": msg("Reasoning effort"),
  "Reasoning Effort": msg({ context: "model option name" })`Reasoning Effort`,
  Effort: msg({ context: "model option name" })`Effort`,
  "Thought Level": msg({ context: "model option name" })`Thought Level`,
  "Cyber Access": msg({ context: "Codex model access program option" })`Cyber Access`,
  "Service Tier": msg({ context: "model response speed tier option" })`Service Tier`,
  "Fast Mode": msg({ context: "model fast mode toggle" })`Fast Mode`,
  "Context Window": msg({ context: "model context window option" })`Context Window`,
  Thinking: msg({ context: "model thinking option" })`Thinking`,
  Agent: msg({ context: "model option name" })`Agent`,
  Mode: msg({ context: "agent session mode option" })`Mode`,
  "Session Mode": msg({ context: "agent session mode option" })`Session Mode`,
};

const PERSISTENT_EFFORT = msg({ context: "reasoning effort level" })`Persistent`;

const CHOICE_LABELS_BY_DESCRIPTOR_AND_LABEL: Readonly<
  Record<string, Readonly<Record<string, string | Msg>>>
> = {
  reasoningEffort: {
    persistent: PERSISTENT_EFFORT,
    Persistent: PERSISTENT_EFFORT,
  },
  serviceTier: {
    Standard: msg({ context: "response speed" })`Standard`,
    Fast: msg({ context: "response speed" })`Fast`,
    Ultrafast: msg({ context: "response speed" })`Ultrafast`,
  },
  cyberAccessProgram: {
    Standard: msg({ context: "model access program choice" })`Standard`,
    "Daybreak Blue": msg({ context: "Codex cyber access program" })`Daybreak Blue`,
    "Daybreak Red": msg({ context: "Codex cyber access program" })`Daybreak Red`,
  },
};

const COMMON_CHOICE_LABELS_BY_LABEL: Readonly<Record<string, string | Msg>> = {
  None: msg({ context: "reasoning effort level" })`None`,
  Off: msg({ context: "reasoning effort level" })`Off`,
  Minimal: msg({ context: "reasoning effort level" })`Minimal`,
  "Extra Low": msg({ context: "reasoning effort level" })`Extra Low`,
  Low: msg({ context: "reasoning effort level" })`Low`,
  Medium: msg({ context: "reasoning effort level" })`Medium`,
  High: msg({ context: "reasoning effort level" })`High`,
  "Extra High": msg({ context: "reasoning effort level" })`Extra High`,
  Max: msg({ context: "reasoning effort level" })`Max`,
  Ultra: msg({ context: "reasoning effort level" })`Ultra`,
  Default: msg({ context: "model option choice" })`Default`,
  Standard: msg({ context: "model option choice" })`Standard`,
  Auto: msg({ context: "model option choice" })`Auto`,
  Adaptive: msg({ context: "reasoning effort level" })`Adaptive`,
  Fast: msg({ context: "response speed" })`Fast`,
  Ultrafast: msg({ context: "response speed" })`Ultrafast`,
  Unknown: msg({ context: "model option choice" })`Unknown`,
};

const CHOICE_DESCRIPTIONS_BY_TEXT: Readonly<Record<string, string | Msg>> = {
  "2x speed, increased usage": msg("2x speed, increased usage"),
  "Even faster, more expensive": msg("Even faster, more expensive"),
  "xhigh effort plus multi-agent workflow orchestration": msg(
    "xhigh effort plus multi-agent workflow orchestration",
  ),
};

export function localizeProviderOptionLabel(
  descriptor: Pick<ProviderOptionDescriptor, "id" | "label">,
  resolve: M = mFallback,
): string {
  const translated = DESCRIPTOR_LABELS_BY_LABEL[descriptor.label];
  return translated !== undefined ? resolve(translated) : descriptor.label;
}

export function localizeProviderOptionChoiceLabel(
  descriptor: Pick<ProviderOptionDescriptor, "id">,
  choice: Pick<ProviderOptionChoice, "id" | "label">,
  resolve: M = mFallback,
): string {
  const scoped = CHOICE_LABELS_BY_DESCRIPTOR_AND_LABEL[descriptor.id]?.[choice.label];
  if (scoped !== undefined) return resolve(scoped);
  const common = COMMON_CHOICE_LABELS_BY_LABEL[choice.label];
  return common !== undefined ? resolve(common) : choice.label;
}

export function localizeProviderOptionChoiceDescription(
  choice: Pick<ProviderOptionChoice, "description">,
  resolve: M = mFallback,
): string | undefined {
  if (!choice.description) return choice.description;
  const translated = CHOICE_DESCRIPTIONS_BY_TEXT[choice.description];
  return translated !== undefined ? resolve(translated) : choice.description;
}

export function localizeProviderOptionCurrentLabel(
  descriptor: ProviderOptionDescriptor | null | undefined,
  selection?: ModelSelection | null,
  reportedSelection?: ModelSelection | null,
  resolve: M = mFallback,
): string | undefined {
  if (!descriptor) return undefined;
  if (descriptor.type === "boolean") {
    return typeof descriptor.currentValue === "boolean"
      ? descriptor.currentValue
        ? resolve(msg({ context: "option state" })`On`)
        : resolve(msg({ context: "option state" })`Off`)
      : undefined;
  }
  const raw = getProviderOptionCurrentLabel(descriptor, selection, reportedSelection);
  if (raw === undefined) return undefined;
  return localizeProviderOptionChoiceLabel(descriptor, { id: raw, label: raw }, resolve);
}

const REASONING_DESCRIPTOR_IDS: ReadonlySet<string> = new Set([
  ...REASONING_EFFORT_OPTION_IDS,
  "thinking",
]);

/** The model's reasoning control: a known effort id, or a select its agent marked as reasoning. */
export function isReasoningControl(descriptor: ProviderOptionDescriptor): boolean {
  return (
    (descriptor.type === "select" && descriptor.role === "reasoning") ||
    REASONING_DESCRIPTOR_IDS.has(descriptor.id)
  );
}

export function isReasoningSelect(
  descriptor: ProviderOptionDescriptor,
): descriptor is Extract<ProviderOptionDescriptor, { type: "select" }> {
  return descriptor.type === "select" && isReasoningControl(descriptor);
}

export function replaceDescriptorCurrentValue(
  descriptors: ReadonlyArray<ProviderOptionDescriptor>,
  descriptorId: string,
  currentValue: string | boolean | undefined,
): ReadonlyArray<ProviderOptionDescriptor> {
  return descriptors.map((descriptor) =>
    descriptor.id !== descriptorId
      ? descriptor
      : descriptor.type === "boolean"
        ? {
            ...descriptor,
            ...(typeof currentValue === "boolean" ? { currentValue } : {}),
          }
        : {
            ...descriptor,
            ...(typeof currentValue === "string" ? { currentValue } : {}),
          },
  );
}

export function getDescriptorStringValue(
  descriptor: Extract<ProviderOptionDescriptor, { type: "select" }> | null,
  selection?: ModelSelection | null,
  reportedSelection?: ModelSelection | null,
): string | null {
  if (!descriptor) {
    return null;
  }
  const value = getProviderOptionCurrentValue(descriptor, selection, reportedSelection);
  return typeof value === "string" ? value : null;
}

// Prompt-injected levels such as Ultrathink still work when typed, but pickers do not offer them.
export function selectableProviderOptionChoices(
  descriptor: Extract<ProviderOptionDescriptor, { type: "select" }>,
) {
  return descriptor.options.filter(
    (option) => !descriptor.promptInjectedValues?.includes(option.id),
  );
}

export function getPromptControlledTraits(
  descriptors: ReadonlyArray<ProviderOptionDescriptor>,
  prompt: string,
  allowPromptInjectedEffort = true,
) {
  const primarySelectDescriptor =
    descriptors.find((descriptor) => descriptor.type === "select") ?? null;
  const ultrathinkPromptControlled =
    allowPromptInjectedEffort &&
    (primarySelectDescriptor?.promptInjectedValues?.length ?? 0) > 0 &&
    isClaudeUltrathinkPrompt(prompt);
  const ultrathinkInBodyText =
    ultrathinkPromptControlled && isClaudeUltrathinkPrompt(prompt.replace(/^Ultrathink:\s*/i, ""));
  return { primarySelectDescriptor, ultrathinkPromptControlled, ultrathinkInBodyText };
}

export function getTraitSelectChange(
  selected: ReturnType<typeof getPromptControlledTraits> & {
    descriptors: ReadonlyArray<ProviderOptionDescriptor>;
  },
  descriptor: Extract<ProviderOptionDescriptor, { type: "select" }>,
  prompt: string,
  value: string,
) {
  if (!value || descriptor.promptInjectedValues?.includes(value)) return null;
  const isPrimary = descriptor.id === selected.primarySelectDescriptor?.id;
  if (isPrimary && selected.ultrathinkInBodyText) return null;
  return {
    prompt:
      isPrimary && selected.ultrathinkPromptControlled
        ? prompt.replace(/^Ultrathink:\s*/i, "")
        : prompt,
    modelOptions: buildProviderOptionSelectionsFromDescriptors(
      replaceDescriptorCurrentValue(selected.descriptors, descriptor.id, value),
    ),
  };
}

export function buildTraitsTriggerDisplay(
  input: {
    descriptors: ReadonlyArray<ProviderOptionDescriptor>;
    primarySelectDescriptorId: string | null;
    ultrathinkPromptControlled: boolean;
    modelSelection?: ModelSelection | null;
    reportedModelSelection?: ModelSelection | null | undefined;
  },
  resolve: M = mFallback,
): {
  label: string;
  /** "Fast" or "Ultrafast" when a speed option is on. */
  speedLabel: string | null;
  ultracode: boolean;
} {
  let fastModeFallbackLabel: string | null = null;
  let speedLabel: string | null = null;
  let reasoningLabelIndex = -1;
  let ultracodeLabelIndex = -1;
  const labels: Array<string> = [];
  for (const descriptor of input.descriptors) {
    if (descriptor.id === "fastMode" && descriptor.type === "boolean") {
      speedLabel = descriptor.currentValue === true ? "Fast" : null;
      fastModeFallbackLabel = speedLabel ?? resolve(msg({ context: "model speed tier" })`Normal`);
      continue;
    }
    if (descriptor.id === "ultracode" && descriptor.type === "boolean") {
      if (descriptor.currentValue === true) {
        ultracodeLabelIndex = labels.length;
        labels.push(descriptor.label);
      }
      continue;
    }
    if (descriptor.id === "serviceTier" && descriptor.type === "select") {
      const currentValue = getProviderOptionCurrentValue(descriptor);
      const fastTier = descriptor.options.find(({ label }) => label === "Fast");
      const ultrafastTier = descriptor.options.find(({ label }) => label === "Ultrafast");
      if (
        ((fastTier || ultrafastTier) && currentValue === "default") ||
        (fastTier && currentValue === fastTier.id) ||
        (ultrafastTier && currentValue === ultrafastTier.id)
      ) {
        speedLabel =
          ultrafastTier && currentValue === ultrafastTier.id
            ? "Ultrafast"
            : fastTier && currentValue === fastTier.id
              ? "Fast"
              : null;
        const selectedTier = descriptor.options.find(({ id }) => id === currentValue);
        fastModeFallbackLabel = selectedTier
          ? localizeProviderOptionChoiceLabel(descriptor, selectedTier, resolve)
          : resolve(msg({ context: "model speed tier" })`Normal`);
        continue;
      }
    }
    const label =
      input.ultrathinkPromptControlled && descriptor.id === input.primarySelectDescriptorId
        ? "Ultrathink"
        : descriptor.type === "boolean"
          ? descriptor.currentValue === true
            ? resolve(msg`${{ label: localizeProviderOptionLabel(descriptor, resolve) }} On`)
            : resolve(msg`${{ label: localizeProviderOptionLabel(descriptor, resolve) }} Off`)
          : (localizeProviderOptionCurrentLabel(
              descriptor,
              input.modelSelection,
              input.reportedModelSelection,
              resolve,
            ) ??
            (descriptor.id === "thinking"
              ? localizeProviderOptionLabel(descriptor, resolve)
              : null));
    if (typeof label === "string" && label.length > 0) {
      if (reasoningLabelIndex === -1 && isReasoningSelect(descriptor)) {
        reasoningLabelIndex = labels.length;
      }
      labels.push(label);
    }
  }

  const ultracode = ultracodeLabelIndex >= 0;
  if (labels.length === 0 && fastModeFallbackLabel !== null) {
    return { label: fastModeFallbackLabel, speedLabel, ultracode };
  }
  if (speedLabel) {
    const localizedSpeedLabel =
      speedLabel === "Ultrafast"
        ? resolve(msg({ context: "response speed" })`Ultrafast`)
        : resolve(msg({ context: "response speed" })`Fast`);
    if (reasoningLabelIndex >= 0) {
      labels[reasoningLabelIndex] = `${labels[reasoningLabelIndex]} ${localizedSpeedLabel}`;
    } else {
      labels.push(localizedSpeedLabel);
    }
  }
  return { label: labels.join(" · "), speedLabel, ultracode };
}
