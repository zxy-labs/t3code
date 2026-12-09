import { expect, it, vi } from "vite-plus/test";
import { EnvironmentId, ThreadId } from "@t3tools/contracts";
import { injectProbe } from "@t3tools/shared/designCanvasProbe";
import { useComposerDraftStore } from "~/composerDraftStore";
import { render } from "../../../test/render";
import "~/index.css";
import DesignCanvas from "./DesignCanvas";
import { writeStyles } from "./transport";

vi.mock(import("./transport"), () => ({
  readDocument: async ({ target }) =>
    injectProbe(
      '<!doctype html><html><head><style>html,body,button{margin:0;width:100%;height:100%}</style></head><body><script type="module" src="/entry.js"></script></body></html>',
      new URL(target),
    ),
  readResource: async ({ target }) => ({
    mime: "application/javascript",
    data: btoa(
      target.endsWith("/entry.js")
        ? 'import "./button.js";'
        : `const button=document.createElement("button"); button.setAttribute("data-source","src/App.tsx:2"); button.textContent="Save"; document.body.append(button); addEventListener("message",e=>{if(e.data==="read-gap")e.ports[0].postMessage(button.style.gap);});`,
    ),
  }),
  writeStyles: vi.fn(async () => ({
    applied: true,
    filePath: "src/App.tsx",
    summary: "Updated button",
  })),
}));
vi.mock(import("../preview/useDiscoveredLocalServers"), async (original) => ({
  ...(await original()),
  useDiscoveredLocalServers: () => [],
}));
vi.mock(import("~/state/session"), async (original) => ({
  ...(await original()),
  useEnvironmentScope: () => true,
}));
it("picks a button in an isolated frame, previews changes, and hands them to its thread draft", async () => {
  const ref = {
    environmentId: EnvironmentId.make("canvas-env"),
    threadId: ThreadId.make("canvas-thread"),
  };
  useComposerDraftStore.getState().setPrompt(ref, "Existing draft");
  await using screen = await render(
    <div style={{ width: 600, height: 720 }}>
      <DesignCanvas threadRef={ref} draftTarget={ref} configuredUrls={[]} />
    </div>,
  );
  await screen.getByLabelText("Local server URL").fill("localhost:5173");
  await screen.getByRole("button", { name: "Open", exact: true }).click();
  await screen.getByTitle("Desktop (1440 × 900)").click({ force: true });
  await screen.getByRole("textbox", { name: "gap", exact: true }).fill("12px");
  const frame = screen.container.querySelector("iframe");
  const readGap = () =>
    new Promise<string>((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = (e) => {
        port1.close();
        resolve(e.data);
      };
      frame?.contentWindow?.postMessage("read-gap", "*", [port2]);
    });
  expect(await readGap()).toBe("12px");
  await screen.getByRole("button", { name: "Apply to source" }).click();
  expect(writeStyles).toHaveBeenCalledWith(
    ref.environmentId,
    expect.objectContaining({
      threadId: ref.threadId,
      filePath: "src/App.tsx",
      line: 2,
      styles: { gap: "12px" },
    }),
  );
  await screen.getByRole("button", { name: "Send to agent" }).click();
  const draft = useComposerDraftStore.getState().getComposerDraft(ref)?.prompt;
  expect(draft).toContain("Existing draft\n\n");
  expect(draft).toContain('"to": "12px"');
  await screen.getByRole("button", { name: "Reset", exact: true }).click();
  expect(await readGap()).toBe("");
  await expect.element(screen.getByRole("button", { name: "Apply to source" })).toBeDisabled();
});
