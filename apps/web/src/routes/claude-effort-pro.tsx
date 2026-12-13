import { createFileRoute } from "@tanstack/react-router";

import { ClaudeOptimizedEffortSlider } from "../components/chat/ClaudeOptimizedEffortSlider";

function ClaudeEffortProRoute() {
  return <ClaudeOptimizedEffortSlider />;
}

export const Route = createFileRoute("/claude-effort-pro")({
  component: ClaudeEffortProRoute,
});
