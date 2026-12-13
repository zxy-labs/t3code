import { createMemoryHistory } from "@tanstack/react-router";
import { scopeProjectRef } from "@t3tools/client-runtime/environment";
import { ProjectId, WS_METHODS } from "@t3tools/contracts";
import { DEFAULT_CLIENT_SETTINGS } from "@t3tools/contracts/settings";
import type * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import { expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { AppRoot } from "~/AppRoot";
// The draft route loads ChatView lazily; importing it here keeps its first transform out of the test's timeout.
import "~/components/ChatView";
import { DraftId, useComposerDraftStore } from "~/composerDraftStore";
import { __setClientSettingsForTests } from "~/hooks/useSettings";
import { readThemePreference, setTheme } from "~/hooks/useTheme";
import { isMacPlatform } from "~/lib/utils";
import { getRouter } from "~/router";
import {
  ENVIRONMENT_ID,
  PROJECT_ID,
  answerRpc,
  installFakeEnvironment,
  type FakeDriver,
} from "../../../test/fakeEnvironment";
import { render } from "../../../test/render";

// The socket is the only fake layer.
vi.mock(
  "../../../../../packages/client-runtime/src/connection/driver.ts",
  async (importOriginal) => {
    const [actual, { fakeDriver }, Layer] = await Promise.all([
      importOriginal<{ readonly ConnectionDriver: Context.Key<unknown, FakeDriver> }>(),
      import("../../../test/fakeEnvironment"),
      import("effect/Layer"),
    ]);
    return { ...actual, layer: Layer.succeed(actual.ConnectionDriver, fakeDriver) };
  },
);

vi.mock(import("~/rpc/requestLatencyState"), async (original) => ({
  ...(await original()),
  trackRpcRequestSent: () => {},
}));

it.each(["light", "codex"] as const)(
  "switches a draft to No project and focuses the project picker (%s)",
  async (theme) => {
    using stack = new DisposableStack();
    const previousTheme = readThemePreference();
    stack.defer(() => setTheme(previousTheme));
    setTheme(theme);
    const scratchProjectId = ProjectId.make("project-scratch");
    using _environment = installFakeEnvironment([], {
      extraProjects: [{ id: scratchProjectId, title: "scratch" }],
      scratchWorkspaceRoot: "/workspace/scratch",
    });
    using _scratchRpc = answerRpc(WS_METHODS.projectsEnsureScratch, () =>
      Effect.succeed({ projectId: scratchProjectId }),
    );
    __setClientSettingsForTests({
      ...DEFAULT_CLIENT_SETTINGS,
      onboardingCompletedAt: "2026-01-01T00:00:00.000Z",
    });

    const emptyDraft = DraftId.make(`draft-scratch-focus-${theme}`);
    useComposerDraftStore
      .getState()
      .setProjectDraftThreadId(scopeProjectRef(ENVIRONMENT_ID, PROJECT_ID), emptyDraft);

    const router = getRouter(createMemoryHistory({ initialEntries: [`/draft/${emptyDraft}`] }));
    await router.load();
    await using _app = await render(<AppRoot router={router} />, {
      // AppRoot brings its own router.
      router: false,
      locale: false,
    });

    if (theme === "codex") {
      const heading = page.getByRole("heading", { name: /What would you like us to build in/ });
      await expect.element(heading).toBeVisible();
      const mod = isMacPlatform(navigator.platform) ? "Meta" : "Control";
      await userEvent.keyboard(`{${mod}>}{Shift>}G{/Shift}{/${mod}}`);
      await expect.element(page.getByPlaceholder("Search refs...")).toBeVisible();
      await userEvent.keyboard("{Escape}{Escape}");
      await heading.getByRole("combobox", { name: "render" }).click();
      await page.getByRole("option", { name: "No project" }).click();
    } else {
      const startScratchButton = page.getByRole("button", { name: "or start without a project" });
      await expect.element(startScratchButton).toBeVisible();
      startScratchButton.element().focus();
      await userEvent.keyboard("{Enter}");
    }

    await expect
      .element(
        page.getByRole("heading", {
          name: theme === "codex" ? "What should we build?" : "What should we work on?",
        }),
      )
      .toBeVisible();
    await vi.waitFor(() => {
      const trigger = document.querySelector<HTMLElement>("[data-draft-project-trigger]");
      expect(trigger?.textContent).toBe(theme === "codex" ? "Choose a project" : "No project");
      expect(document.activeElement).toBe(trigger);
    });
    const picker = page.getByRole("combobox", {
      name: theme === "codex" ? "Choose a project" : "No project",
    });
    await expect.element(picker).toHaveFocus();
    if (theme === "codex") {
      await picker.click();
      await page.getByRole("option", { name: /render/ }).click();
      await expect
        .element(page.getByRole("heading", { name: /What would you like us to build in/ }))
        .toBeVisible();
    }
  },
);
