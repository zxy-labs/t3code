import { describe, expect, it, vi } from "vite-plus/test";
import {
  completionSuffix,
  createCompletionCache,
  debounceCompletion,
  inlinePredictionKey,
  originalDraft,
} from "./promptAssist.logic";

describe("prompt assist", () => {
  it("reuses only a matching continuation and evicts the least recently used prefix", () => {
    const cache = createCompletionCache(2);
    cache.store("Add tests", "Add tests for login");
    cache.store("Fix the", "Fix the parser");
    expect(cache.suffix("Add tests for")).toBe(" login");
    cache.store("Show the", "Show the logs");
    expect(cache.suffix("Fix the")).toBeNull();
    expect(cache.suffix("Add tests of")).toBeNull();
    expect(cache.suffix("Add tests for login")).toBeNull();
  });
  it("cancels a pending debounce and interrupts an already dispatched request", () => {
    vi.useFakeTimers();
    try {
      const send = vi.fn<(signal: AbortSignal) => void>();
      const cancelFirst = debounceCompletion(send);
      vi.advanceTimersByTime(449);
      cancelFirst();
      const cancelSecond = debounceCompletion(send);
      vi.advanceTimersByTime(449);
      expect(send).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(send).toHaveBeenCalledTimes(1);
      const signal = send.mock.calls[0]![0];
      expect(signal.aborted).toBe(false);
      cancelSecond();
      expect(signal.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
  it("leaves Tab and Escape to menus, selections, IME and modified shortcuts", () => {
    const tab = {
      key: "Tab",
      shiftKey: false,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      isComposing: false,
    };
    expect(inlinePredictionKey(tab, false, true)).toBe("Tab");
    expect(inlinePredictionKey(tab, true, true)).toBeNull();
    expect(inlinePredictionKey({ ...tab, key: "Escape" }, true, true)).toBeNull();
    expect(inlinePredictionKey(tab, false, false)).toBeNull();
    expect(inlinePredictionKey({ ...tab, shiftKey: true }, false, true)).toBeNull();
    expect(inlinePredictionKey({ ...tab, isComposing: true }, false, true)).toBeNull();
  });
  it("restores the exact original draft and protects subsequent edits", () => {
    const snapshot = { original: "  Line one\nline two  ", applied: "Revised" };
    expect(originalDraft(snapshot, "Revised")).toBe(snapshot.original);
    expect(originalDraft(snapshot, "Revised again")).toBeNull();
  });
  it("restores trimmed word spacing without inserting a space before punctuation", () => {
    expect(completionSuffix("Add tests", "for login")).toBe(" for login");
    expect(completionSuffix("Add tests ", "for login")).toBe("for login");
    expect(completionSuffix("Call parse", "(input)")).toBe("(input)");
    expect(completionSuffix("检查", "代码")).toBe("代码");
  });
});
