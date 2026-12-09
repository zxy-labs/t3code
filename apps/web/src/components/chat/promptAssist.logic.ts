export function createCompletionCache(capacity = 16) {
  const entries = new Map<string, string>();
  function store(prefix: string, completed: string) {
    entries.delete(prefix);
    entries.set(prefix, completed);
    if (entries.size > capacity) entries.delete(entries.keys().next().value!);
  }
  return {
    store,
    suffix(draft: string) {
      for (const [prefix, completed] of entries) {
        if (draft.startsWith(prefix) && completed.startsWith(draft) && completed !== draft) {
          store(prefix, completed);
          return completed.slice(draft.length);
        }
      }
      return null;
    },
  };
}

export function debounceCompletion(request: (signal: AbortSignal) => void) {
  const controller = new AbortController();
  const timer = setTimeout(() => request(controller.signal), 450);
  return () => {
    clearTimeout(timer);
    controller.abort();
  };
}

// Generation trims the suffix. Restore the word boundary when neither side contains punctuation.
export function completionSuffix(draft: string, suffix: string) {
  return /[\p{Script=Latin}\p{N}]$/u.test(draft) && /^[\p{Script=Latin}\p{N}]/u.test(suffix)
    ? ` ${suffix}`
    : suffix;
}

export function inlinePredictionKey(
  event: Pick<KeyboardEvent, "key" | "shiftKey" | "metaKey" | "altKey" | "ctrlKey" | "isComposing">,
  menuOpen: boolean,
  atEnd: boolean,
) {
  if (
    menuOpen ||
    !atEnd ||
    event.isComposing ||
    event.shiftKey ||
    event.metaKey ||
    event.altKey ||
    event.ctrlKey
  )
    return null;
  return event.key === "Tab" || event.key === "Escape" ? event.key : null;
}

export interface AppliedOptimization {
  original: string;
  applied: string;
}

export function originalDraft(snapshot: AppliedOptimization | null, draft: string) {
  return snapshot?.applied === draft ? snapshot.original : null;
}
