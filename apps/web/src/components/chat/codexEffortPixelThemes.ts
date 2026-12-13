export type CodexEffortPixelTheme =
  | "prism-tide"
  | "glacier-aurora"
  | "starlight-weave"
  | "cyber-pulse"
  | "iridescent-loom";

export type EffortSlot = 0 | 1 | 2 | 3 | 4 | 5;

export interface EffortPixelFieldTarget {
  intensity: number;
  fillExtent: number;
  slot: EffortSlot;
  speedBoost: number;
  surge: number;
}

type Rgb = readonly [number, number, number];
type Palette4 = readonly [Rgb, Rgb, Rgb, Rgb];
type ThemePaletteMap = Readonly<Record<EffortSlot, Palette4>>;

const DARK_THEMES: Readonly<Record<CodexEffortPixelTheme, ThemePaletteMap>> = {
  "prism-tide": {
    0: [
      [34, 62, 102],
      [78, 138, 206],
      [134, 194, 246],
      [218, 240, 255],
    ],
    1: [
      [10, 74, 152],
      [28, 154, 242],
      [88, 208, 255],
      [204, 246, 255],
    ],
    2: [
      [18, 56, 174],
      [48, 118, 255],
      [112, 172, 255],
      [212, 232, 255],
    ],
    3: [
      [34, 38, 166],
      [84, 88, 255],
      [142, 150, 255],
      [218, 222, 255],
    ],
    4: [
      [62, 26, 168],
      [126, 72, 255],
      [178, 136, 255],
      [230, 214, 255],
    ],
    5: [
      [32, 174, 255],
      [68, 122, 255],
      [138, 84, 255],
      [232, 248, 255],
    ],
  },
  "glacier-aurora": {
    0: [
      [44, 58, 78],
      [96, 118, 148],
      [154, 176, 204],
      [224, 234, 246],
    ],
    1: [
      [32, 74, 108],
      [74, 144, 192],
      [136, 198, 236],
      [214, 242, 255],
    ],
    2: [
      [16, 86, 124],
      [42, 168, 212],
      [112, 218, 246],
      [208, 248, 255],
    ],
    3: [
      [12, 72, 148],
      [36, 138, 236],
      [104, 194, 255],
      [206, 238, 255],
    ],
    4: [
      [18, 54, 148],
      [52, 112, 244],
      [124, 174, 255],
      [216, 234, 255],
    ],
    5: [
      [72, 188, 246],
      [42, 138, 248],
      [58, 102, 244],
      [238, 250, 255],
    ],
  },
  "starlight-weave": {
    0: [
      [22, 36, 62],
      [58, 96, 144],
      [114, 158, 212],
      [206, 228, 252],
    ],
    1: [
      [12, 46, 108],
      [32, 108, 212],
      [96, 172, 248],
      [200, 234, 255],
    ],
    2: [
      [18, 38, 126],
      [54, 96, 236],
      [124, 158, 255],
      [214, 228, 255],
    ],
    3: [
      [28, 28, 124],
      [82, 78, 242],
      [148, 150, 255],
      [222, 224, 255],
    ],
    4: [
      [46, 20, 126],
      [116, 68, 240],
      [176, 140, 255],
      [234, 222, 255],
    ],
    5: [
      [26, 58, 168],
      [62, 122, 250],
      [134, 88, 252],
      [240, 248, 255],
    ],
  },
  "cyber-pulse": {
    0: [
      [32, 60, 96],
      [80, 144, 208],
      [146, 202, 248],
      [224, 244, 255],
    ],
    1: [
      [6, 92, 146],
      [14, 165, 233],
      [96, 212, 255],
      [212, 248, 255],
    ],
    2: [
      [14, 68, 192],
      [37, 99, 235],
      [116, 174, 255],
      [216, 236, 255],
    ],
    3: [
      [38, 36, 204],
      [79, 70, 229],
      [152, 164, 255],
      [226, 230, 255],
    ],
    4: [
      [72, 26, 154],
      [124, 58, 237],
      [188, 160, 255],
      [238, 228, 255],
    ],
    5: [
      [14, 165, 233],
      [52, 108, 248],
      [124, 58, 237],
      [242, 249, 255],
    ],
  },
  "iridescent-loom": {
    0: [
      [48, 56, 72],
      [98, 114, 138],
      [164, 180, 202],
      [230, 238, 248],
    ],
    1: [
      [40, 68, 102],
      [86, 134, 186],
      [158, 198, 236],
      [226, 242, 255],
    ],
    2: [
      [32, 74, 132],
      [74, 138, 222],
      [152, 196, 250],
      [226, 240, 255],
    ],
    3: [
      [46, 58, 138],
      [102, 118, 232],
      [176, 186, 252],
      [232, 236, 255],
    ],
    4: [
      [66, 48, 140],
      [128, 102, 234],
      [194, 180, 254],
      [240, 234, 255],
    ],
    5: [
      [112, 174, 232],
      [96, 136, 244],
      [138, 118, 248],
      [242, 246, 255],
    ],
  },
};

const LIGHT_THEMES: Readonly<Record<CodexEffortPixelTheme, ThemePaletteMap>> = {
  "prism-tide": {
    0: [
      [44, 86, 138],
      [78, 134, 196],
      [130, 182, 236],
      [206, 232, 252],
    ],
    1: [
      [12, 86, 174],
      [22, 136, 224],
      [76, 184, 246],
      [182, 232, 252],
    ],
    2: [
      [20, 62, 176],
      [42, 102, 240],
      [98, 152, 248],
      [192, 218, 252],
    ],
    3: [
      [38, 42, 168],
      [76, 80, 236],
      [128, 134, 248],
      [200, 206, 252],
    ],
    4: [
      [62, 32, 162],
      [112, 62, 236],
      [160, 118, 248],
      [216, 196, 252],
    ],
    5: [
      [22, 140, 234],
      [58, 102, 240],
      [120, 68, 240],
      [198, 232, 255],
    ],
  },
  "glacier-aurora": {
    0: [
      [56, 72, 96],
      [96, 116, 144],
      [146, 168, 196],
      [212, 224, 238],
    ],
    1: [
      [34, 82, 118],
      [66, 132, 178],
      [122, 182, 222],
      [198, 230, 248],
    ],
    2: [
      [18, 92, 132],
      [36, 148, 192],
      [98, 194, 228],
      [192, 236, 248],
    ],
    3: [
      [16, 76, 154],
      [36, 124, 218],
      [96, 176, 242],
      [192, 226, 252],
    ],
    4: [
      [22, 58, 152],
      [48, 102, 226],
      [114, 162, 246],
      [202, 224, 252],
    ],
    5: [
      [52, 152, 220],
      [38, 118, 228],
      [54, 92, 226],
      [214, 238, 255],
    ],
  },
  "starlight-weave": {
    0: [
      [34, 56, 94],
      [64, 102, 152],
      [114, 154, 206],
      [196, 220, 246],
    ],
    1: [
      [18, 58, 134],
      [34, 104, 204],
      [90, 160, 236],
      [186, 222, 252],
    ],
    2: [
      [24, 48, 148],
      [52, 92, 222],
      [116, 148, 244],
      [200, 218, 252],
    ],
    3: [
      [36, 36, 146],
      [78, 74, 226],
      [138, 140, 244],
      [208, 212, 252],
    ],
    4: [
      [56, 28, 146],
      [108, 62, 226],
      [162, 128, 246],
      [220, 206, 252],
    ],
    5: [
      [32, 68, 178],
      [58, 112, 236],
      [122, 78, 236],
      [212, 234, 255],
    ],
  },
  "cyber-pulse": {
    0: [
      [42, 76, 122],
      [74, 132, 194],
      [132, 186, 238],
      [208, 234, 252],
    ],
    1: [
      [10, 102, 162],
      [14, 146, 214],
      [82, 192, 242],
      [192, 238, 252],
    ],
    2: [
      [18, 74, 196],
      [36, 94, 226],
      [104, 160, 246],
      [198, 224, 252],
    ],
    3: [
      [42, 40, 198],
      [74, 66, 222],
      [138, 148, 246],
      [210, 216, 252],
    ],
    4: [
      [74, 30, 162],
      [116, 54, 228],
      [172, 144, 248],
      [224, 212, 252],
    ],
    5: [
      [14, 146, 214],
      [48, 98, 232],
      [116, 54, 228],
      [212, 236, 255],
    ],
  },
  "iridescent-loom": {
    0: [
      [62, 72, 90],
      [100, 114, 138],
      [152, 168, 192],
      [216, 226, 238],
    ],
    1: [
      [48, 78, 116],
      [82, 126, 178],
      [144, 184, 226],
      [212, 232, 248],
    ],
    2: [
      [38, 82, 144],
      [68, 128, 210],
      [138, 182, 240],
      [210, 228, 252],
    ],
    3: [
      [54, 66, 148],
      [96, 110, 218],
      [162, 172, 244],
      [218, 224, 252],
    ],
    4: [
      [74, 56, 148],
      [118, 94, 220],
      [178, 164, 246],
      [226, 220, 252],
    ],
    5: [
      [92, 148, 212],
      [86, 122, 228],
      [126, 104, 232],
      [224, 236, 252],
    ],
  },
};

const BAYER_2X2: readonly (readonly [number, number])[] = [
  [0.0, 0.5],
  [0.75, 0.25],
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function isDarkMode(): boolean {
  return typeof document === "undefined" || document.documentElement.classList.contains("dark");
}

function hash01(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function quantize(v: number, steps: number): number {
  return Math.round(Math.min(1, Math.max(0, v)) * steps) / steps;
}

function sample4(pal: Palette4, t: number, alpha = 1): string {
  const u = Math.min(1, Math.max(0, t)) * 3;
  const idx = Math.min(2, Math.floor(u));
  const k = u - idx;
  const c0 = pal[idx]!;
  const c1 = pal[idx + 1]!;
  const r = Math.round(lerp(c0[0], c1[0], k));
  const g = Math.round(lerp(c0[1], c1[1], k));
  const b = Math.round(lerp(c0[2], c1[2], k));
  return `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.max(0, alpha)).toFixed(3)})`;
}

export function startCodexEffortPixelTheme(
  canvas: HTMLCanvasElement,
  theme: CodexEffortPixelTheme,
  staticOnly: boolean,
  getTarget: () => EffortPixelFieldTarget,
  observeResize: (el: Element, cb: () => void) => () => void,
): () => void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};

  let cssW = 256;
  let cssH = 24;
  let dpr = 1;
  let frameId = 0;
  let resizeId = 0;
  const startTime = performance.now();
  let lastNow = startTime;

  const init = getTarget();
  let smoothIntensity = init.intensity;
  let smoothFill = init.fillExtent;
  let smoothSpeed = init.speedBoost;
  const initPal = (isDarkMode() ? DARK_THEMES : LIGHT_THEMES)[theme][init.slot];
  const curPal: [number, number, number][] = initPal.map(([r, g, b]) => [r, g, b]);
  const peakHold = new Float32Array(72);

  const draw = (now: number) => {
    const dt = Math.min(Math.max((now - lastNow) / 1000, 0.001), 0.05);
    lastNow = now;
    const target = getTarget();
    const dark = isDarkMode();
    const goal = (dark ? DARK_THEMES : LIGHT_THEMES)[theme][target.slot];
    const blend = staticOnly ? 1 : 1 - Math.exp(-dt * 11.5);

    smoothIntensity += (target.intensity - smoothIntensity) * blend;
    smoothFill += (target.fillExtent - smoothFill) * blend;
    smoothSpeed += (target.speedBoost - smoothSpeed) * blend;
    if (staticOnly) {
      target.surge = 0;
    } else if (target.surge > 0.005) {
      target.surge *= Math.exp(-dt * 5.2);
    } else {
      target.surge = 0;
    }
    for (let i = 0; i < 4; i++) {
      curPal[i]![0] += (goal[i]![0] - curPal[i]![0]) * blend;
      curPal[i]![1] += (goal[i]![1] - curPal[i]![1]) * blend;
      curPal[i]![2] += (goal[i]![2] - curPal[i]![2]) * blend;
    }

    const pal: Palette4 = [
      [curPal[0]![0], curPal[0]![1], curPal[0]![2]],
      [curPal[1]![0], curPal[1]![1], curPal[1]![2]],
      [curPal[2]![0], curPal[2]![1], curPal[2]![2]],
      [curPal[3]![0], curPal[3]![1], curPal[3]![2]],
    ];

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const t = staticOnly ? 2.2 : (now - startTime) / 1000;
    const rate = smoothSpeed;
    const fillPx = Math.max(18, smoothFill * cssW);

    // 1. Prism Tide: Diagonal stepped pixel waves + diamond top-edge bevel glints
    if (theme === "prism-tide") {
      const step = 4;
      const tile = 3;
      const cols = Math.max(12, Math.floor(cssW / step));
      const rows = Math.max(4, Math.floor(cssH / step));
      const offX = Math.floor((cssW - (cols * step - 1)) / 2);
      const offY = Math.floor((cssH - (rows * step - 1)) / 2);
      const activeColF = Math.max(3, (fillPx - offX) / step);
      const clock = Math.floor(t * (9.5 + smoothIntensity * 3.5) * rate);

      for (let col = 0; col < cols; col++) {
        const x = offX + col * step;
        if (x > fillPx + 2) continue;
        const localX = Math.min(1, col / Math.max(1, activeColF));
        const distHead = Math.max(0, activeColF - col);
        const headGlow = distHead < 1.6 ? 0.85 : distHead < 3.6 ? 0.34 : 0;

        for (let row = 0; row < rows; row++) {
          const y = offY + row * step;
          const phaseA = (((col - row * 1.35 - clock * 0.65) % 15) + 15) % 15;
          const crestA = phaseA < 1.15 ? 1 : phaseA < 2.5 ? 0.52 : phaseA < 4.0 ? 0.2 : 0;
          const phaseB = (((col + row * 1.05 - clock * 0.32 + 7) % 19) + 19) % 19;
          const crestB = phaseB < 1.25 ? 0.38 : 0;
          const dither = BAYER_2X2[row % 2]![col % 2]! * 0.14;

          const tone = quantize(
            0.12 +
              localX * 0.52 +
              crestA * 0.38 +
              crestB * 0.2 +
              headGlow * 0.28 +
              target.surge * 0.28 +
              dither,
            6,
          );
          const alpha = Math.min(1, 0.78 + crestA * 0.22 + headGlow * 0.2);
          ctx.fillStyle = sample4(pal, tone, alpha);
          ctx.fillRect(x, y, tile, tile);

          if (crestA > 0.7 || headGlow > 0.7) {
            ctx.fillStyle = "rgba(246, 252, 255, 0.76)";
            ctx.fillRect(x, y, tile, 1);
          }
        }
      }
      return;
    }

    // 2. Glacier Aurora: Serene vertical shimmering northern-lights pixel curtains
    if (theme === "glacier-aurora") {
      const step = 4;
      const tile = 3;
      const cols = Math.max(12, Math.floor(cssW / step));
      const rows = Math.max(4, Math.floor(cssH / step));
      const offX = Math.floor((cssW - (cols * step - 1)) / 2);
      const offY = Math.floor((cssH - (rows * step - 1)) / 2);
      const activeColF = Math.max(3, (fillPx - offX) / step);
      const drift = t * (1.2 + smoothIntensity * 0.9) * rate;

      for (let col = 0; col < cols; col++) {
        const x = offX + col * step;
        if (x > fillPx + 2) continue;
        const localX = Math.min(1, col / Math.max(1, activeColF));
        const distHead = Math.max(0, activeColF - col);
        const headGlow = Math.exp(-distHead * distHead * 0.12);
        const curtainA = 0.5 + 0.5 * Math.sin(col * 0.26 - drift * 1.4);
        const curtainB = 0.5 + 0.5 * Math.cos(col * 0.14 + drift * 0.85 + 1.1);
        const curtain = curtainA * 0.65 + curtainB * 0.35;

        for (let row = 0; row < rows; row++) {
          const y = offY + row * step;
          const vNorm = 1 - row / Math.max(1, rows - 1);
          const topMist = 0.32 + vNorm * 0.68;
          const shimmer = 0.5 + 0.5 * Math.sin(col * 0.42 + row * 0.55 - drift * 2.1);
          const dither = BAYER_2X2[row % 2]![col % 2]! * 0.12;
          const tone = quantize(
            0.08 +
              localX * 0.42 +
              curtain * 0.34 * topMist +
              shimmer * 0.14 +
              headGlow * 0.32 +
              target.surge * 0.24 +
              dither,
            6,
          );
          const alpha = Math.min(
            1,
            (0.52 + curtain * 0.42 + headGlow * 0.32) * (0.65 + topMist * 0.35),
          );
          ctx.fillStyle = sample4(pal, tone, alpha);
          ctx.fillRect(x, y, tile, tile);
        }
      }
      return;
    }

    // 3. Starlight Weave: Deep mineral pixel grid + calm scanner beam + 3-frame twinkling pixel stars
    if (theme === "starlight-weave") {
      const step = 4;
      const tile = 3;
      const cols = Math.max(12, Math.floor(cssW / step));
      const rows = Math.max(4, Math.floor(cssH / step));
      const offX = Math.floor((cssW - (cols * step - 1)) / 2);
      const offY = Math.floor((cssH - (rows * step - 1)) / 2);
      const activeColF = Math.max(3, (fillPx - offX) / step);
      const scanPeriod = Math.max(1.7, 3.1 / rate);
      const scanCol = ((t % scanPeriod) / scanPeriod) * (activeColF + 10) - 3;

      for (let col = 0; col < cols; col++) {
        const x = offX + col * step;
        if (x > fillPx + 2) continue;
        const localX = Math.min(1, col / Math.max(1, activeColF));
        const scanDist = Math.abs(col - scanCol);
        const scanGleam = scanDist < 1.1 ? 0.42 : scanDist < 2.4 ? 0.18 : 0;

        for (let row = 0; row < rows; row++) {
          const y = offY + row * step;
          const rowShade = 1 - Math.abs(row / Math.max(1, rows - 1) - 0.5) * 0.38;
          const dither = BAYER_2X2[row % 2]![col % 2]! * 0.1;
          const tone = quantize(0.06 + localX * 0.54 + scanGleam + target.surge * 0.24 + dither, 6);
          const alpha = Math.min(1, (0.62 + localX * 0.22 + scanGleam * 0.45) * rowShade);
          ctx.fillStyle = sample4(pal, tone, alpha);
          ctx.fillRect(x, y, tile, tile);
        }
      }

      const starCount = Math.max(2, Math.min(6, Math.round(2 + smoothIntensity * 4)));
      const spanW = Math.max(20, fillPx - 14);
      for (let s = 0; s < starCount; s++) {
        const seed = s * 53 + 11;
        const speedPx = (12 + hash01(seed) * 12) * rate;
        const sxRaw = (hash01(seed + 3) * spanW + t * speedPx) % spanW;
        const sx = Math.round((offX + 4 + sxRaw) / 2) * 2;
        const sy = Math.round((4 + hash01(seed + 5) * Math.max(4, cssH - 10)) / 2) * 2;
        if (sx > fillPx - 6) continue;

        const frame = Math.floor(t * (3.4 * rate) + s * 1.9) % 4;
        const starAlpha = frame === 2 ? 0.98 : frame === 1 || frame === 3 ? 0.72 : 0.4;
        ctx.fillStyle = `rgba(246, 251, 255, ${starAlpha.toFixed(2)})`;
        ctx.fillRect(sx, sy, 2, 2);
        if (frame >= 1) {
          ctx.fillStyle = sample4(pal, 0.92, starAlpha * 0.85);
          ctx.fillRect(sx - 2, sy, 2, 2);
          ctx.fillRect(sx + 2, sy, 2, 2);
          ctx.fillRect(sx, sy - 2, 2, 2);
          ctx.fillRect(sx, sy + 2, 2, 2);
        }
      }
      return;
    }

    // 4. Cyber Pulse: 5-row vertical quantized LED spectrum bars + floating gravity peak-hold bricks
    if (theme === "cyber-pulse") {
      const stepX = 5;
      const barW = 4;
      const stepY = 4;
      const brickH = 3;
      const rows = 5;
      const cols = Math.min(68, Math.max(16, Math.floor((cssW - 6) / stepX)));
      const offX = Math.floor((cssW - (cols * stepX - 1)) / 2);
      const bottomY = cssH - 2;
      const activeColF = Math.max(2, (fillPx - offX) / stepX);
      const tickTime = Math.floor(t * 8.5 * rate) / 8.5;

      for (let col = 0; col < cols; col++) {
        const x = offX + col * stepX;
        if (x > fillPx + 2) {
          peakHold[col] = Math.max(0, (peakHold[col] ?? 0) - dt * 5);
          continue;
        }
        const localX = Math.min(1, col / Math.max(1, activeColF));
        const distHead = Math.abs(col - activeColF);
        const headBoost = Math.exp(-distHead * distHead * 0.14);
        const w1 = 0.5 + 0.5 * Math.sin(col * 0.52 - tickTime * 4.2);
        const w2 = 0.5 + 0.5 * Math.cos(col * 0.28 - tickTime * 2.5 + 1.3);
        const energy =
          0.26 +
          (w1 * 0.52 + w2 * 0.28) * (0.56 + localX * 0.44) +
          headBoost * 0.5 +
          target.surge * 0.32;
        const litRows = Math.max(1, Math.min(rows, Math.round(energy * rows)));

        if (staticOnly) {
          peakHold[col] = Math.min(rows - 1, litRows);
        } else {
          const curP = peakHold[col] ?? 0;
          peakHold[col] =
            litRows - 1 >= curP ? litRows - 1 : Math.max(litRows - 1, curP - dt * 2.3 * rate);
        }
        const peakRow = Math.min(rows - 1, Math.round(peakHold[col] ?? litRows - 1));

        for (let r = 0; r < rows; r++) {
          const y = bottomY - (r + 1) * stepY + 1;
          if (r < litRows) {
            const rowTone = quantize(0.14 + localX * 0.46 + (r / (rows - 1)) * 0.36, 5);
            ctx.fillStyle = sample4(pal, rowTone, 0.94);
            ctx.fillRect(x, y, barW, brickH);
          } else if (r === peakRow && peakRow >= litRows) {
            ctx.fillStyle = sample4(pal, 0.96, 0.92);
            ctx.fillRect(x, y, barW, 2);
          } else {
            ctx.fillStyle = dark ? "rgba(210, 226, 255, 0.05)" : "rgba(24, 38, 68, 0.06)";
            ctx.fillRect(x, y, barW, brickH);
          }
        }
      }
      return;
    }

    // 5. Iridescent Loom: Counter-gliding interwoven pixel weave + opalescent shimmer
    const step = 4;
    const tile = 3;
    const cols = Math.max(12, Math.floor(cssW / step));
    const rows = Math.max(4, Math.floor(cssH / step));
    const offX = Math.floor((cssW - (cols * step - 1)) / 2);
    const offY = Math.floor((cssH - (rows * step - 1)) / 2);
    const activeColF = Math.max(3, (fillPx - offX) / step);
    const clockFast = Math.floor(t * (7.5 + smoothIntensity * 3.0) * rate);
    const clockSlow = Math.floor(t * (3.8 + smoothIntensity * 1.8) * rate);

    for (let col = 0; col < cols; col++) {
      const x = offX + col * step;
      if (x > fillPx + 2) continue;
      const localX = Math.min(1, col / Math.max(1, activeColF));
      const distHead = Math.max(0, activeColF - col);
      const headGlow = Math.exp(-distHead * distHead * 0.14);

      for (let row = 0; row < rows; row++) {
        const y = offY + row * step;
        const evenRow = row % 2 === 0;
        const threadPhase = evenRow
          ? (((col - clockFast) % 10) + 10) % 10
          : (((col + clockSlow + 4) % 12) + 12) % 12;
        const weavePeak =
          threadPhase === 0 ? 0.95 : threadPhase === 1 || threadPhase === 2 ? 0.42 : 0;
        const checker = (col + row) % 2 === 0 ? 0.12 : 0;
        const tone = quantize(
          0.14 + localX * 0.48 + weavePeak * 0.34 + checker + headGlow * 0.28 + target.surge * 0.22,
          6,
        );
        const alpha = Math.min(1, 0.58 + weavePeak * 0.38 + headGlow * 0.28 + (evenRow ? 0.08 : 0));
        ctx.fillStyle = sample4(pal, tone, alpha);
        ctx.fillRect(x, y, tile, tile);

        if (weavePeak > 0.85) {
          ctx.fillStyle = "rgba(246, 250, 255, 0.68)";
          ctx.fillRect(x, y, tile, 1);
        }
      }
    }
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(Math.round(rect.width), 1);
    cssH = Math.max(Math.round(rect.height), 1);
    const nextW = Math.round(cssW * dpr);
    const nextH = Math.round(cssH * dpr);
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
    }
    draw(performance.now());
  };

  const step = (now: number) => {
    frameId = 0;
    draw(now);
    frameId = window.requestAnimationFrame(step);
  };

  const stopResize = observeResize(canvas, () => {
    if (resizeId !== 0) return;
    resizeId = window.requestAnimationFrame(() => {
      resizeId = 0;
      resize();
    });
  });

  const themeObserver =
    typeof MutationObserver !== "undefined"
      ? new MutationObserver(() => {
          if (staticOnly) draw(performance.now());
        })
      : null;
  themeObserver?.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });

  resize();
  if (!staticOnly) {
    frameId = window.requestAnimationFrame(step);
  }

  return () => {
    if (frameId !== 0) window.cancelAnimationFrame(frameId);
    if (resizeId !== 0) window.cancelAnimationFrame(resizeId);
    themeObserver?.disconnect();
    stopResize();
  };
}
