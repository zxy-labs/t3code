export interface PixelCodeRainRenderer {
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(
    time: number,
    orbitYaw: number,
    orbitPitch: number,
    reveal: number,
    isDark: boolean,
    reducedMotion: boolean,
  ): void;
  destroy(): void;
}

// Crisp 5x7 pixel-art bitmap definitions so every code glyph renders as discrete square pixels.
const PIXEL_FONT_5X7: Readonly<Record<string, readonly string[]>> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "@": ["11111", "10001", "10001", "10001", "10001", "10001", "11111"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  c: ["00000", "00000", "01110", "10001", "10000", "10001", "01110"],
  d: ["00001", "00001", "01101", "10011", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11100", "01000", "01000", "01000"],
  g: ["00000", "00000", "01111", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "10110", "11001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10001"],
  n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11110", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
  ";": ["00000", "00100", "00000", "00000", "00100", "00100", "01000"],
  ":": ["00000", "00100", "00000", "00000", "00100", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

const RAIN_STREAMS: readonly string[] = [
  "const_ast=0x1f;",
  "async_stream<>",
  "await_verify()",
  "codex::deploy",
  ">_patch_v6.2",
  "fn_compile(src)",
  "010110_diff=>",
  "return_emit()",
];

const RAIN_SCRAMBLE = ["0", "1", ">", "+", "=", ":", "/"] as const;

const RAIN_PRISM_STOPS_DARK: readonly (readonly [number, number, number])[] = [
  [112, 194, 255],
  [54, 126, 248],
  [78, 98, 255],
  [114, 78, 252],
  [74, 148, 255],
];

const RAIN_PRISM_STOPS_LIGHT: readonly (readonly [number, number, number])[] = [
  [36, 118, 232],
  [20, 86, 212],
  [68, 76, 224],
  [104, 62, 232],
  [76, 128, 236],
];

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function hash01(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function drawPixelChar(
  ctx: CanvasRenderingContext2D,
  ch: string,
  x: number,
  y: number,
  dot: number,
  gap: number,
): void {
  const glyph = PIXEL_FONT_5X7[ch] ?? PIXEL_FONT_5X7[ch.toLowerCase()];
  if (!glyph) return;
  const step = dot + gap;
  for (let row = 0; row < glyph.length; row++) {
    const line = glyph[row]!;
    for (let col = 0; col < line.length; col++) {
      if (line[col] === "1") {
        ctx.fillRect(Math.round(x + col * step), Math.round(y + row * step), dot, dot);
      }
    }
  }
}

function rainPrismRgba(phase: number, alpha: number, isDark: boolean, boost = 1): string {
  const stops = isDark ? RAIN_PRISM_STOPS_DARK : RAIN_PRISM_STOPS_LIGHT;
  const count = stops.length;
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * count;
  const idx0 = Math.floor(scaled) % count;
  const idx1 = (idx0 + 1) % count;
  const local = scaled - Math.floor(scaled);
  const blend = 0.5 - 0.5 * Math.cos(local * Math.PI);
  const c0 = stops[idx0]!;
  const c1 = stops[idx1]!;
  const scale = isDark ? boost : Math.min(1.06, 0.94 * boost);
  const r = Math.min(255, Math.round((c0[0] + (c1[0] - c0[0]) * blend) * scale));
  const g = Math.min(255, Math.round((c0[1] + (c1[1] - c0[1]) * blend) * scale));
  const b = Math.min(255, Math.round((c0[2] + (c1[2] - c0[2]) * blend) * scale));
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function rainHuePhase(nx: number, ny: number, t: number, lane: number, side: number): number {
  const waveA = Math.sin(nx * 6.4 + ny * 3.8 - t * 0.52);
  const waveB = Math.cos(nx * 5.2 - ny * 5.1 + t * 0.36 + lane * 0.92);
  const base = side * 0.31 + (lane % 3) * 0.24 + t * 0.055;
  return base + waveA * 0.25 + waveB * 0.2;
}

function drawPixelStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pxSize: number,
  phase: number,
  alpha: number,
  isDark: boolean,
  extended: boolean,
): void {
  const x = Math.round(cx);
  const y = Math.round(cy);
  const s = pxSize;
  ctx.fillStyle = isDark
    ? `rgba(238, 247, 255, ${Math.min(1, alpha * 1.15).toFixed(3)})`
    : `rgba(21, 26, 35, ${Math.min(1, alpha * 0.95).toFixed(3)})`;
  ctx.fillRect(x, y, s, s);

  ctx.fillStyle = rainPrismRgba(phase, alpha * 0.82, isDark, 1.18);
  ctx.fillRect(x - s, y, s, s);
  ctx.fillRect(x + s, y, s, s);
  ctx.fillRect(x, y - s, s, s);
  ctx.fillRect(x, y + s, s, s);

  if (extended) {
    ctx.fillStyle = rainPrismRgba(phase + 0.12, alpha * 0.42, isDark, 1.1);
    ctx.fillRect(x - s * 2, y, s, s);
    ctx.fillRect(x + s * 2, y, s, s);
    ctx.fillRect(x, y - s * 2, s, s);
    ctx.fillRect(x, y + s * 2, s, s);
  }
}

function drawPixelCornerFrames(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  reveal: number,
  isDark: boolean,
  reduced: boolean,
): void {
  const pad = 22;
  const p = 2;
  const arm = 7;
  const corners = [
    { x: pad, y: pad, dx: 1, dy: 1, phaseOff: 0.0 },
    { x: width - pad - p, y: pad, dx: -1, dy: 1, phaseOff: 0.28 },
    { x: pad, y: height - pad - p, dx: 1, dy: -1, phaseOff: 0.56 },
    { x: width - pad - p, y: height - pad - p, dx: -1, dy: -1, phaseOff: 0.82 },
  ] as const;

  for (let i = 0; i < corners.length; i++) {
    const c = corners[i]!;
    const phase = t * 0.055 + c.phaseOff;
    const baseAlpha = (isDark ? 0.34 : 0.38) * reveal;

    for (let step = 0; step < arm; step++) {
      const fade = 1 - step / (arm + 1.5);
      ctx.fillStyle = rainPrismRgba(phase + step * 0.03, baseAlpha * fade, isDark, 1.1);
      ctx.fillRect(Math.round(c.x + c.dx * step * p), Math.round(c.y), p, p);
      if (step > 0) {
        ctx.fillRect(Math.round(c.x), Math.round(c.y + c.dy * step * p), p, p);
      }
    }

    ctx.fillStyle = rainPrismRgba(phase + 0.16, baseAlpha * 0.72, isDark, 1.15);
    ctx.fillRect(Math.round(c.x + c.dx * p * 2), Math.round(c.y + c.dy * p * 2), p, p);

    const pulse = reduced ? 0.7 : 0.28 + 0.72 * Math.sin(t * 2.2 + i * 1.7) ** 2;
    ctx.fillStyle = rainPrismRgba(phase + 0.3, baseAlpha * 1.25 * pulse, isDark, 1.25);
    ctx.fillRect(Math.round(c.x + c.dx * (arm + 2) * p), Math.round(c.y), p, p);
  }
}

interface RainColumnSpec {
  readonly side: 0 | 1;
  readonly lane: number;
  readonly layer: 0 | 1 | 2;
  readonly layerRank: number;
  readonly innerFrac: number;
  readonly xOffsetFrac: number;
  readonly speed: number;
  readonly tailLen: number;
  readonly streamIdx: number;
  readonly seed: number;
}

function buildRainColumns(): readonly RainColumnSpec[] {
  const cols: RainColumnSpec[] = [];
  const lanesPerSide = 16;
  // Separate every mid and hero stream with a quiet far-plane lane so glows stay distinct.
  const laneLayers: readonly (0 | 1 | 2)[] = [0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 1, 0, 2, 0, 0];

  for (let side = 0; side < 2; side++) {
    const rankByLayer = [0, 0, 0];
    for (let lane = 0; lane < lanesPerSide; lane++) {
      const layer = laneLayers[lane]!;
      const layerRank = rankByLayer[layer]!;
      rankByLayer[layer] = layerRank + 1;
      const seed = (side + 1) * 317 + lane * 67 + layer * 911;
      const innerFrac = lane / (lanesPerSide - 1);
      const xOffsetFrac = 0.012 + innerFrac * 0.326;
      const speed =
        layer === 0
          ? 24 + hash01(seed + 2) * 14
          : layer === 1
            ? 42 + hash01(seed + 2) * 18
            : 58 + hash01(seed + 2) * 18;
      const tailLen =
        layer === 0
          ? 14 + Math.floor(hash01(seed + 3) * 7)
          : layer === 1
            ? 16 + Math.floor(hash01(seed + 3) * 7)
            : 17 + Math.floor(hash01(seed + 3) * 6);

      cols.push({
        side: side as 0 | 1,
        lane,
        layer,
        layerRank,
        innerFrac,
        xOffsetFrac,
        speed,
        tailLen,
        streamIdx: (lane + side * 3) % RAIN_STREAMS.length,
        seed,
      });
    }
  }
  return cols;
}

const RAIN_COLUMNS = buildRainColumns();

function renderRain(
  ctx: CanvasRenderingContext2D,
  bloomCanvas: HTMLCanvasElement | null,
  bloomCtx: CanvasRenderingContext2D | null,
  width: number,
  height: number,
  time: number,
  orbitYaw: number,
  orbitPitch: number,
  reveal: number,
  isDark: boolean,
  reduced: boolean,
): void {
  const t = reduced ? 4.2 : time;
  const auraRadius = Math.max(width * 0.44, 440);

  // Living AGY-inspired multicolor iridescent aurora field drifting smoothly behind the pixel code rain.
  const auraLobes = [
    {
      cx: width * (0.14 + 0.06 * Math.sin(t * 0.28)),
      cy: height * (0.38 + 0.09 * Math.cos(t * 0.31)),
      phase: t * 0.048,
      radius: Math.min(auraRadius * 0.86, height * 0.36),
      alpha: 0.17,
    },
    {
      cx: width * (0.18 + 0.06 * Math.cos(t * 0.25)),
      cy: height * (0.76 + 0.08 * Math.sin(t * 0.27)),
      phase: t * 0.048 + 0.24,
      radius: Math.min(auraRadius * 0.92, height * 0.44),
      alpha: 0.16,
    },
    {
      cx: width * (0.86 + 0.06 * Math.cos(t * 0.29)),
      cy: height * (0.38 + 0.09 * Math.sin(t * 0.26)),
      phase: t * 0.048 + 0.48,
      radius: Math.min(auraRadius * 0.86, height * 0.36),
      alpha: 0.17,
    },
    {
      cx: width * (0.82 + 0.06 * Math.sin(t * 0.24)),
      cy: height * (0.76 + 0.08 * Math.cos(t * 0.3)),
      phase: t * 0.048 + 0.68,
      radius: Math.min(auraRadius * 0.92, height * 0.44),
      alpha: 0.16,
    },
    {
      cx: width * (0.5 + 0.14 * Math.sin(t * 0.22)),
      cy: height * (0.34 + 0.06 * Math.cos(t * 0.25)),
      phase: t * 0.048 + 0.86,
      radius: Math.min(auraRadius * 0.72, height * 0.3),
      alpha: 0.11,
    },
  ] as const;

  for (let i = 0; i < auraLobes.length; i++) {
    const lobe = auraLobes[i]!;
    const grad = ctx.createRadialGradient(lobe.cx, lobe.cy, 12, lobe.cx, lobe.cy, lobe.radius);
    const scale = isDark ? 1.0 : 0.56;
    grad.addColorStop(0, rainPrismRgba(lobe.phase, lobe.alpha * scale * reveal, isDark, 1.08));
    grad.addColorStop(
      0.46,
      rainPrismRgba(lobe.phase + 0.18, lobe.alpha * 0.48 * scale * reveal, isDark, 0.98),
    );
    grad.addColorStop(1, isDark ? "rgba(8, 10, 15, 0)" : "rgba(239, 242, 247, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // Quarter-res offscreen bloom buffer so interwoven prism heads radiate smooth OLED bloom.
  const useBloom = isDark && bloomCanvas !== null && bloomCtx !== null;
  let bw = 0;
  let bh = 0;
  if (useBloom) {
    bw = Math.max(2, Math.round(width * 0.25));
    bh = Math.max(2, Math.round(height * 0.25));
    if (bloomCanvas.width !== bw || bloomCanvas.height !== bh) {
      bloomCanvas.width = bw;
      bloomCanvas.height = bh;
    }
    bloomCtx.clearRect(0, 0, bw, bh);
  }

  const layerDot = [1.2, 1.75, 2.25] as const;
  const layerGap = [0.55, 0.72, 0.88] as const;
  const layerRowStep = [14, 18, 22] as const;
  const layerAlpha = [0.58, 0.9, 1.0] as const;
  const layerParallax = [8, 16, 26] as const;

  for (let i = 0; i < RAIN_COLUMNS.length; i++) {
    const col = RAIN_COLUMNS[i]!;
    const dot = layerDot[col.layer]!;
    const gap = layerGap[col.layer]!;
    const rowStep = layerRowStep[col.layer]!;
    const depthAlpha = layerAlpha[col.layer]!;
    const pAmp = layerParallax[col.layer]!;

    const colReveal = reduced
      ? 1
      : smoothstep(
          col.innerFrac * 0.42 + col.layer * 0.08,
          col.innerFrac * 0.42 + col.layer * 0.08 + 0.34,
          reveal,
        );
    if (colReveal <= 0.01) continue;

    const xBase =
      col.side === 0 ? 18 + col.xOffsetFrac * width : width - 26 - col.xOffsetFrac * width;
    const px = xBase + orbitYaw * (col.side === 0 ? -pAmp : pAmp);
    const nx = px / Math.max(1, width);
    const curtainDepthFade = Math.pow(1 - col.innerFrac * 0.56, 1.16);
    const glyphs = RAIN_STREAMS[col.streamIdx]!;
    const totalLoop = height + col.tailLen * rowStep + 40;
    const phaseBase =
      col.layer === 2
        ? (col.layerRank * 0.26 + col.side * 0.14 + hash01(col.seed + 7) * 0.08) % 1
        : col.layer === 1
          ? (col.layerRank * 0.33 + col.side * 0.19 + 0.15 + hash01(col.seed + 7) * 0.1) % 1
          : (col.layerRank * 0.17 + col.side * 0.11 + hash01(col.seed + 7) * 0.14) % 1;
    const pulseCount = col.layer <= 1 && col.innerFrac < 0.66 ? 2 : 1;

    for (let pulseIdx = 0; pulseIdx < pulseCount; pulseIdx++) {
      const dropPhase = (phaseBase + pulseIdx * 0.5) % 1;
      const headY = ((t * col.speed + dropPhase * totalLoop) % totalLoop) - 28 + orbitPitch * pAmp;
      const headNy = Math.max(0, Math.min(1, headY / Math.max(1, height)));
      const headHue = rainHuePhase(nx, headNy, t, col.lane, col.side);

      // Stepped dashed pixel guide thread behind foreground hero streams.
      if (col.layer === 2) {
        const railTop = Math.max(20, headY - col.tailLen * rowStep);
        const railBot = Math.min(height - 26, headY - 6);
        const railX = Math.round(px + (dot + gap) * 2.2);
        const railSpan = Math.max(1, railBot - railTop);
        for (let ry = Math.floor(railTop / 6) * 6; ry < railBot; ry += 6) {
          const frac = (ry - railTop) / railSpan;
          const rNy = ry / Math.max(1, height);
          const heroDx = (nx - 0.5) / 0.28;
          const heroDy = (rNy - 0.43) / 0.24;
          const hArch = smoothstep(0.45, 1.38, heroDx * heroDx + heroDy * heroDy);
          const dockDx = (nx - 0.5) / 0.37;
          const dockDy = (rNy - 0.9) / 0.17;
          const dArch = smoothstep(0.32, 1.25, dockDx * dockDx + dockDy * dockDy);
          const ra =
            frac * frac * (isDark ? 0.26 : 0.22) * curtainDepthFade * hArch * dArch * colReveal;
          if (ra < 0.015) continue;
          ctx.fillStyle = rainPrismRgba(headHue + (1 - frac) * 0.24, ra, isDark, 1.1);
          ctx.fillRect(railX, Math.round(ry), 1, 3);
        }
      }

      for (let k = 0; k < col.tailLen; k++) {
        const y = headY - k * rowStep;
        if (y < 24 || y > height - 28) continue;

        const ny = y / Math.max(1, height);
        const edgeY = smoothstep(24, 86, y) * smoothstep(height - 28, height - 102, y);

        const heroDx = (nx - 0.5) / 0.28;
        const heroDy = (ny - 0.43) / 0.24;
        const heroArch = smoothstep(0.45, 1.38, heroDx * heroDx + heroDy * heroDy);
        const dockDx = (nx - 0.5) / 0.37;
        const dockDy = (ny - 0.9) / 0.17;
        const dockArch = smoothstep(0.32, 1.25, dockDx * dockDx + dockDy * dockDy);

        const tailFrac = 1 - k / col.tailLen;
        const tailFade = Math.pow(tailFrac, 1.18);
        const energyWave =
          col.layer >= 1 ? 0.88 + 0.18 * Math.sin(k * 0.65 - t * 4.4 + col.seed) : 1.0;
        const pulseScale = pulseIdx === 1 ? 0.78 : 1.0;
        const modeGain = isDark ? 1.0 : 1.16;
        const alpha =
          curtainDepthFade *
          edgeY *
          heroArch *
          dockArch *
          tailFade *
          depthAlpha *
          colReveal *
          energyWave *
          pulseScale *
          modeGain *
          (k === 0 ? 1.0 : 0.92);
        if (alpha < 0.02) continue;

        const rowIndex = Math.floor(y / rowStep);
        const textIdx =
          (((rowIndex + col.seed + pulseIdx * 5) % glyphs.length) + glyphs.length) % glyphs.length;
        const isScrambling =
          !reduced && (k === 0 || (k === 1 && hash01(col.seed + rowIndex * 19) > 0.65));
        const ch = isScrambling
          ? RAIN_SCRAMBLE[Math.floor(t * 9 + col.seed + k * 3) % RAIN_SCRAMBLE.length]!
          : k === col.tailLen - 1 && col.layer > 0
            ? "@"
            : glyphs[textIdx]!;

        const glyphPhase = rainHuePhase(nx, ny, t, col.lane, col.side) + k * 0.042;

        if (k === 0) {
          ctx.fillStyle = isDark
            ? `rgba(238, 247, 255, ${Math.min(1, alpha).toFixed(3)})`
            : `rgba(21, 26, 35, ${Math.min(1, alpha * 0.96).toFixed(3)})`;
          drawPixelChar(ctx, ch, px, y, dot, gap);

          // Stepped pixel micro-glints flanking hero heads.
          if (col.layer === 2 && alpha > 0.34) {
            const glyphW = dot * 5 + gap * 4;
            const midY = Math.round(y + (dot * 7 + gap * 6) * 0.5);
            ctx.fillStyle = rainPrismRgba(glyphPhase, alpha * (isDark ? 0.76 : 0.72), isDark, 1.22);
            ctx.fillRect(Math.round(px - 5), midY, 2, 2);
            ctx.fillRect(Math.round(px + glyphW + 3), midY, 2, 2);
            ctx.fillStyle = rainPrismRgba(
              glyphPhase + 0.14,
              alpha * (isDark ? 0.46 : 0.48),
              isDark,
              1.15,
            );
            ctx.fillRect(Math.round(px + (col.side === 0 ? glyphW + 6 : -8)), midY - 4, 2, 2);
          }

          if (useBloom && col.layer >= 1) {
            const bx = (px / width) * bw;
            const by = (y / height) * bh;
            bloomCtx.fillStyle = rainPrismRgba(glyphPhase, Math.min(0.92, alpha * 0.9), true, 1.32);
            bloomCtx.fillRect(
              Math.round(bx - 1),
              Math.round(by - 1),
              col.layer === 2 ? 5 : 4,
              col.layer === 2 ? 6 : 5,
            );
          }
        } else {
          const warmth = k <= 2 ? 1.24 : k <= 6 ? 1.06 : 0.88;
          ctx.fillStyle = rainPrismRgba(glyphPhase, alpha, isDark, warmth);
          drawPixelChar(ctx, ch, px, y, dot, gap);

          if (useBloom && col.layer === 2 && k <= 4) {
            const bx = (px / width) * bw;
            const by = (y / height) * bh;
            bloomCtx.fillStyle = rainPrismRgba(glyphPhase, alpha * 0.44, true, 1.16);
            bloomCtx.fillRect(Math.round(bx), Math.round(by), 3, 4);
          }
        }
      }

      // Crisp pixel-art telemetry ornament and 4-point pixel diamond star beside hero streams.
      if (col.layer === 2) {
        const dir = col.side === 0 ? 1 : -1;
        const packetY = headY - 4.4 * rowStep;
        if (packetY > 44 && packetY < height - 64) {
          const pNy = packetY / Math.max(1, height);
          const heroDx = (nx - 0.5) / 0.28;
          const heroDy = (pNy - 0.43) / 0.24;
          const hArch = smoothstep(0.45, 1.38, heroDx * heroDx + heroDy * heroDy);
          const dockDx = (nx - 0.5) / 0.37;
          const dockDy = (pNy - 0.9) / 0.17;
          const dArch = smoothstep(0.32, 1.25, dockDx * dockDx + dockDy * dockDy);
          const packetAlpha = curtainDepthFade * hArch * dArch * colReveal * 0.62;
          if (packetAlpha > 0.04) {
            const packetX = Math.round(px + dir * (col.side === 0 ? 22 : 14));
            const packetPhase = headHue + 0.24;
            if ((col.layerRank + col.side) % 2 === 0) {
              const py = Math.round(packetY);
              ctx.fillStyle = rainPrismRgba(packetPhase, packetAlpha * 0.92, isDark, 1.24);
              ctx.fillRect(packetX, py - 4, 2, 2);
              ctx.fillRect(packetX, py + 4, 2, 2);
              ctx.fillRect(packetX - 4, py, 2, 2);
              ctx.fillRect(packetX + 4, py, 2, 2);
              ctx.fillStyle = rainPrismRgba(packetPhase + 0.18, packetAlpha * 0.55, isDark, 1.15);
              ctx.fillRect(packetX, py, 2, 2);
            } else {
              const bitTick = reduced ? 2 : Math.floor(t * 4.2 + col.seed) % 4;
              const barWidths = [2, 6, 4] as const;
              for (let b = 0; b < 3; b++) {
                const lit = (bitTick + b) % 3 !== 0;
                const bwPx = barWidths[(b + bitTick) % 3]!;
                ctx.fillStyle = rainPrismRgba(
                  packetPhase + b * 0.1,
                  packetAlpha * (lit ? 0.96 : 0.36),
                  isDark,
                  1.22,
                );
                ctx.fillRect(
                  col.side === 0 ? packetX : packetX - bwPx + 2,
                  Math.round(packetY + b * 4),
                  bwPx,
                  2,
                );
              }
            }
          }
        }

        const starY = headY - 8.5 * rowStep + Math.sin(t * 1.9 + col.seed) * 7;
        if (starY > 36 && starY < height - 56) {
          const starX = px + dir * (15 + Math.cos(t * 1.4 + col.seed) * 5);
          const sNx = starX / Math.max(1, width);
          const sNy = starY / Math.max(1, height);
          const heroDx = (sNx - 0.5) / 0.28;
          const heroDy = (sNy - 0.43) / 0.24;
          const hArch = smoothstep(0.45, 1.38, heroDx * heroDx + heroDy * heroDy);
          const dockDx = (sNx - 0.5) / 0.37;
          const dockDy = (sNy - 0.9) / 0.17;
          const dArch = smoothstep(0.32, 1.25, dockDx * dockDx + dockDy * dockDy);
          const twinkle = reduced ? 0.72 : 0.25 + 0.75 * Math.sin(t * 3.1 + col.seed * 1.3) ** 2;
          const starAlpha = curtainDepthFade * hArch * dArch * twinkle * 0.72 * colReveal;
          if (starAlpha > 0.05) {
            const starPhase = rainHuePhase(sNx, sNy, t, col.lane + 2, col.side) + 0.24;
            drawPixelStar(ctx, starX, starY, 2, starPhase, starAlpha, isDark, twinkle > 0.76);
            if (useBloom) {
              bloomCtx.fillStyle = rainPrismRgba(starPhase, starAlpha * 0.58, true, 1.25);
              bloomCtx.fillRect(
                Math.round((starX / width) * bw),
                Math.round((starY / height) * bh),
                3,
                3,
              );
            }
          }
        }
      }
    }
  }

  // Ambient twinkling 4-point pixel stars nested along the outer curtains.
  for (let s = 0; s < 10; s++) {
    const side = s % 2;
    const marginFrac = 0.03 + hash01(s * 53 + 11) * 0.25;
    const sx = side === 0 ? width * marginFrac : width * (1 - marginFrac);
    const sy = height * (0.12 + hash01(s * 71 + 19) * 0.74);
    const sNx = sx / Math.max(1, width);
    const sNy = sy / Math.max(1, height);
    const heroDx = (sNx - 0.5) / 0.28;
    const heroDy = (sNy - 0.43) / 0.24;
    const hArch = smoothstep(0.45, 1.38, heroDx * heroDx + heroDy * heroDy);
    const dockDx = (sNx - 0.5) / 0.37;
    const dockDy = (sNy - 0.9) / 0.17;
    const dArch = smoothstep(0.32, 1.25, dockDx * dockDx + dockDy * dockDy);
    const twinkle = reduced
      ? 0.65
      : 0.14 + 0.86 * Math.sin(t * (1.7 + (s % 3) * 0.45) + s * 2.1) ** 2;
    const sa = hArch * dArch * twinkle * 0.56 * reveal;
    if (sa < 0.04) continue;
    const phase = rainHuePhase(sNx, sNy, t, s, side);
    drawPixelStar(ctx, sx, sy, 2, phase, sa, isDark, twinkle > 0.82 && s % 3 === 0);
  }

  drawPixelCornerFrames(ctx, width, height, t, reveal, isDark, reduced);

  if (useBloom) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(6px)";
    ctx.globalAlpha = 0.68 * reveal;
    ctx.drawImage(bloomCanvas, 0, 0, width, height);
    ctx.filter = "none";
    ctx.restore();
  }
}

export function createPixelCodeRainRenderer(canvas: HTMLCanvasElement): PixelCodeRainRenderer {
  const ctx = canvas.getContext("2d", { alpha: true });
  const bloomCanvas = document.createElement("canvas");
  const bloomCtx = bloomCanvas.getContext("2d", { alpha: true });
  let width = 1200;
  let height = 900;
  let dpr = 1;

  const resize = (cssW: number, cssH: number, nextDpr: number) => {
    width = Math.max(1, cssW);
    height = Math.max(1, cssH);
    dpr = Math.min(nextDpr || 1, 2);
    const pw = Math.max(2, Math.round(width * dpr));
    const ph = Math.max(2, Math.round(height * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
  };

  const render = (
    time: number,
    orbitYaw: number,
    orbitPitch: number,
    reveal: number,
    isDark: boolean,
    reducedMotion: boolean,
  ) => {
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    renderRain(
      ctx,
      bloomCanvas,
      bloomCtx,
      width,
      height,
      time,
      orbitYaw,
      orbitPitch,
      reveal,
      isDark,
      reducedMotion,
    );
    ctx.restore();
  };

  const destroy = () => {
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    bloomCanvas.width = 0;
    bloomCanvas.height = 0;
  };

  return { resize, render, destroy };
}
