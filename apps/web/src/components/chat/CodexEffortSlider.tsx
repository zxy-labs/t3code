import { useGT } from "gt-react";
import { InfinityIcon, RotateCcwIcon } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

import { observeResize } from "~/lib/observeResize";
import { observeVisibleAnimation } from "~/lib/visibleAnimation";
import {
  Menu,
  MenuPopup,
  MenuRadioGroup,
  MenuRadioItem,
  MenuRadioItemIndicator,
  MenuTrigger,
} from "../ui/menu";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { ClaudeEffortMotion } from "./ClaudeEffortMotion";
import { composerFloatingLayerProps } from "./composerEventScope";
import { FastBolt } from "./EffortGlyph";
import { type CodexEffortPixelTheme, startCodexEffortPixelTheme } from "./codexEffortPixelThemes";
import "./CodexEffortSliderThemes.css";

export interface CodexEffortChoice {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
  readonly isDefault?: boolean | undefined;
}

export type CodexEffortSpeedTier = "standard" | "fast" | "ultrafast";

export interface CodexEffortSpeedOption {
  readonly tier: "fast" | "ultrafast";
  readonly label: string;
  readonly description?: string | undefined;
}

export interface CodexEffortSliderProps {
  readonly label: string;
  readonly modelLabel: string;
  readonly choices: ReadonlyArray<CodexEffortChoice>;
  readonly selectedId: string;
  readonly disabled?: boolean;
  readonly standardSpeedLabel?: string | undefined;
  readonly standardSpeedDescription?: string | undefined;
  readonly speedOptions?: ReadonlyArray<CodexEffortSpeedOption>;
  readonly activeSpeedTier?: CodexEffortSpeedTier;
  readonly onPickSpeedTier?: (tier: CodexEffortSpeedTier) => void;
  readonly onResetToDefault?: () => void;
  readonly canResetToDefault?: boolean;
  readonly sliderTheme?: CodexEffortPixelTheme | "claude" | undefined;
  readonly trackOnly?: boolean;
  readonly onSelect: (id: string) => void;
}

type EffortSlot = 0 | 1 | 2 | 3 | 4 | 5;
type RgbTuple = readonly [number, number, number];

interface ClaudeTierPalette {
  readonly base0: RgbTuple;
  readonly base1: RgbTuple;
  readonly base2: RgbTuple;
  readonly pixel: RgbTuple;
  readonly sparkle: RgbTuple;
  readonly fillAlpha: number;
  readonly pixelDensity: number;
  readonly shimmerStrength: number;
}

const CLAUDE_TIER_DARK: Readonly<Record<EffortSlot, ClaudeTierPalette>> = {
  0: {
    base0: [122, 144, 174],
    base1: [164, 186, 214],
    base2: [204, 222, 242],
    pixel: [224, 238, 255],
    sparkle: [246, 251, 255],
    fillAlpha: 0.42,
    pixelDensity: 0.14,
    shimmerStrength: 0.22,
  },
  1: {
    base0: [24, 82, 184],
    base1: [54, 132, 242],
    base2: [112, 184, 255],
    pixel: [186, 226, 255],
    sparkle: [242, 250, 255],
    fillAlpha: 0.78,
    pixelDensity: 0.24,
    shimmerStrength: 0.34,
  },
  2: {
    base0: [28, 66, 198],
    base1: [64, 114, 252],
    base2: [126, 168, 255],
    pixel: [194, 218, 255],
    sparkle: [244, 250, 255],
    fillAlpha: 0.86,
    pixelDensity: 0.34,
    shimmerStrength: 0.46,
  },
  3: {
    base0: [46, 56, 214],
    base1: [92, 96, 255],
    base2: [152, 158, 255],
    pixel: [206, 212, 255],
    sparkle: [246, 248, 255],
    fillAlpha: 0.9,
    pixelDensity: 0.44,
    shimmerStrength: 0.56,
  },
  4: {
    base0: [72, 44, 210],
    base1: [118, 82, 255],
    base2: [178, 154, 255],
    pixel: [222, 208, 255],
    sparkle: [250, 248, 255],
    fillAlpha: 0.94,
    pixelDensity: 0.54,
    shimmerStrength: 0.68,
  },
  5: {
    base0: [34, 108, 246],
    base1: [96, 80, 255],
    base2: [148, 112, 255],
    pixel: [196, 226, 255],
    sparkle: [250, 253, 255],
    fillAlpha: 0.98,
    pixelDensity: 0.68,
    shimmerStrength: 0.84,
  },
};

const CLAUDE_TIER_LIGHT: Readonly<Record<EffortSlot, ClaudeTierPalette>> = {
  0: {
    base0: [126, 146, 174],
    base1: [154, 176, 206],
    base2: [188, 208, 234],
    pixel: [242, 248, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.54,
    pixelDensity: 0.14,
    shimmerStrength: 0.22,
  },
  1: {
    base0: [24, 92, 198],
    base1: [52, 134, 240],
    base2: [108, 176, 252],
    pixel: [216, 238, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.84,
    pixelDensity: 0.24,
    shimmerStrength: 0.34,
  },
  2: {
    base0: [30, 72, 204],
    base1: [62, 110, 246],
    base2: [118, 158, 252],
    pixel: [218, 232, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.88,
    pixelDensity: 0.34,
    shimmerStrength: 0.46,
  },
  3: {
    base0: [48, 60, 212],
    base1: [88, 92, 246],
    base2: [142, 148, 252],
    pixel: [224, 228, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.92,
    pixelDensity: 0.44,
    shimmerStrength: 0.56,
  },
  4: {
    base0: [74, 48, 206],
    base1: [114, 78, 244],
    base2: [166, 140, 252],
    pixel: [234, 224, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.95,
    pixelDensity: 0.54,
    shimmerStrength: 0.68,
  },
  5: {
    base0: [28, 102, 236],
    base1: [92, 74, 244],
    base2: [138, 102, 248],
    pixel: [222, 238, 255],
    sparkle: [255, 255, 255],
    fillAlpha: 0.98,
    pixelDensity: 0.68,
    shimmerStrength: 0.84,
  },
};

function resolveEffortSlot(index: number, count: number): EffortSlot {
  if (count <= 1) return 1;
  if (count === 2) return index === 0 ? 0 : 5;
  if (count === 3) return ([0, 2, 5] as const)[Math.min(2, Math.max(0, index))] ?? 1;
  if (count === 4) return ([0, 1, 3, 5] as const)[Math.min(3, Math.max(0, index))] ?? 1;
  if (count === 5) return ([0, 1, 2, 4, 5] as const)[Math.min(4, Math.max(0, index))] ?? 1;
  if (count === 6) return Math.min(5, Math.max(0, index)) as EffortSlot;
  return Math.min(5, Math.max(0, Math.round((index / (count - 1)) * 5))) as EffortSlot;
}

interface RippleImpulse {
  originNorm: number;
  bornAt: number;
  strength: number;
}

interface ShaderTargetState {
  intensity: number;
  fillExtent: number;
  slot: EffortSlot;
  speedBoost: number;
  surge: number;
  rippleSeq: number;
  rippleOrigin: number;
  rippleStrength: number;
}

function hashGrid(col: number, row: number, salt: number): number {
  let n =
    Math.imul(col + 37, 374761393) ^ Math.imul(row + 17, 668265263) ^ Math.imul(salt, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function rgbCss(c: readonly [number, number, number], alpha = 1): string {
  return `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${Math.min(1, Math.max(0, alpha)).toFixed(3)})`;
}

function setControlProgress(control: HTMLElement | null, p: number) {
  if (!control) return;
  const clamped = Math.min(1, Math.max(0, p));
  control.style.setProperty("--codex-slider-p", `${clamped * 100}%`);
  control.style.setProperty("--codex-slider-correction", `${10 - clamped * 20}px`);
}

function isDarkTheme(): boolean {
  return typeof document === "undefined" || document.documentElement.classList.contains("dark");
}

function readClaudePalette(slot: EffortSlot): ClaudeTierPalette {
  return isDarkTheme() ? CLAUDE_TIER_DARK[slot] : CLAUDE_TIER_LIGHT[slot];
}

function startClaudeEffortField(
  canvas: HTMLCanvasElement,
  reducedMotion: boolean,
  getTargetState: () => ShaderTargetState,
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let cssW = 256;
  let cssH = 24;
  let dpr = 1;
  let frameId = 0;
  let resizeFrameId = 0;
  const startTime = performance.now();
  let lastNow = startTime;
  let lastAmbientRippleAt = startTime;

  const init = getTargetState();
  const initPal = readClaudePalette(init.slot);
  let smoothIntensity = init.intensity;
  let smoothFill = init.fillExtent;
  let smoothSpeed = init.speedBoost;
  let smoothAlpha = initPal.fillAlpha;
  let smoothDensity = initPal.pixelDensity;
  let smoothShimmer = initPal.shimmerStrength;
  const curBase0: [number, number, number] = [...initPal.base0];
  const curBase1: [number, number, number] = [...initPal.base1];
  const curBase2: [number, number, number] = [...initPal.base2];
  const curPixel: [number, number, number] = [...initPal.pixel];
  const curSparkle: [number, number, number] = [...initPal.sparkle];
  const ripples: RippleImpulse[] = [];
  let seenRippleSeq = init.rippleSeq;

  const blendTuple = (current: [number, number, number], goal: RgbTuple, factor: number) => {
    current[0] += (goal[0] - current[0]) * factor;
    current[1] += (goal[1] - current[1]) * factor;
    current[2] += (goal[2] - current[2]) * factor;
  };

  const draw = (now: number) => {
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
    lastNow = now;
    const target = getTargetState();
    const goal = readClaudePalette(target.slot);
    const blend = reducedMotion ? 1 : 1 - Math.exp(-dt * 10.5);

    smoothIntensity += (target.intensity - smoothIntensity) * blend;
    smoothFill += (target.fillExtent - smoothFill) * blend;
    smoothSpeed += (target.speedBoost - smoothSpeed) * blend;
    smoothAlpha += (goal.fillAlpha - smoothAlpha) * blend;
    smoothDensity += (goal.pixelDensity - smoothDensity) * blend;
    smoothShimmer += (goal.shimmerStrength - smoothShimmer) * blend;

    blendTuple(curBase0, goal.base0, blend);
    blendTuple(curBase1, goal.base1, blend);
    blendTuple(curBase2, goal.base2, blend);
    blendTuple(curPixel, goal.pixel, blend);
    blendTuple(curSparkle, goal.sparkle, blend);

    if (reducedMotion) {
      target.surge = 0;
      ripples.length = 0;
      seenRippleSeq = target.rippleSeq;
    } else {
      if (target.surge > 0.004) {
        target.surge *= Math.exp(-dt * 5.4);
      } else {
        target.surge = 0;
      }
      if (target.rippleSeq !== seenRippleSeq) {
        seenRippleSeq = target.rippleSeq;
        ripples.push({
          originNorm: target.rippleOrigin,
          bornAt: now,
          strength: target.rippleStrength,
        });
        if (ripples.length > 4) {
          ripples.shift();
        }
      }
      // Subtle calm ambient ripple on Max/Ultra tiers so the field feels alive without noise.
      const ambientPeriodMs =
        target.slot === 5
          ? 2400 / Math.max(1, smoothSpeed * 0.82)
          : target.slot === 4
            ? 3400 / Math.max(1, smoothSpeed * 0.82)
            : 0;
      if (ambientPeriodMs > 0 && now - lastAmbientRippleAt >= ambientPeriodMs) {
        lastAmbientRippleAt = now;
        ripples.push({
          originNorm: Math.min(1, Math.max(0.08, smoothFill)),
          bornAt: now,
          strength: target.slot === 5 ? 0.62 : 0.4,
        });
        if (ripples.length > 4) {
          ripples.shift();
        }
      }
      while (ripples.length > 0 && now - ripples[0]!.bornAt > 1150) {
        ripples.shift();
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const t = reducedMotion ? 1.8 : (now - startTime) / 1000;
    const fillPx = Math.max(18, Math.min(cssW, smoothFill * cssW));
    const dark = isDarkTheme();

    // 1. Silky Claude-style multi-stop cool glass gradient base with subtle breathing flow on Max.
    const driftShift =
      target.slot === 5 && !reducedMotion ? Math.sin(t * 0.9 * smoothSpeed) * 0.14 : 0;
    const baseGrad = ctx.createLinearGradient(0, 0, Math.max(48, fillPx), 0);
    baseGrad.addColorStop(0, rgbCss(curBase0, smoothAlpha));
    baseGrad.addColorStop(
      Math.min(0.84, Math.max(0.22, 0.52 + driftShift)),
      rgbCss(curBase1, smoothAlpha),
    );
    baseGrad.addColorStop(1, rgbCss(curBase2, Math.min(1, smoothAlpha + 0.08)));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Subtle soft luminous sheen gliding smoothly across the gradient glass.
    if (!reducedMotion && smoothShimmer > 0.18) {
      const sweepSpeed = (0.28 + smoothIntensity * 0.24) * smoothSpeed;
      const sweepPos = ((t * sweepSpeed) % 1.45) - 0.22;
      const sweepCenterX = sweepPos * fillPx;
      const sheenW = Math.max(42, fillPx * 0.38);
      const sheenGrad = ctx.createLinearGradient(
        sweepCenterX - sheenW,
        0,
        sweepCenterX + sheenW,
        0,
      );
      const sheenPeak = (dark ? 0.18 : 0.24) * smoothShimmer;
      sheenGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      sheenGrad.addColorStop(0.5, rgbCss(curSparkle, sheenPeak));
      sheenGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = sheenGrad;
      ctx.fillRect(0, 0, fillPx + 4, cssH);
    }

    // 2. Sparse architectural 2px pixel-matrix field (breathable 5px pitch, never packed solid).
    const pitch = 5;
    const pxSize = 2;
    const cols = Math.max(10, Math.floor((cssW - 4) / pitch));
    const rows = Math.max(3, Math.floor((cssH - 4) / pitch));
    const offX = Math.floor((cssW - (cols * pitch - (pitch - pxSize))) / 2);
    const offY = Math.floor((cssH - (rows * pitch - (pitch - pxSize))) / 2);
    const headX = fillPx;
    const centerY = cssH * 0.5;
    const cadence = (1.35 + smoothIntensity * 1.65) * smoothSpeed;

    for (let col = 0; col < cols; col++) {
      const x = offX + col * pitch;
      if (x > headX + 2) continue;
      const localX = Math.min(1, Math.max(0, x / Math.max(1, headX)));
      const headDist = Math.abs(headX - x);
      const headHalo = Math.exp(-(headDist * headDist) / 480);

      for (let row = 0; row < rows; row++) {
        const y = offY + row * pitch;
        const seedA = hashGrid(col, row, 11);
        const seedB = hashGrid(col, row, 29);

        // Compute concentric water-ripple illumination from thumb snaps & ambient pulses.
        let rippleBoost = 0;
        for (let r = 0; r < ripples.length; r++) {
          const rip = ripples[r]!;
          const age = (now - rip.bornAt) / 1000;
          if (age < 0 || age > 1.1) continue;
          const ox = rip.originNorm * cssW;
          const dx = x + 1 - ox;
          const dy = (y + 1 - centerY) * 1.45;
          const dist = Math.hypot(dx, dy);
          const waveRadius = age * (185 + smoothIntensity * 55) * Math.min(1.4, smoothSpeed);
          const ringDelta = Math.abs(dist - waveRadius);
          if (ringDelta < 18) {
            const env = Math.exp(-(ringDelta * ringDelta) / 68) * Math.max(0, 1 - age / 1.05);
            rippleBoost = Math.max(rippleBoost, env * rip.strength);
          }
        }

        // Gentle discrete twinkle rhythm so sparse pixels breathe calmly across the gradient.
        const twinklePhase = Math.sin(t * (1.8 + seedB * 2.4) * cadence + seedA * Math.PI * 2);
        const waveMod = 0.5 + 0.5 * Math.sin(col * 0.24 - t * 2.2 * cadence + row * 0.45);
        const visibilityThreshold =
          1 - Math.min(0.92, smoothDensity * (0.58 + localX * 0.56) + headHalo * 0.28);
        const activeCell = seedA > visibilityThreshold || rippleBoost > 0.14;
        if (!activeCell) continue;

        const baseTwinkle = Math.max(0, twinklePhase * 0.55 + 0.45) * (0.55 + waveMod * 0.45);
        const alpha = Math.min(
          0.95,
          (0.14 +
            baseTwinkle * (0.28 + smoothShimmer * 0.36) +
            headHalo * 0.32 +
            target.surge * 0.2) *
            (0.62 + localX * 0.38) +
            rippleBoost * 0.72,
        );
        if (alpha < 0.08) continue;

        const isBrightSpark =
          rippleBoost > 0.26 || (baseTwinkle > 0.84 && seedB > 0.62) || headHalo > 0.75;
        ctx.fillStyle = rgbCss(isBrightSpark ? curSparkle : curPixel, alpha);
        ctx.fillRect(x, y, pxSize, pxSize);
      }
    }

    // 3. Soft radial thumb-edge luminescence right behind the Claude vertical pill handle.
    const edgeGlowW = Math.min(48, Math.max(20, fillPx * 0.32));
    const edgeGrad = ctx.createRadialGradient(headX - 2, centerY, 1, headX - 2, centerY, edgeGlowW);
    edgeGrad.addColorStop(
      0,
      rgbCss(curSparkle, (0.24 + smoothIntensity * 0.24 + target.surge * 0.24) * (dark ? 1 : 0.85)),
    );
    edgeGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(Math.max(0, headX - edgeGlowW), 0, edgeGlowW + 4, cssH);

    // 4. Delicate top glass specular edge & subtle bottom grounding for tactile depth.
    const topSpec = ctx.createLinearGradient(0, 0, 0, 6);
    topSpec.addColorStop(0, dark ? "rgba(255, 255, 255, 0.24)" : "rgba(255, 255, 255, 0.42)");
    topSpec.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = topSpec;
    ctx.fillRect(0, 0, fillPx + 2, 6);

    const bottomShade = ctx.createLinearGradient(0, cssH - 5, 0, cssH);
    bottomShade.addColorStop(0, "rgba(8, 12, 24, 0)");
    bottomShade.addColorStop(1, dark ? "rgba(4, 8, 20, 0.28)" : "rgba(15, 23, 42, 0.14)");
    ctx.fillStyle = bottomShade;
    ctx.fillRect(0, cssH - 5, fillPx + 2, 5);
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    cssW = Math.max(Math.round(width), 1);
    cssH = Math.max(Math.round(height), 1);
    const nextWidth = Math.round(cssW * dpr);
    const nextHeight = Math.round(cssH * dpr);
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }
    draw(performance.now());
  };

  const scheduleResize = () => {
    if (resizeFrameId !== 0) return;
    resizeFrameId = window.requestAnimationFrame(() => {
      resizeFrameId = 0;
      resize();
    });
  };

  const step = (now: number) => {
    frameId = 0;
    draw(now);
    frameId = window.requestAnimationFrame(step);
  };

  const stopObserving = observeResize(canvas, scheduleResize);
  const themeObserver =
    typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          if (reducedMotion) draw(performance.now());
        })
      : null;
  themeObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  resize();
  if (!reducedMotion) {
    frameId = window.requestAnimationFrame(step);
  }

  return () => {
    if (frameId !== 0) window.cancelAnimationFrame(frameId);
    if (resizeFrameId !== 0) window.cancelAnimationFrame(resizeFrameId);
    themeObserver?.disconnect();
    stopObserving();
  };
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const orbitStars = Array.from({ length: 36 }, (_, i) => {
  const crossing = 2.55 + (i % 7) * 0.11;
  return {
    "--crossing": `${crossing}s`,
    "--phase": `${-2 * crossing * ((i * 0.618) % 1)}s`,
    "--radius": `${37 + ((i * 7) % 12)}cqw`,
    "--height": `${3 + ((i * 5) % 8)}px`,
    "--diameter": `${1.3 + ((i * 3) % 7) * 0.36}px`,
    opacity: 0.4 + ((i * 3) % 5) * 0.13,
  };
});

function effortChoices(props: CodexEffortSliderProps) {
  const persistent = props.choices.find((choice) => choice.id === "persistent");
  const choices = persistent
    ? props.choices.filter((choice) => choice !== persistent)
    : props.choices;
  const isPersistent = persistent !== undefined && props.selectedId === persistent.id;
  return { persistent, choices, isPersistent };
}

export function CodexEffortSlider(props: CodexEffortSliderProps) {
  const { persistent, choices, isPersistent } = effortChoices(props);
  const [previousEffort, setPreviousEffort] = useState<string | null>(null);
  const resumeChoice =
    choices.find((choice) => choice.id === previousEffort) ??
    choices.find((choice) => choice.isDefault) ??
    choices[0];
  const maxIndex = Math.max(1, choices.length - 1);
  const effortId = isPersistent ? resumeChoice?.id : props.selectedId;
  const committedIndex = choices.findIndex((choice) => choice.id === effortId);
  const safeCommittedIndex = committedIndex >= 0 ? committedIndex : 0;

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);

  const activeIndex = dragIndex ?? safeCommittedIndex;
  const isMaximum = activeIndex === maxIndex;
  const activeIntensity = activeIndex / maxIndex;
  const activeSlot = resolveEffortSlot(activeIndex, choices.length);
  const activeSpeedTier = props.activeSpeedTier ?? "standard";
  const isFast = activeSpeedTier !== "standard";
  const speedBoost =
    activeSpeedTier === "ultrafast" ? 2.35 : activeSpeedTier === "fast" ? 1.65 : 1.0;
  const controlRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLSpanElement>(null);
  const maxFillRef = useRef<HTMLSpanElement>(null);
  const fillExtent = 0.04 + activeIntensity * 0.92;
  const targetStateRef = useRef<ShaderTargetState>({
    intensity: 0,
    fillExtent: 0.04,
    slot: 1,
    speedBoost: 1,
    surge: 0,
    rippleSeq: 0,
    rippleOrigin: 0.04,
    rippleStrength: 0,
  });

  const draggingRef = useRef(false);
  const pointerDraggedRef = useRef(false);
  const pointerStartXRef = useRef(0);
  const freeDragRef = useRef(false);
  const dragOffsetRef = useRef(0);
  const dragLevelRef = useRef<number | null>(null);
  const previousActiveIndexRef = useRef<number | null>(null);
  const revealOnMaxRef = useRef(false);
  const burstTimerRef = useRef<number | null>(null);
  const springScaleRef = useRef(1);
  const springVelocityRef = useRef(0);
  const springTargetRef = useRef(1);
  const springFrameRef = useRef<number | null>(null);

  const animateSpring = (targetScale: number, velocityKick = 0) => {
    const knob = knobRef.current;
    if (!knob) return;
    springTargetRef.current = targetScale;
    if (prefersReducedMotion()) {
      if (springFrameRef.current !== null) window.cancelAnimationFrame(springFrameRef.current);
      springFrameRef.current = null;
      springScaleRef.current = targetScale;
      springVelocityRef.current = 0;
      knob.style.transform = `scale(${springScaleRef.current})`;
      return;
    }
    if (velocityKick !== 0) {
      springVelocityRef.current += velocityKick;
    }
    if (springFrameRef.current !== null) return;
    let lastFrame: number | undefined;
    const step = (now: number) => {
      const dt = Math.min((now - (lastFrame ?? now)) / 1000, 0.05) / 8;
      lastFrame = now;
      const target = springTargetRef.current;
      const stiffness = 520;
      const damping = 36;
      let scale = springScaleRef.current;
      let velocity = springVelocityRef.current;
      for (let i = 0; i < 8; i++) {
        velocity += (stiffness * (target - scale) - damping * velocity) * dt;
        scale += velocity * dt;
      }
      const settled = Math.abs(scale - target) < 0.0002 && Math.abs(velocity) < 0.001;
      if (settled) {
        scale = target;
        velocity = 0;
      }
      springScaleRef.current = scale;
      springVelocityRef.current = velocity;
      knob.style.transform = `scale(${scale})`;
      springFrameRef.current = settled ? null : window.requestAnimationFrame(step);
    };
    springFrameRef.current = window.requestAnimationFrame(step);
  };

  const spawnBurst = (slot: EffortSlot, kind: "max" | "step" = "step") => {
    const handle = handleRef.current;
    if (props.sliderTheme === "claude" || prefersReducedMotion() || !handle) return;
    if (burstTimerRef.current !== null) {
      window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = null;
    }
    handle.querySelector(".codex-ultra-burst")?.remove();
    const burst = document.createElement("span");
    burst.className = "codex-ultra-burst";
    burst.dataset.kind = kind;
    burst.dataset.effortSlot = String(slot);

    const ring = document.createElement("span");
    ring.className = "codex-ultra-burst-ring";
    burst.append(ring);
    handle.append(burst);
    burstTimerRef.current = window.setTimeout(
      () => {
        burst.remove();
        burstTimerRef.current = null;
      },
      kind === "max" ? 560 : 420,
    );
  };

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- syncs imperative CSS progress variables on the track DOM node when selection updates outside a pointer drag
  useEffect(() => {
    if (draggingRef.current) return;
    setControlProgress(controlRef.current, safeCommittedIndex / maxIndex);
    dragLevelRef.current = safeCommittedIndex;
    previousActiveIndexRef.current = safeCommittedIndex;
  }, [safeCommittedIndex, maxIndex, dragLevelRef, previousActiveIndexRef]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- updates the target shader uniforms ref without restarting the WebGL loop
  useEffect(() => {
    targetStateRef.current.intensity = activeIntensity;
    targetStateRef.current.fillExtent = fillExtent;
    targetStateRef.current.slot = activeSlot;
    targetStateRef.current.speedBoost = speedBoost;
    if (maxFillRef.current) {
      const reduced = prefersReducedMotion();
      maxFillRef.current.dataset.reveal = String(revealOnMaxRef.current && isMaximum && !reduced);
    }
  }, [activeIntensity, fillExtent, activeSlot, speedBoost, isMaximum, targetStateRef]);

  const { sliderTheme } = props;

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- manages persistent pixel canvas lifecycle, visibilitychange, and reduced-motion listeners
  useEffect(() => {
    if (!canvasEl || sliderTheme === "claude" || isPersistent) return;

    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;
    let stopRenderer: (() => void) | null = null;

    const syncRenderer = () => {
      stopRenderer?.();
      stopRenderer = null;
      const staticFrameOnly = document.hidden || (motionQuery?.matches ?? false);
      stopRenderer = sliderTheme
        ? startCodexEffortPixelTheme(
            canvasEl,
            sliderTheme,
            staticFrameOnly,
            () => targetStateRef.current,
            observeResize,
          )
        : startClaudeEffortField(canvasEl, staticFrameOnly, () => targetStateRef.current);
    };

    syncRenderer();
    document.addEventListener("visibilitychange", syncRenderer);
    motionQuery?.addEventListener("change", syncRenderer);

    return () => {
      stopRenderer?.();
      document.removeEventListener("visibilitychange", syncRenderer);
      motionQuery?.removeEventListener("change", syncRenderer);
    };
  }, [canvasEl, sliderTheme, isPersistent, targetStateRef]);

  const commitLevel = (nextIndex: number, triggerBurst: boolean) => {
    const clampedIndex = Math.min(maxIndex, Math.max(0, nextIndex));
    const choice = choices[clampedIndex];
    if (!choice) return;
    const previous = previousActiveIndexRef.current ?? safeCommittedIndex;
    const changed = previous !== clampedIndex;
    previousActiveIndexRef.current = clampedIndex;
    dragLevelRef.current = clampedIndex;
    revealOnMaxRef.current = changed && triggerBurst && clampedIndex === maxIndex;
    if (controlRef.current) {
      controlRef.current.dataset.glide = "true";
    }
    setControlProgress(controlRef.current, clampedIndex / maxIndex);
    if (changed && triggerBurst) {
      const progress = clampedIndex / maxIndex;
      targetStateRef.current.surge = clampedIndex > previous ? 1.0 : 0.52;
      if (!prefersReducedMotion()) {
        targetStateRef.current.rippleOrigin = Math.min(
          0.98,
          Math.max(0.04, 0.04 + progress * 0.92),
        );
        targetStateRef.current.rippleStrength = clampedIndex === maxIndex ? 1.0 : 0.72;
        targetStateRef.current.rippleSeq = targetStateRef.current.rippleSeq + 1;
      }
      animateSpring(1, clampedIndex === maxIndex ? 1.4 : 0.9);
      spawnBurst(
        resolveEffortSlot(clampedIndex, choices.length),
        clampedIndex === maxIndex ? "max" : "step",
      );
    }
    if (choice.id !== props.selectedId) {
      props.onSelect(choice.id);
    }
  };

  const updatePointerPosition = (clientX: number, snapToTick: boolean) => {
    const control = controlRef.current;
    if (!control) return;
    const rect = control.getBoundingClientRect();
    const zoom = rect.height > 0 ? rect.height / 28 : 1;
    const span = Math.max(1, rect.width - 20 * zoom);
    const p = Math.min(
      1,
      Math.max(0, (clientX - dragOffsetRef.current - rect.left - 10 * zoom) / span),
    );
    const nextIndex = Math.round(p * maxIndex);
    const displayProgress = snapToTick ? nextIndex / maxIndex : p;
    setControlProgress(control, displayProgress);
    targetStateRef.current.fillExtent = 0.04 + displayProgress * 0.92;
    const currentDrag = dragLevelRef.current ?? safeCommittedIndex;
    if (nextIndex !== currentDrag) {
      const previous = previousActiveIndexRef.current ?? safeCommittedIndex;
      const enteredMax = nextIndex === maxIndex && previous !== maxIndex;
      dragLevelRef.current = nextIndex;
      previousActiveIndexRef.current = nextIndex;
      revealOnMaxRef.current = enteredMax;
      setDragIndex(nextIndex);
      targetStateRef.current.surge = nextIndex > previous ? 1.0 : 0.52;
      if (!prefersReducedMotion()) {
        targetStateRef.current.rippleOrigin = Math.min(
          0.98,
          Math.max(0.04, 0.04 + (nextIndex / maxIndex) * 0.92),
        );
        targetStateRef.current.rippleStrength = enteredMax ? 1.0 : 0.68;
        targetStateRef.current.rippleSeq = targetStateRef.current.rippleSeq + 1;
      }
      spawnBurst(resolveEffortSlot(nextIndex, choices.length), enteredMax ? "max" : "step");
    }
  };

  const handleControlPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (props.disabled || event.button !== 0) return;
    event.preventDefault();
    draggingRef.current = true;
    pointerDraggedRef.current = true;
    pointerStartXRef.current = event.clientX;
    setHoveredIndex(null);
    animateSpring(0.95);
    const knob = knobRef.current;
    const hitKnob = Boolean(knob && event.target instanceof Node && knob.contains(event.target));
    freeDragRef.current = hitKnob;
    if (controlRef.current) {
      controlRef.current.dataset.glide = "true";
    }
    if (hitKnob && knob) {
      setHeld(true);
      const box = knob.getBoundingClientRect();
      dragOffsetRef.current = event.clientX - (box.left + box.width / 2);
    } else {
      dragOffsetRef.current = 0;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    updatePointerPosition(event.clientX, !hitKnob);
  };

  const handleControlPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    if (!freeDragRef.current && Math.abs(event.clientX - pointerStartXRef.current) > 4) {
      freeDragRef.current = true;
      setHeld(true);
    }
    updatePointerPosition(event.clientX, !freeDragRef.current);
  };

  const handleControlLostPointerCapture = (event: PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    freeDragRef.current = false;
    setHeld(false);
    const finalIndex = dragLevelRef.current ?? safeCommittedIndex;
    setDragIndex(null);
    setControlProgress(controlRef.current, finalIndex / maxIndex);
    const hitNode =
      event.pointerType !== "touch" && typeof document.elementFromPoint === "function"
        ? document.elementFromPoint(event.clientX, event.clientY)
        : null;
    const stillOverKnob = Boolean(hitNode && knobRef.current?.contains(hitNode));
    animateSpring(stillOverKnob ? 1.05 : 1, 1.15);
    const choice = choices[finalIndex];
    if (choice && choice.id !== props.selectedId) {
      props.onSelect(choice.id);
    }
    window.setTimeout(() => {
      pointerDraggedRef.current = false;
    }, 0);
  };

  const handleTickKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (props.disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = Math.min(maxIndex, index + 1);
    } else if (event.key === "ArrowLeft") {
      // At the minimum tick, let ArrowLeft bubble so the picker returns focus to model search.
      if (index === 0) return;
      nextIndex = index - 1;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = maxIndex;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    event.stopPropagation();
    commitLevel(nextIndex, true);
    const targetTick =
      controlRef.current?.querySelectorAll<HTMLButtonElement>("[data-effort-level]")[nextIndex];
    targetTick?.focus({ preventScroll: true });
  };

  const reset = () => {
    const defaultIndex = choices.findIndex((choice) => choice.isDefault);
    if (defaultIndex >= 0) {
      previousActiveIndexRef.current = defaultIndex;
      dragLevelRef.current = defaultIndex;
      revealOnMaxRef.current = false;
      if (controlRef.current) {
        controlRef.current.dataset.glide = "true";
      }
      setControlProgress(controlRef.current, defaultIndex / maxIndex);
    }
    props.onResetToDefault?.();
  };

  return (
    <EffortSliderFrame
      {...props}
      activeIndex={activeIndex}
      hoveredIndex={dragIndex === null ? hoveredIndex : null}
      showNotice={previousEffort !== null}
      {...(props.onResetToDefault ? { onResetToDefault: reset } : {})}
    >
      <div
        ref={(node) => {
          controlRef.current = node;
          if (node && !draggingRef.current) {
            setControlProgress(node, safeCommittedIndex / maxIndex);
          }
          return () => {
            if (springFrameRef.current !== null) {
              window.cancelAnimationFrame(springFrameRef.current);
              springFrameRef.current = null;
            }
            if (burstTimerRef.current !== null) {
              window.clearTimeout(burstTimerRef.current);
              burstTimerRef.current = null;
            }
          };
        }}
        className="codex-ultra-control"
        inert={isPersistent}
        data-effort-slot={activeSlot}
        data-held={held}
        data-maximum={isMaximum}
        data-fast={isFast}
        data-speed={activeSpeedTier}
        data-disabled={props.disabled === true}
        onPointerDown={handleControlPointerDown}
        onPointerMove={handleControlPointerMove}
        onLostPointerCapture={handleControlLostPointerCapture}
      >
        <div className="codex-ultra-track">
          {sliderTheme !== "claude" && (
            <span className="codex-ultra-track-aura" aria-hidden="true" />
          )}
          {sliderTheme === "claude" ? (
            <ClaudeEffortMotion intensity={activeIntensity} speed={activeSpeedTier} />
          ) : (
            <div className="codex-ultra-fill">
              <span ref={maxFillRef} className="codex-ultra-max-fill">
                <span className="codex-ultra-mask" data-effort-slot={activeSlot}>
                  <canvas
                    key={sliderTheme ? `pixel-theme-${sliderTheme}` : "claude-effort-2d"}
                    ref={setCanvasEl}
                    className="codex-ultra-canvas"
                  />
                </span>
              </span>
            </div>
          )}

          <div role="radiogroup" aria-label={props.label} className="codex-ultra-ticks">
            {choices.map((choice, index) => {
              const selected = index === activeIndex;
              const tickSlot = resolveEffortSlot(index, choices.length);
              const tabStop = committedIndex >= 0 ? index === committedIndex : index === 0;
              return (
                <button
                  key={choice.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={choice.label}
                  disabled={props.disabled || isPersistent}
                  data-effort-row
                  data-effort-level={choice.label}
                  data-effort-slot={tickSlot}
                  data-selected={index <= activeIndex}
                  tabIndex={tabStop ? 0 : -1}
                  className="codex-ultra-tick"
                  style={{ left: `${(index / maxIndex) * 100}%` }}
                  onMouseEnter={() => {
                    if (!draggingRef.current && !props.disabled) setHoveredIndex(index);
                  }}
                  onMouseLeave={() => {
                    setHoveredIndex((prev) => (prev === index ? null : prev));
                  }}
                  onKeyDown={(event) => handleTickKeyDown(event, index)}
                  onClick={() => {
                    if (pointerDraggedRef.current || props.disabled) return;
                    commitLevel(index, true);
                  }}
                />
              );
            })}
          </div>
        </div>

        <div ref={handleRef} className="codex-ultra-handle">
          <span
            ref={knobRef}
            className="codex-ultra-knob"
            onPointerEnter={(event) => {
              if (!props.disabled && event.pointerType !== "touch") animateSpring(1.05);
            }}
            onPointerLeave={() => {
              if (!draggingRef.current) animateSpring(1);
            }}
          >
            <span className="codex-ultra-knob-grip" aria-hidden="true" />
            {sliderTheme === "claude" && isMaximum && (
              <span className="claude-effort-sparks contents" aria-hidden="true" />
            )}
          </span>
        </div>
      </div>

      {persistent ? (
        <span
          ref={observeVisibleAnimation}
          className="codex-persistent-sky"
          hidden={!isPersistent}
          aria-hidden="true"
        >
          {orbitStars.map((style) => (
            <span key={style["--phase"]} className="codex-persistent-star" style={style} />
          ))}
        </span>
      ) : null}
      {persistent && resumeChoice ? (
        <SharedTooltipTrigger
          label={persistent.label}
          render={
            <button
              type="button"
              className="codex-persistent-toggle"
              data-effort-row
              data-effort-level={persistent.label}
              aria-label={persistent.label}
              aria-pressed={isPersistent}
              disabled={props.disabled}
              onClick={() => {
                setHoveredIndex(null);
                if (isPersistent) {
                  props.onSelect(resumeChoice.id);
                } else {
                  setPreviousEffort(props.selectedId);
                  props.onSelect(persistent.id);
                }
              }}
            />
          }
        >
          <InfinityIcon className="size-4" aria-hidden="true" />
        </SharedTooltipTrigger>
      ) : null}
    </EffortSliderFrame>
  );
}

export function EffortSliderFrame(
  props: CodexEffortSliderProps & {
    readonly children: ReactNode;
    readonly activeIndex: number;
    readonly hoveredIndex: number | null;
    readonly showNotice: boolean;
    readonly holding?: boolean;
  },
) {
  const gt = useGT();
  const { activeIndex, hoveredIndex, sliderTheme } = props;
  const { persistent, choices, isPersistent } = effortChoices(props);
  const displayedIndex = hoveredIndex ?? activeIndex;
  const activeChoice = isPersistent ? persistent : (choices[displayedIndex] ?? choices[0]);
  const activeSlot = resolveEffortSlot(activeIndex, choices.length);
  const displayedSlot = resolveEffortSlot(displayedIndex, choices.length);
  const maxIndex = choices.length - 1;
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const speedTriggerRef = useRef<HTMLButtonElement>(null);
  const activeSpeedTier = props.activeSpeedTier ?? "standard";
  const speedOptions = props.speedOptions ?? [];
  const standardSpeedLabel =
    props.standardSpeedLabel ?? gt({ context: "response speed" })`Standard`;
  const activeSpeedOption = speedOptions.find((option) => option.tier === activeSpeedTier) ?? null;
  const activeSpeedLabel = activeSpeedOption?.label ?? standardSpeedLabel;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="codex-ultra-card"
        data-persistent={persistent ? isPersistent : undefined}
        data-effort-slot={activeSlot}
        data-slider-theme={sliderTheme}
        data-track-only={props.trackOnly === true ? "true" : undefined}
      >
        {props.trackOnly ? null : (
          <>
            <div
              aria-live="polite"
              className="codex-ultra-output"
              data-effort-slot={displayedSlot}
              data-maximum={!isPersistent && displayedIndex === maxIndex}
              data-previewing={hoveredIndex !== null}
            >
              <span
                key={activeChoice?.id ?? "effort"}
                className="codex-ultra-output-label truncate"
              >
                {activeChoice?.label ?? ""}
              </span>
            </div>

            {isPersistent && props.showNotice ? (
              <div className="codex-ultra-model codex-persistent-notice" role="status">
                <span className="truncate">{gt`Uses your allowance faster`}</span>
              </div>
            ) : null}
            {props.holding ? (
              <div className="codex-ultra-model" role="status">
                <span className="truncate">{gt`Keep holding to enable`}</span>
              </div>
            ) : (
              <div className="codex-ultra-model">
                <span className="truncate">{props.modelLabel}</span>
                {activeSpeedOption ? (
                  <span
                    className="codex-ultra-speed-tag shrink-0"
                    data-speed-tier={activeSpeedOption.tier}
                  >
                    · {activeSpeedOption.label}
                  </span>
                ) : activeChoice?.isDefault ? (
                  <span className="shrink-0 opacity-70">
                    · {gt({ context: "marks the default option" })`Default`}
                  </span>
                ) : null}
              </div>
            )}
          </>
        )}

        {props.children}

        {speedOptions.length === 1 && props.onPickSpeedTier ? (
          <SharedTooltipTrigger
            render={
              <button
                type="button"
                aria-label={speedOptions[0]!.label}
                aria-pressed={activeSpeedTier === speedOptions[0]!.tier}
                data-speed-tier={activeSpeedTier}
                disabled={props.disabled}
                className="codex-ultra-action codex-ultra-action-speed"
                onClick={() =>
                  props.onPickSpeedTier?.(
                    activeSpeedTier === speedOptions[0]!.tier ? "standard" : speedOptions[0]!.tier,
                  )
                }
              />
            }
            label={
              speedOptions[0]!.description
                ? `${speedOptions[0]!.label} · ${speedOptions[0]!.description}`
                : speedOptions[0]!.label
            }
          >
            <FastBolt ultra={false} />
          </SharedTooltipTrigger>
        ) : speedOptions.length > 1 && props.onPickSpeedTier ? (
          <Menu open={speedMenuOpen} modal={false} onOpenChange={setSpeedMenuOpen}>
            <SharedTooltipTrigger
              disabled={speedMenuOpen || props.disabled}
              label={gt`Speed: ${{ speed: activeSpeedLabel }}`}
              render={
                <MenuTrigger
                  render={
                    <button
                      ref={speedTriggerRef}
                      type="button"
                      aria-label={gt`Speed: ${{ speed: activeSpeedLabel }}`}
                      data-speed-tier={activeSpeedTier}
                      disabled={props.disabled}
                      className="codex-ultra-action codex-ultra-action-speed"
                    />
                  }
                />
              }
            >
              <FastBolt ultra={false} />
            </SharedTooltipTrigger>
            <MenuPopup
              side="top"
              align="start"
              sideOffset={6}
              className="min-w-40"
              data-model-picker-speed-menu
              {...composerFloatingLayerProps}
              onBlur={(event) => {
                const container = event.currentTarget.parentElement ?? event.currentTarget;
                if (
                  event.relatedTarget instanceof Node &&
                  !container.contains(event.relatedTarget) &&
                  !speedTriggerRef.current?.contains(event.relatedTarget)
                ) {
                  setSpeedMenuOpen(false);
                }
              }}
            >
              <MenuRadioGroup
                aria-label={gt`Speed`}
                value={activeSpeedTier}
                onValueChange={(next: string) => {
                  if (next === "standard" || next === "fast" || next === "ultrafast") {
                    props.onPickSpeedTier?.(next);
                  }
                }}
              >
                <MenuRadioItem value="standard" closeOnClick>
                  <span className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span className="flex size-3.5 shrink-0 items-center justify-center">
                      <span className="size-1.5 rounded-full bg-muted-foreground/65" />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate">{standardSpeedLabel}</span>
                      {props.standardSpeedDescription ? (
                        <span className="line-clamp-1 text-muted-foreground text-xs">
                          {props.standardSpeedDescription}
                        </span>
                      ) : null}
                    </span>
                    <MenuRadioItemIndicator />
                  </span>
                </MenuRadioItem>
                {speedOptions.map((option) => (
                  <MenuRadioItem key={option.tier} value={option.tier} closeOnClick>
                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                      <span
                        className="codex-ultra-speed-tag flex size-3.5 shrink-0 items-center justify-center"
                        data-speed-tier={option.tier}
                      >
                        <FastBolt ultra={option.tier === "ultrafast"} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate">{option.label}</span>
                        {option.description ? (
                          <span className="line-clamp-1 text-muted-foreground text-xs">
                            {option.description}
                          </span>
                        ) : null}
                      </span>
                      <MenuRadioItemIndicator />
                    </span>
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </MenuPopup>
          </Menu>
        ) : null}

        {props.onResetToDefault ? (
          <SharedTooltipTrigger
            render={
              <button
                type="button"
                aria-label={gt`Reset to default`}
                disabled={props.disabled || !props.canResetToDefault}
                className="codex-ultra-action codex-ultra-action-reset"
                onClick={props.onResetToDefault}
              />
            }
            label={gt`Reset to default`}
          >
            <RotateCcwIcon aria-hidden="true" className="size-3" />
          </SharedTooltipTrigger>
        ) : null}
      </div>

      {activeChoice?.description ? (
        <p className="px-1 text-center text-muted-foreground text-xs leading-snug">
          {activeChoice.description}
        </p>
      ) : null}
    </div>
  );
}
