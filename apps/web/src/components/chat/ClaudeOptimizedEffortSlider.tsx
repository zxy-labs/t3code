/* oxlint-disable t3code/no-untranslated-copy -- standalone Chinese design preview */
import { GTProvider } from "gt-react";
import { useState } from "react";

import { ClaudeEffortPanel } from "./ClaudeEffortPanel";
import type { CodexEffortSpeedTier } from "./CodexEffortSlider";

const CHOICES = [
  { id: "low", label: "低", description: "轻量直觉回答，几乎不额外消耗思考时间。" },
  { id: "medium", label: "中", description: "速度与推理均衡，适合大多数日常开发任务。" },
  { id: "high", label: "高", description: "更扎实的上下文分析与边界条件检查。" },
  { id: "xhigh", label: "超高", description: "跨文件复杂修改与深度排查，推理更连贯。" },
  { id: "max", label: "最高", description: "充分释放长链推理能力，适合架构攻坚。" },
  { id: "ultra", label: "极致", description: "无上限深度推演与校验，适合高难度任务。" },
];

const PERSISTENT = {
  id: "persistent",
  label: "持续",
  description: "持续推演并校验结果，会更快消耗额度。",
};
const SPEEDS = [
  { tier: "fast", label: "快速", description: "像素扩散加快至 1.6 倍", badge: "1.6×" },
  { tier: "ultrafast", label: "极速", description: "像素扩散加快至 2.5 倍", badge: "2.5×" },
] as const;

export function ClaudeOptimizedEffortSlider({
  withPersistent = false,
}: {
  readonly withPersistent?: boolean;
}) {
  const [selectedId, setSelectedId] = useState("ultra");
  const [speedTier, setSpeedTier] = useState<CodexEffortSpeedTier>("standard");
  const model = withPersistent ? "6.3 Astra" : "6.2 Sol";
  const choices = withPersistent ? [...CHOICES, PERSISTENT] : CHOICES;
  const choice = choices.find((item) => item.id === selectedId)!;
  const persistent = selectedId === PERSISTENT.id;
  const speedInfo = SPEEDS.find((item) => item.tier === speedTier);
  const isBoosted = !!speedInfo;

  return (
    <div className="ccs-stage">
      <div className="ccs-stack">
        <GTProvider locale="zh">
          <ClaudeEffortPanel
            preview
            speedBadge={speedInfo?.badge}
            modelLabel={model}
            label="推理强度"
            choices={choices}
            selectedId={selectedId}
            onSelect={setSelectedId}
            standardSpeedLabel="标准"
            standardSpeedDescription={persistent ? "像素循环回流" : "原版扩散节奏"}
            speedOptions={
              persistent
                ? SPEEDS.map((item) => ({ ...item, description: `像素回流加快至 ${item.badge}` }))
                : SPEEDS
            }
            activeSpeedTier={speedTier}
            onPickSpeedTier={setSpeedTier}
            canResetToDefault
            onResetToDefault={() => {
              setSelectedId("high");
              setSpeedTier("standard");
            }}
          />
        </GTProvider>

        <button
          type="button"
          className={`ccs-pill${persistent || selectedId === "ultra" || isBoosted ? " is-ultra" : ""}`}
          aria-label={`${model} ${choice.label} ${speedInfo?.label ?? "标准"}`}
          onClick={() =>
            setSpeedTier(
              speedTier === "standard" ? "fast" : speedTier === "fast" ? "ultrafast" : "standard",
            )
          }
        >
          <svg
            className="ccs-pill__gauge"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            {isBoosted ? (
              <path d="M9.3 1.4 3.4 9h4.1l-.9 5.6L12.6 7H8.5l.8-5.6Z" />
            ) : (
              <path d="M8 2.4a5.6 5.6 0 1 0 5.6 5.6A5.6 5.6 0 0 0 8 2.4Zm0 1.4a4.2 4.2 0 1 1-4.2 4.2A4.2 4.2 0 0 1 8 3.8Zm2.4 2.1L7.3 8.1a1 1 0 1 0 1.2 1.5l1.9-3.7Z" />
            )}
          </svg>
          <span>
            {model} · {choice.label}
            {isBoosted ? ` · ${speedInfo.label}` : ""}
          </span>
        </button>
      </div>
    </div>
  );
}
