/* oxlint-disable t3code/no-untranslated-copy -- Simplified Chinese canvas preview of the Codex model picker */
import { createFileRoute } from "@tanstack/react-router";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { CodexEffortSlider, type CodexEffortSpeedTier } from "../components/chat/CodexEffortSlider";
import { FastBolt } from "../components/chat/EffortGlyph";

const choices = [
  { id: "low", label: "低" },
  { id: "medium", label: "中", isDefault: true },
  { id: "high", label: "高" },
  { id: "xhigh", label: "超高" },
  { id: "max", label: "最高" },
  { id: "ultra", label: "极致" },
  { id: "persistent", label: "持续" },
];

function AstraPreview() {
  const [selected, setSelected] = useState("persistent");
  const [speed, setSpeed] = useState<CodexEffortSpeedTier>("standard");
  const [open, setOpen] = useState(true);

  return (
    <main className="dark grid min-h-dvh place-items-center bg-background p-4 text-foreground">
      <div className="flex h-36 w-full max-w-[272px] flex-col items-end justify-end gap-2.5">
        <section
          aria-label="推理强度"
          className="w-full rounded-2xl border border-border bg-popover px-3.5 py-3 shadow-xl"
          hidden={!open}
        >
          <CodexEffortSlider
            label="推理强度"
            modelLabel="GPT-6.3 Astra"
            choices={choices}
            selectedId={selected}
            speedOptions={[{ tier: "fast", label: "快速" }]}
            activeSpeedTier={speed}
            onPickSpeedTier={setSpeed}
            onSelect={setSelected}
            canResetToDefault={selected !== "medium"}
            onResetToDefault={() => setSelected("medium")}
          />
        </section>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/8 px-3 text-xs hover:bg-white/12"
        >
          {speed === "fast" && <FastBolt ultra={false} />}
          GPT-6.3 Astra
          <span className={selected === "persistent" ? "codex-persistent-label" : "text-white/60"}>
            {choices.find((choice) => choice.id === selected)?.label}
          </span>
          <ChevronDownIcon aria-hidden="true" className="size-3 opacity-60" />
        </button>
      </div>
    </main>
  );
}

export const Route = createFileRoute("/effort-mode-astra")({ component: AstraPreview });
