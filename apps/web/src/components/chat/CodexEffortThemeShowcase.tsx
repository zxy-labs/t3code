/* oxlint-disable t3code/no-untranslated-copy -- temporary canvas review showcase in Simplified Chinese */
import { useEffect, useState } from "react";

import {
  CodexEffortSlider,
  type CodexEffortChoice,
  type CodexEffortSpeedOption,
  type CodexEffortSpeedTier,
} from "./CodexEffortSlider";
import type { CodexEffortPixelTheme } from "./codexEffortPixelThemes";

const DEMO_CHOICES: ReadonlyArray<CodexEffortChoice> = [
  { id: "low", label: "低" },
  { id: "medium", label: "中", isDefault: true },
  { id: "high", label: "高" },
  { id: "xhigh", label: "超高" },
  { id: "highest", label: "最高" },
  { id: "extreme", label: "极致" },
];

const DEMO_SPEED_OPTIONS: ReadonlyArray<CodexEffortSpeedOption> = [
  { tier: "fast", label: "快速" },
  { tier: "ultrafast", label: "极速" },
];

const THEME_META: Readonly<
  Record<
    CodexEffortPixelTheme,
    {
      readonly badge: string;
      readonly title: string;
      readonly colorTag: string;
      readonly subtitle: string;
    }
  >
> = {
  "prism-tide": {
    badge: "母版变体 01",
    title: "棱镜潮汐",
    colorTag: "Gemini 冰蓝→钴蓝→极光",
    subtitle: "斜向阶梯像素光浪与顶边冰晶高光，六档冷色层次分明",
  },
  "glacier-aurora": {
    badge: "母版变体 02",
    title: "极地冰晶",
    colorTag: "钛银→冰青→深海蓝（无紫）",
    subtitle: "柔和呼吸极光像素幕，高冷克制、零重紫更偏硬件质感",
  },
  "starlight-weave": {
    badge: "母版变体 03",
    title: "星河像素",
    colorTag: "深空夜蓝→星曜紫→冰白",
    subtitle: "深色矿物像素底配三帧闪烁像素小星与轻柔竖向扫光",
  },
  "cyber-pulse": {
    badge: "母版变体 04",
    title: "脉冲律动",
    colorTag: "电光青→钴蓝→深紫高对比",
    subtitle: "轨内 5 层像素频谱柱配重力悬浮峰值砖，跳动利落鲜明",
  },
  "iridescent-loom": {
    badge: "母版变体 05",
    title: "流光织锦",
    colorTag: "曜石铂银→欧泊蓝→冷幻彩",
    subtitle: "奇偶行双向交织像素织光，冷铂欧泊质感耐看低疲劳",
  },
};

export function CodexEffortThemeShowcase(props: { readonly theme: CodexEffortPixelTheme }) {
  const { theme } = props;
  const meta = THEME_META[theme];
  const [selectedId, setSelectedId] = useState("xhigh");
  const [speedTier, setSpeedTier] = useState<CodexEffortSpeedTier>("standard");

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- aligns standalone preview route with the Codex dark theme tokens on mount
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.themeId = "codex";
    if (!root.classList.contains("dark")) {
      root.classList.add("dark");
    }
  }, []);

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-start bg-background px-3 py-4 text-foreground">
      <div className="flex w-full max-w-[280px] flex-col gap-3.5">
        <header className="flex flex-col gap-1 px-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="rounded-md border border-border/70 bg-secondary/60 px-1.5 py-0.5 font-mono text-3xs text-muted-foreground">
              {meta.badge}
            </span>
            <div className="flex items-center gap-0.5 rounded-lg border border-border/60 bg-secondary/40 p-0.5">
              {(
                [
                  { tier: "standard", label: "标准" },
                  { tier: "fast", label: "快速" },
                  { tier: "ultrafast", label: "极速" },
                ] as const
              ).map((item) => (
                <button
                  key={item.tier}
                  type="button"
                  onClick={() => setSpeedTier(item.tier)}
                  className={
                    speedTier === item.tier
                      ? "rounded-md bg-foreground/15 px-1.5 py-0.5 text-3xs font-medium text-foreground transition-colors"
                      : "rounded-md px-1.5 py-0.5 text-3xs text-muted-foreground transition-colors hover:text-foreground"
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <h1 className="mt-1 text-sm font-semibold tracking-tight text-foreground">
            {meta.title}
          </h1>
          <p className="text-2xs leading-relaxed text-muted-foreground">{meta.subtitle}</p>
        </header>

        <section className="rounded-2xl border border-border/70 bg-popover/95 p-3 shadow-lg">
          <CodexEffortSlider
            label={meta.title}
            modelLabel="6.2 Sol"
            choices={DEMO_CHOICES}
            selectedId={selectedId}
            sliderTheme={theme}
            standardSpeedLabel="标准"
            speedOptions={DEMO_SPEED_OPTIONS}
            activeSpeedTier={speedTier}
            onPickSpeedTier={setSpeedTier}
            canResetToDefault={selectedId !== "medium"}
            onResetToDefault={() => setSelectedId("medium")}
            onSelect={setSelectedId}
          />
        </section>

        <section className="flex flex-col gap-2.5 rounded-2xl border border-border/60 bg-popover/80 p-3">
          <div className="flex items-center justify-between gap-1 px-0.5">
            <span className="text-3xs font-medium text-muted-foreground">六档实时对比</span>
            <span className="truncate font-mono text-3xs text-muted-foreground/80">
              {meta.colorTag}
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {DEMO_CHOICES.map((choice) => (
              <div key={choice.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between px-0.5 text-2xs">
                  <span className="font-medium text-foreground/85">{choice.label}</span>
                  <button
                    type="button"
                    onClick={() => setSelectedId(choice.id)}
                    className="text-3xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {selectedId === choice.id ? "当前选中" : "同步到上方"}
                  </button>
                </div>
                <div className="pointer-events-none">
                  <CodexEffortSlider
                    label={choice.label}
                    modelLabel=""
                    choices={DEMO_CHOICES}
                    selectedId={choice.id}
                    sliderTheme={theme}
                    activeSpeedTier={speedTier}
                    trackOnly
                    onSelect={() => {}}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
