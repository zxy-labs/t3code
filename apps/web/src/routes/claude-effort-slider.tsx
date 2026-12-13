import { createFileRoute } from "@tanstack/react-router";

import { ClaudeDesktopEffortSlider } from "../components/chat/ClaudeDesktopEffortSlider";

function ClaudeEffortSliderRoute() {
  return <ClaudeDesktopEffortSlider />;
}

export const Route = createFileRoute("/claude-effort-slider")({
  component: ClaudeEffortSliderRoute,
});
