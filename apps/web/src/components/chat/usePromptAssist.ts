import type {
  EnvironmentId,
  ProjectId,
  ScopedThreadRef,
  PromptOptimizeResult,
  PromptOptimizeStyle,
  PromptPredictSuggestion,
} from "@t3tools/contracts";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { useEffect, useRef, useState } from "react";
import { useStableCallback } from "../../hooks/useStableCallback";
import { promptOptimize, promptPredict } from "../../rpc/promptAssist";
import { appAtomRegistry } from "../../rpc/atomRegistry";
import { environmentThreadDetails } from "../../state/threads";
import { useAtomCommand } from "../../state/use-atom-command";
import { chatActionErrorMessage } from "../ChatView.logic";
import {
  type AppliedOptimization,
  completionSuffix,
  createCompletionCache,
  debounceCompletion,
  originalDraft,
} from "./promptAssist.logic";

type Optimization = {
  job: { draft: string; scope: string; style: PromptOptimizeStyle };
  result?: PromptOptimizeResult;
  error?: string;
};

function recentMessages(ref: ScopedThreadRef | null) {
  if (!ref) return [];
  const rows = appAtomRegistry.get(environmentThreadDetails.visibleTurnItemsAtom(ref));
  const messages: string[] = [];
  for (let i = rows.length - 1; i >= 0 && messages.length < 4; i--) {
    const item = rows[i]!.item;
    if (item.type === "user_message" || item.type === "assistant_message") {
      messages.push(
        `${item.type === "user_message" ? "User" : "Assistant"}: ${item.text.slice(0, 1600)}`,
      );
    }
  }
  return messages.reverse();
}

export function usePromptAssist({
  environmentId,
  projectId,
  cwd,
  targetKey,
  draft,
  available,
  predictionEnabled,
  inlineEligible,
  settledTurnId,
  threadRef,
  replaceDraft,
}: {
  environmentId: EnvironmentId;
  projectId: ProjectId | null;
  cwd: string | null;
  targetKey: string;
  draft: string;
  available: boolean;
  predictionEnabled: boolean;
  inlineEligible: boolean;
  settledTurnId: string | null;
  threadRef: ScopedThreadRef | null;
  replaceDraft: (expected: string, replacement: string) => boolean;
}) {
  const runOptimize = useAtomCommand(promptOptimize, { reportFailure: false });
  const runPredict = useAtomCommand(promptPredict, { reportFailure: false });
  const [optimization, setOptimization] = useState<Optimization | null>(null);
  const [undo, setUndo] = useState<(AppliedOptimization & { scope: string }) | null>(null);
  const [inline, setInline] = useState<{ draft: string; suffix: string } | null>(null);
  const [nextSteps, setNextSteps] = useState<readonly PromptPredictSuggestion[]>([]);
  const scope = JSON.stringify([environmentId, projectId, cwd, targetKey]);
  const lastSettled = useRef({ scope, turn: settledTurnId });
  const predictionScope = JSON.stringify([scope, available && predictionEnabled, settledTurnId]);
  const [session, setSession] = useState(() => ({
    key: predictionScope,
    cache: createCompletionCache(),
  }));
  if (session.key !== predictionScope) {
    setSession({ key: predictionScope, cache: createCompletionCache() });
    setInline(null);
    setNextSteps([]);
  }
  if (nextSteps.length && draft.length) setNextSteps([]);
  if (undo && (undo.scope !== scope || originalDraft(undo, draft) === null)) setUndo(null);
  const job = optimization?.job;
  if (job && (!available || job.scope !== scope || job.draft !== draft)) setOptimization(null);

  function dismissOptimization() {
    setOptimization(null);
  }
  function optimizePrompt(source: string, style: PromptOptimizeStyle) {
    if (available && cwd && source === draft && source.trim())
      setOptimization({ job: { draft: source, scope, style } });
  }
  const generateOptimization = useStableCallback(
    async (source: Optimization["job"], signal: AbortSignal) => {
      if (!cwd || scope !== source.scope || !available || source.draft !== draft) return;
      const reply = await runOptimize(
        {
          environmentId,
          input: {
            cwd,
            projectId,
            draft: source.draft,
            style: source.style,
            threadContext: recentMessages(threadRef).join("\n"),
          },
        },
        { signal },
      );
      if (signal.aborted) return;
      setOptimization((current) =>
        current?.job !== source
          ? current
          : reply._tag === "Success"
            ? { job: source, result: reply.value }
            : { job: source, error: chatActionErrorMessage(squashAtomCommandFailure(reply)) },
      );
    },
  );
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- the preview owns one cancellable generation until the draft, style or target changes
  useEffect(() => {
    if (!job) return;
    const controller = new AbortController();
    void generateOptimization(job, controller.signal);
    return () => controller.abort();
  }, [job, generateOptimization]);
  function applyOptimization() {
    const applied = optimization?.result?.optimizedPrompt;
    if (applied && replaceDraft(draft, applied)) {
      setUndo({ scope, original: draft, applied });
      dismissOptimization();
    }
  }

  const predict = useStableCallback(async (mode: "inline" | "next-steps", signal: AbortSignal) => {
    if (!cwd) return;
    const reply = await runPredict(
      {
        environmentId,
        input: {
          cwd,
          projectId,
          draft,
          mode,
          ...(mode === "next-steps" ? { recentMessages: recentMessages(threadRef) } : {}),
        },
      },
      { signal },
    );
    if (signal.aborted || reply._tag !== "Success") return;
    if (mode === "next-steps") {
      setNextSteps(reply.value.suggestions.slice(0, 3));
    } else if (reply.value.inlineCompletion) {
      const suffix = completionSuffix(draft, reply.value.inlineCompletion);
      session.cache.store(draft, draft + suffix);
      setInline({ draft, suffix });
    }
  });
  const predictInline =
    available && predictionEnabled && inlineEligible && !optimization && draft.trim().length >= 8;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- debounce the inline RPC and cancel in-flight generation as soon as its input changes
  useEffect(() => {
    if (!predictInline) return;
    const cached = session.cache.suffix(draft);
    if (cached !== null) {
      queueMicrotask(() => setInline({ draft, suffix: cached }));
      return;
    }
    return debounceCompletion((signal) => void predict("inline", signal));
  }, [predictInline, draft, session, predict]);
  const predictSteps = available && predictionEnabled && draft.length === 0;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a completed turn requests next steps once, and leaving that empty composer cancels generation
  useEffect(() => {
    if (lastSettled.current.scope !== scope) {
      lastSettled.current = { scope, turn: settledTurnId };
      return;
    }
    if (!settledTurnId || lastSettled.current.turn === settledTurnId) return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (controller.signal.aborted) return;
      lastSettled.current = { scope, turn: settledTurnId };
      if (predictSteps) void predict("next-steps", controller.signal);
    });
    return () => controller.abort();
  }, [scope, settledTurnId, predictSteps, predict, lastSettled]);
  const original = originalDraft(undo, draft);
  const inlineCompletion = predictInline && inline?.draft === draft ? inline.suffix : null;
  return {
    optimization,
    optimizePrompt,
    applyOptimization,
    dismissOptimization,
    canUndo: original !== null && available,
    undoOptimization() {
      if (original !== null && replaceDraft(draft, original)) setUndo(null);
    },
    inlineCompletion,
    acceptInline() {
      return !!inlineCompletion && predictInline && replaceDraft(draft, draft + inlineCompletion);
    },
    dismissInline() {
      setInline(null);
    },
    suggestions: predictSteps ? nextSteps : [],
    insertSuggestion(text: string) {
      if (predictSteps) replaceDraft("", text);
    },
  };
}
