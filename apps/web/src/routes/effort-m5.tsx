import { createFileRoute } from "@tanstack/react-router";

import { CodexEffortThemeShowcase } from "../components/chat/CodexEffortThemeShowcase";

function EffortM5Route() {
  return <CodexEffortThemeShowcase theme="iridescent-loom" />;
}

export const Route = createFileRoute("/effort-m5")({
  component: EffortM5Route,
});
