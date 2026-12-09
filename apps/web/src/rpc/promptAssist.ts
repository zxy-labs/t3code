import { createEnvironmentRpcCommand } from "@t3tools/client-runtime/state/runtime";
import { WS_METHODS } from "@t3tools/contracts";
import { connectionAtomRuntime } from "../connection/runtime";

export const promptOptimize = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "composer:prompt-optimize",
  tag: WS_METHODS.promptOptimize,
});

export const promptPredict = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "composer:prompt-predict",
  tag: WS_METHODS.promptPredict,
});
