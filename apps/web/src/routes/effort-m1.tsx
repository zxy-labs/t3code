import { createFileRoute } from "@tanstack/react-router";

import { CodexEffortThemeShowcase } from "../components/chat/CodexEffortThemeShowcase";

function EffortM1Route() {
  return <CodexEffortThemeShowcase theme="prism-tide" />;
}

export const Route = createFileRoute("/effort-m1")({
  component: EffortM1Route,
});
