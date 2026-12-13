import {
  ProviderDriverKind,
  ProviderInstanceId,
  type ProviderOptionSelection,
  type ServerProviderModel,
} from "@t3tools/contracts";
import { createModelCapabilities } from "@t3tools/shared/model";
import { useState } from "react";
import { expect, it } from "vite-plus/test";
import { cdp, page, userEvent } from "vite-plus/test/browser";

import "~/index.css";

import { render } from "../../../test/render";
import { ComposerEffortColumn, describeComposerEffort } from "./ComposerModelEffort";
import type { TraitsSelectionInput } from "./TraitsPicker";

// Shaped like Devin over ACP: its session mode comes first, and its reasoning id is its own.
const models: ReadonlyArray<ServerProviderModel> = [
  {
    slug: "fusion",
    name: "Fusion (Claude Opus 5.5 Medium + SWE-2 High)",
    isCustom: false,
    capabilities: createModelCapabilities({
      optionDescriptors: [
        {
          id: "mode",
          label: "Session Mode",
          type: "select",
          currentValue: "bypass",
          options: [
            { id: "code", label: "Code" },
            { id: "plan", label: "Plan" },
            { id: "bypass", label: "Bypass Permissions" },
          ],
        },
        {
          id: "thought_level",
          label: "Thinking",
          type: "select",
          role: "reasoning",
          currentValue: "medium",
          options: [
            { id: "low", label: "Low" },
            { id: "medium", label: "Medium" },
            { id: "high", label: "High" },
          ],
        },
        {
          id: "speed",
          label: "Speed",
          type: "select",
          currentValue: "standard",
          options: [
            { id: "standard", label: "Standard" },
            { id: "fast", label: "Fast" },
          ],
        },
        { id: "auto_approve", label: "Auto-approve tools", type: "boolean", currentValue: false },
      ],
    }),
  },
];

function traitsInput(
  modelOptions: ReadonlyArray<ProviderOptionSelection>,
  onModelOptionsChange: (next: ReadonlyArray<ProviderOptionSelection> | undefined) => void,
): TraitsSelectionInput {
  return {
    provider: ProviderDriverKind.make("acpRegistry"),
    instanceId: ProviderInstanceId.make("devin"),
    models,
    model: "fusion",
    modelOptions,
    onModelOptionsChange,
  };
}

function Column() {
  const [options, setOptions] = useState<ReadonlyArray<ProviderOptionSelection>>([]);
  const traits = traitsInput(options, (next) => setOptions(next ?? []));
  return (
    <>
      <div data-model-picker-effort>
        <ComposerEffortColumn traits={traits} />
      </div>
      <p role="status">{describeComposerEffort(traits, "bars", "sm").suffix}</p>
    </>
  );
}

it("draws an agent's reasoning as bars and keeps its mode out of the levels", async () => {
  await using screen = await render(<Column />, { router: false }); // no routes involved
  const status = screen.getByRole("status");
  expect(status.element().querySelector("[data-composer-effort-glyph]")).not.toBeNull();
  await expect.element(status).toHaveTextContent("");

  const levels = screen.getByRole("radiogroup", { name: "Thinking" });
  await expect.element(levels.getByRole("radio")).toHaveLength(3);
  await expect.element(screen.getByRole("radio", { name: "Plan" })).not.toBeInTheDocument();

  // Up and Down walk from the levels through the option rows without opening their menus.
  await userEvent.tab();
  await expect.element(screen.getByRole("radio", { name: "Medium" })).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
  const speed = screen.getByRole("button", { name: "Speed: Standard" });
  await expect.element(speed).toHaveFocus();
  await expect.element(page.getByRole("menuitemradio")).not.toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("menuitemradio", { name: "Standard" })).toHaveFocus();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("menuitemradio")).not.toBeInTheDocument();
  await expect.element(speed).toHaveFocus();

  await userEvent.click(screen.getByText("Auto-approve tools"));
  await expect
    .element(screen.getByRole("switch", { name: "Auto-approve tools" }))
    .toHaveAttribute("aria-checked", "true");

  await userEvent.click(screen.getByRole("button", { name: "Session Mode: Bypass Permissions" }));
  await userEvent.click(page.getByRole("menuitemradio", { name: "Plan" }));
  await expect
    .element(screen.getByRole("button", { name: "Session Mode: Plan" }))
    .toBeInTheDocument();
  await expect.element(page.getByRole("menuitemradio")).not.toBeInTheDocument();
});

function PersistentColumn() {
  const [modelOptions, setOptions] = useState<ReadonlyArray<ProviderOptionSelection>>([]);
  const traits = {
    provider: ProviderDriverKind.make("codex"),
    instanceId: ProviderInstanceId.make("codex"),
    model: "gpt-6.3-astra",
    models: [
      {
        slug: "gpt-6.3-astra",
        name: "GPT-6.3 Astra",
        isCustom: false,
        capabilities: createModelCapabilities({
          optionDescriptors: [
            {
              id: "reasoningEffort",
              label: "Reasoning",
              type: "select",
              currentValue: "medium",
              options: [
                { id: "medium", label: "Medium", isDefault: true },
                { id: "high", label: "High" },
                { id: "ultra", label: "Ultra" },
                { id: "persistent", label: "persistent" },
              ],
            },
          ],
        }),
      },
    ],
    modelOptions,
    onModelOptionsChange: (next) => setOptions(next ?? []),
  } satisfies TraitsSelectionInput;
  return (
    <>
      <ComposerEffortColumn traits={traits} />
      <p role="note">{describeComposerEffort(traits, "label", "sm").suffix}</p>
    </>
  );
}

it("keeps Persistent out of normal slider navigation and restores the last effort", async () => {
  await using screen = await render(<PersistentColumn />, { router: false }); // no routes involved
  const ultra = screen.getByRole("radio", { name: "Ultra" });
  const persistent = screen.getByRole("button", { name: "Persistent" });
  await userEvent.tab();
  await userEvent.keyboard("{End}");
  await expect.element(ultra).toHaveAttribute("aria-checked", "true");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "false");
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "false");
  await expect.element(ultra).toHaveAttribute("aria-checked", "true");
});

it("requires a hold to enter Persistent and commits the return level on release", async () => {
  await using screen = await render(
    <div className="w-72">
      <PersistentColumn />
    </div>,
    { router: false }, // no routes involved
  );
  const ultra = screen.getByRole("radio", { name: "Ultra" });
  const persistent = screen.getByRole("button", { name: "Persistent" });
  const high = screen.getByRole("radio", { name: "High" });
  const committed = screen.getByRole("note");
  const frame = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 };
  const mouse = (type: "mousePressed" | "mouseMoved" | "mouseReleased", box: DOMRect) => {
    return cdp().send("Input.dispatchMouseEvent", {
      type,
      x: frame.left + box.left + box.width / 2,
      y: frame.top + box.top + box.height / 2,
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      clickCount: 1,
    });
  };
  const drag = async (action: "release" | "hold") => {
    const target = persistent.element().getBoundingClientRect();
    await mouse("mousePressed", ultra.element().getBoundingClientRect());
    try {
      await mouse("mouseMoved", target);
      await expect.element(screen.getByRole("status")).toBeVisible();
      if (action === "hold") {
        await expect
          .element(persistent, { timeout: 3_000 })
          .toHaveAttribute("aria-pressed", "true");
      }
    } finally {
      await mouse("mouseReleased", target);
    }
  };

  await drag("release");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "false");
  await expect.element(ultra).toHaveAttribute("aria-checked", "true");
  await drag("hold");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(persistent);
  await expect.element(ultra).toHaveAttribute("aria-checked", "true");

  const target = high.element().getBoundingClientRect();
  await userEvent.click(persistent);
  await expect.element(committed).toHaveTextContent("Persistent");
  await mouse("mousePressed", persistent.element().getBoundingClientRect());
  try {
    await mouse("mouseMoved", target);
    await expect.element(high).toHaveAttribute("aria-checked", "true");
    await expect.element(committed).toHaveTextContent("Persistent");
  } finally {
    await mouse("mouseReleased", target);
  }
  await expect.element(committed).toHaveTextContent("High");
  await expect.element(persistent).toHaveAttribute("aria-pressed", "false");
});
