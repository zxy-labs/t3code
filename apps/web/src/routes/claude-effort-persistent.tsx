import { createFileRoute } from "@tanstack/react-router";

import { ClaudeOptimizedEffortSlider } from "../components/chat/ClaudeOptimizedEffortSlider";

function ClaudeEffortPersistentRoute() {
  return <ClaudeOptimizedEffortSlider withPersistent />;
}

export const Route = createFileRoute("/claude-effort-persistent")({
  component: ClaudeEffortPersistentRoute,
});
