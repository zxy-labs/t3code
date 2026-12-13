import { InfinityIcon } from "lucide-react";
import { type CSSProperties, useEffectEvent, useLayoutEffect, useRef, useState } from "react";

import { useMediaQuery } from "~/hooks/useMediaQuery";
import { observeVisibleAnimation } from "~/lib/visibleAnimation";

const COLUMNS = 72;
const ROWS = 6;
const FRAMES = 144;
const PERIOD = 4.2;
const LOOP_RETURN_PERCENTAGES = [0, 29, 64];
const SPEED_TRANSITION_MS = 320;
const BURSTS = [0, 0.46, 1.1, 1.43, 2.08, 2.6, 3.27, 3.8];
const RHYTHMS = {
  regular: [BURSTS],
  maximum: [
    BURSTS,
    [0.24, 0.93, 1.51, 2.19, 2.57, 3.16, 3.85],
    [0.18, 0.51, 0.93, 1.58, 1.91, 2.45, 3.04, 3.38, 3.83],
  ],
};

function crest(age: number, peak: number, width: number) {
  const t = (age - peak) / width;
  return Math.exp(-t * t);
}

function makePalette(maximum: boolean) {
  const levels = maximum ? 9 : 5;
  return Array.from({ length: levels }, (_, step) => {
    const level = step / (levels - 1);
    const tint = (0.2 + 0.8 * level) ** 1.4;
    const alpha = 255 * ((maximum ? 0.14 : 0.08) + 0.77 * level);
    return new Uint8ClampedArray(
      maximum
        ? [138 + 117 * tint, 113 + 136 * tint, 255, alpha]
        : [255 - 95 * tint, 255 - 105 * tint, 255 - 20 * tint, alpha],
    );
  });
}

// Sample the desktop shader's overlapping diamond waves once, at one texel per cell.
// CSS steps through the strip without a permanent render loop or a WebGL context per slider.
function makeDiffusionFrames(mode: keyof typeof RHYTHMS) {
  const rhythms = RHYTHMS[mode];
  const maximum = mode === "maximum";
  const frames = FRAMES * rhythms.length;
  const sheet = new ImageData(COLUMNS, ROWS * frames);
  const palette = makePalette(maximum);
  const levels = palette.length;
  const bursts = rhythms.flatMap((times, i) => times.map((time) => i * PERIOD + time));
  const duration = PERIOD * rhythms.length;
  const meanGap = duration / bursts.length;
  const waves = bursts.map((time, i) => {
    const gap = time - (bursts[i - 1] ?? bursts[bursts.length - 1]! - duration);
    const gain = maximum
      ? 0.82 + (gap - meanGap) * 0.5 + (Math.random() - 0.5) * 0.12
      : 0.82 * (0.85 + Math.random() * 0.3);
    return {
      time,
      row: Math.floor(ROWS * (0.35 + Math.random() * 0.3)),
      speed: 20 + 16 * gain,
      range: (maximum ? 16 : 10) + 45 * gain,
      density: 0.3 + 0.55 * gain,
      pulse: Float32Array.from({ length: FRAMES }, (_, frame) => {
        const age = (frame / FRAMES) * PERIOD;
        const strength = 0.55 + 0.45 * gain;
        if (maximum) {
          const head = 2.35 * crest(age, 0.09, 0.06);
          const echo = 1.5 * crest(age, 0.27, 0.07);
          const tail = 0.34 * Math.exp(-age * 2.25);
          return (head + echo + tail) * strength;
        }
        const head = 1.25 * Math.exp(-age * 5);
        const tail = 0.65 * Math.exp(-age * (3.3 - 2.53 * gain));
        return (head + tail) * strength;
      }),
    };
  });

  const energy = new Float32Array(frames);
  for (let cell = 0; cell < COLUMNS * ROWS; cell++) {
    const x = COLUMNS - 1 - (cell % COLUMNS);
    const y = Math.floor(cell / COLUMNS);
    const jitter = (Math.random() - 0.5) * (maximum ? 0.026 : 0.2);
    const brightness = 0.35 + 0.65 * Math.random();
    energy.fill(0);

    for (const wave of waves) {
      if (Math.random() > wave.density) continue;
      const distance = x + Math.abs(y - wave.row);
      const arrival = wave.time + distance / wave.speed + jitter;
      const falloff = Math.exp(
        -distance / (wave.range * (maximum ? 1 : 0.85)) - Math.max(0, distance - wave.range) * 0.12,
      );
      // Carry each tail into the next rhythm, including across the loop boundary.
      const start = Math.round((arrival / PERIOD) * FRAMES) + frames;
      for (let age = 0; age < wave.pulse.length; age++) {
        const frame = (start + age) % frames;
        energy[frame] = energy[frame]! + wave.pulse[age]! * falloff * brightness;
      }
    }

    const a = Math.random();
    const b = Math.random();
    const cycles = maximum ? 2 + Math.floor(Math.random() * 3) : 1;
    for (let frame = 0; frame < frames; frame++) {
      const phase = (frame / frames) * Math.PI * 2;
      const drift = 0.5 + 0.5 * Math.sin(phase * cycles + a * Math.PI * 2);
      const light = (a + (b - a) * drift) ** 1.9;
      const stream = 0.9 + 0.16 * Math.sin(phase * rhythms.length - x * 0.45 + b * 2);
      const shimmer = maximum ? 0.28 + 0.72 * light : 0.16 + 0.84 * light;
      const value = Math.min(maximum ? 1.65 : 1, energy[frame]!) * shimmer * stream;
      if (value < 0.04) continue;
      const step = Math.min(levels - 1, Math.floor(value * levels));
      const offset = (frame * COLUMNS * ROWS + cell) * 4;
      sheet.data.set(palette[step]!, offset);
    }
  }
  return sheet;
}

const LOOP_COLUMNS = 55;

// An outgoing wave and its return travel through opposite rows of the same fixed grid.
// The turn at the thumb shares its timing with the two halves of the infinity glyph.
function makeLoopFrames() {
  const sheet = new ImageData(LOOP_COLUMNS, ROWS * FRAMES);
  const palette = makePalette(true);
  const pulse = Float32Array.from({ length: FRAMES }, (_, frame) => {
    let light = 0;
    for (const start of LOOP_RETURN_PERCENTAGES) {
      const age = ((frame / FRAMES - start / 100 + 1.1) % 1) - 0.1;
      light += 1.3 * crest(age, 0, 0.024) + 0.64 * crest(age, 0.055, 0.041);
    }
    return light;
  });

  const middle = (ROWS - 1) / 2;
  for (let x = 0; x < LOOP_COLUMNS; x++) {
    const angle = Math.acos(1 - (2 * x) / (LOOP_COLUMNS - 1));
    const delay = Math.round((angle / (2 * Math.PI)) * FRAMES);
    const bend = 1.55 * Math.sin(angle);
    for (let y = 0; y < ROWS; y++) {
      const outward = crest(y, middle + bend, 1.28);
      const returning = crest(y, middle - bend, 1.28);
      const gain = 0.45 + 0.65 * Math.random();
      const phase = Math.random() * 2 * Math.PI;
      for (let frame = 0; frame < FRAMES; frame++) {
        const wave =
          outward * pulse[(frame + FRAMES - delay) % FRAMES]! +
          returning * pulse[(frame + delay) % FRAMES]!;
        const shimmer = 0.5 + 0.5 * Math.sin(phase + (frame / FRAMES) * 6 * Math.PI);
        const light = gain * (wave + 0.18 * shimmer);
        if (light < 0.04) continue;
        const step = Math.min(palette.length - 1, Math.floor(light * palette.length));
        const offset = ((frame * ROWS + y + 1) * LOOP_COLUMNS - 1 - x) * 4;
        sheet.data.set(palette[step]!, offset);
      }
    }
  }
  return sheet;
}

function createStrip(mode: keyof typeof RHYTHMS | "persistent") {
  let diffusion: ImageData | undefined;
  function paint(canvas: HTMLCanvasElement | null) {
    const context = canvas?.getContext("2d");
    if (!context) return;
    diffusion ??= mode === "persistent" ? makeLoopFrames() : makeDiffusionFrames(mode);
    context.putImageData(diffusion, 0, 0);
  }
  const rhythms = mode === "persistent" ? 1 : RHYTHMS[mode].length;
  return { paint, frames: FRAMES * rhythms, rhythms };
}

const regularStrip = createStrip("regular");
const maximumStrip = createStrip("maximum");
const loopStrip = createStrip("persistent");

const loopGlowStyle = {
  "--period": `${PERIOD}s`,
  "--loop-crest": `linear(${LOOP_RETURN_PERCENTAGES.map(
    (p) => `0 ${p}%, 1 ${p + 1.2}%, 0.8 ${p + 2.4}%, 0.18 ${p + 5}%, 0 ${p + 8}%`,
  ).join(", ")}, 0 100%)`,
} as CSSProperties;

export function ClaudeLoopGlow() {
  return (
    <span aria-hidden="true" className="cpo-infinity-glow" style={loopGlowStyle}>
      <InfinityIcon className="size-4" />
      <InfinityIcon className="size-4" />
    </span>
  );
}

export function ClaudeEffortMotion({
  intensity: target,
  speed,
  persistent = false,
}: {
  readonly intensity: number;
  readonly speed: "standard" | "fast" | "ultrafast";
  readonly persistent?: boolean;
}) {
  const layer = useRef<HTMLSpanElement>(null);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [{ intensity, entered }, setLevel] = useState({ intensity: target, entered: false });
  const leaving = target !== intensity;
  const showLatest = useEffectEvent((entered: boolean) => setLevel({ intensity: target, entered }));

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- finish the outgoing layer's fade once, even when a drag crosses several stops
  useLayoutEffect(() => {
    const node = layer.current;
    if (!leaving || !node) return;
    const animate = !reducedMotion && !node.closest('[data-disabled="true"]');
    const fade = node.animate(
      { opacity: [getComputedStyle(node).opacity, "0"] },
      { duration: animate ? 85 : 0, fill: animate ? "forwards" : "none" },
    );
    fade.onfinish = () => showLatest(animate);
    return () => fade.cancel();
  }, [leaving, reducedMotion]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- changing CSS duration would remap elapsed time to a different frame of the wave
  useLayoutEffect(() => {
    if (reducedMotion) return;
    const wave = layer.current?.querySelector("canvas")?.getAnimations()[0];
    if (!wave) return;
    const lobes = persistent
      ? layer.current
          ?.closest(".cpo-rail")
          ?.querySelector(".cpo-infinity-glow")
          ?.getAnimations({ subtree: true })
      : undefined;
    const updateRate = (next: number) => {
      wave.updatePlaybackRate(next);
      lobes?.forEach((lobe) => lobe.updatePlaybackRate(next));
    };
    const multiplier = speed === "standard" ? 1 : speed === "fast" ? 1.6 : 2.5;
    const rate = (0.55 + 0.45 * intensity) * multiplier;
    const from = wave.playbackRate;
    if (wave.playState !== "running" || !wave.currentTime || from === rate) {
      updateRate(rate);
      return;
    }

    const start = performance.now();
    let frame: number;
    const step = (now: number) => {
      const t = Math.max(0, (now - start) / SPEED_TRANSITION_MS);
      if (t >= 1 || wave.playState !== "running") {
        updateRate(rate);
        return;
      }
      const eased = t * t * (3 - 2 * t);
      updateRate(from + (rate - from) * eased);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [intensity, speed, reducedMotion, persistent]);

  const strip = persistent ? loopStrip : intensity === 1 ? maximumStrip : regularStrip;
  const columns = persistent ? LOOP_COLUMNS : COLUMNS;
  return (
    <span
      key={intensity}
      aria-hidden="true"
      ref={layer}
      className="claude-effort-motion"
      data-entered={entered}
      data-minimum={intensity === 0}
      data-maximum={!persistent && intensity === 1}
      style={
        {
          "--energy": intensity,
          "--columns": columns,
          "--frames": strip.frames,
          "--rhythms": strip.rhythms,
          "--period": `${PERIOD}s`,
        } as CSSProperties
      }
    >
      <span ref={persistent ? undefined : observeVisibleAnimation} className="claude-effort-field">
        <span className="claude-effort-cells">
          <canvas
            ref={strip.paint}
            className="claude-effort-frames"
            width={columns}
            height={ROWS * strip.frames}
          />
        </span>
      </span>
    </span>
  );
}
