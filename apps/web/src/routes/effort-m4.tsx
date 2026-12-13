import { createFileRoute } from "@tanstack/react-router";

import { CodexEffortThemeShowcase } from "../components/chat/CodexEffortThemeShowcase";

function EffortM4Route() {
  return <CodexEffortThemeShowcase theme="cyber-pulse" />;
}

export const Route = createFileRoute("/effort-m4")({
  component: EffortM4Route,
});
