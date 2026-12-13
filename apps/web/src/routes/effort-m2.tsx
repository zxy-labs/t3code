import { createFileRoute } from "@tanstack/react-router";

import { CodexEffortThemeShowcase } from "../components/chat/CodexEffortThemeShowcase";

function EffortM2Route() {
  return <CodexEffortThemeShowcase theme="glacier-aurora" />;
}

export const Route = createFileRoute("/effort-m2")({
  component: EffortM2Route,
});
