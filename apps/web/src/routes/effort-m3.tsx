import { createFileRoute } from "@tanstack/react-router";

import { CodexEffortThemeShowcase } from "../components/chat/CodexEffortThemeShowcase";

function EffortM3Route() {
  return <CodexEffortThemeShowcase theme="starlight-weave" />;
}

export const Route = createFileRoute("/effort-m3")({
  component: EffortM3Route,
});
