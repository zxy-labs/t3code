/* oxlint-disable t3code/no-untranslated-copy -- verbatim English copy from the unmodified Claude Desktop effort slider */
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { observeResize } from "~/lib/observeResize";
import "./ClaudeDesktopEffortSlider.css";

interface ClaudeEffortLevel {
  readonly name: string;
  readonly desc: string;
  readonly warning?: string;
}

const LEVELS: ReadonlyArray<ClaudeEffortLevel> = [
  { name: "Low", desc: "Quick answers with minimal deliberation." },
  { name: "Medium", desc: "Balanced speed and reasoning for everyday tasks." },
  { name: "High", desc: "Deeper reasoning for complex problems." },
  {
    name: "Max",
    desc: "Maximum reasoning. Uses your limits faster.",
    warning: "Claude thinks longer with Max effort and uses your limits faster than High.",
  },
  { name: "Ultracode", desc: "Highest effort, plus dynamic workflows for this session." },
];

const N = LEVELS.length;
const ULTRA = N - 1;
const MAX_LEVEL = N - 2;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const smooth = (t: number) => t * t * (3 - 2 * t);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const GRID_VS = `#version 300 es
in vec2 aPos;
uniform vec2 uRes;
out vec2 vUv;

void main() {
  vUv = (aPos * 0.5 + 0.5) * uRes;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const GRID_FS = `#version 300 es
precision highp float;

uniform vec2  uRes;
uniform float uTime;
uniform float uFade;
uniform float uPos;
uniform float uSeed;

uniform vec3  uHot;
uniform vec3  uCool;
uniform vec4  uCharge0;
uniform vec4  uCharge1;

uniform float uBurstTime[8];
uniform vec2  uBurstCenter[8];
uniform float uBurstGain[8];

in vec2 vUv;
out vec4 outColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float cellSdf(vec2 p, vec2 center, float halfSize, float radius) {
  vec2 q = abs(p - center) - vec2(halfSize - radius);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  const float PITCH = 4.0;
  const float SIZE = 3.0;
  const float RADIUS = 0.9;
  const int BURSTS = 8;

  float pitch = uRes.y / max(round(uRes.y / PITCH), 1.0);
  float cellScale = pitch / PITCH;
  vec2 cell = floor(vUv / pitch);
  vec2 cellCenter = (cell + 0.5) * pitch;

  float halfSize = SIZE * 0.5 * cellScale;
  float radius = RADIUS * cellScale;
  float dist = cellSdf(vUv, cellCenter, halfSize, radius);
  float aa = min(fwidth(vUv.x), 1.5);
  float cellMask = 1.0 - smoothstep(-aa, aa, dist);

  if (cellMask <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  float jitter = (hash21(cell + 41.7 + uSeed) - 0.5) * 0.2;
  float vary = 0.35 + 0.65 * hash21(cell + 13.7 + uSeed);

  float energy = 0.0;
  float charged = 0.0;

  for (int i = 0; i < BURSTS; i++) {
    float age = uTime - uBurstTime[i];
    if (age < 0.0 || age > 5.0) continue;

    float k = clamp(uBurstGain[i], 0.0, 1.0);
    vec2 originCell = floor(uBurstCenter[i] / pitch);
    float manhattan = abs(cell.x - originCell.x) + abs(cell.y - originCell.y);

    float range = mix(10.0, 55.0, k);
    float falloff = exp(-manhattan / (range * 0.85));
    float reach = exp(-max(manhattan - range, 0.0) * 0.12);
    float speed = mix(20.0, 36.0, k);
    float t = age - manhattan / speed - jitter;

    charged = max(charged, smoothstep(0.0, 0.15, t) * reach);
    if (t < 0.0) continue;

    float rank = hash21(cell + 7.3 + uSeed + uBurstTime[i]);
    if (rank > mix(0.30, 0.85, k)) continue;

    float head = 1.25 * exp(-t * 5.0);
    float body = 0.65 * exp(-t * mix(3.3, 0.77, k));
    energy += (head + body) * mix(0.55, 1.0, k) * falloff * reach * vary;
  }

  float lumA = hash21(cell + 8.8 + uSeed);
  float lumB = hash21(cell + 88.8 + uSeed);
  float drift = 0.5 + 0.5 * sin(uTime * 0.35 + lumA * 6.2832);
  float lum = pow(mix(lumA, lumB, drift), 1.9);
  float stream = 0.9 + 0.16 * sin(uTime * 1.3 + cell.x * 0.45 + lumB * 2.0);
  float e = clamp(energy, 0.0, 1.0) * uFade * mix(0.16, 1.0, lum) * stream;

  float g = clamp(vUv.x / max(uPos * uRes.x, 1.0), 0.0, 1.0);
  vec3 chargeColor = mix(uCharge0.rgb, uCharge1.rgb, g);
  float chargeA = 0.85 * pow(g, 1.1) * charged * uFade * cellMask;

  float lv = step(0.04, e) + step(0.20, e) + step(0.40, e)
           + step(0.60, e) + step(0.80, e);
  float alpha = lv <= 0.0 ? 0.0 : mix(0.08, 0.85, (lv - 1.0) / 4.0);

  if (lv >= 5.0) {
    float period = 2.4 + 1.4 * hash21(cell + 3.1 + uSeed);
    float phase = hash21(cell + 5.5 + uSeed) * 6.2832;
    alpha *= 1.0 - 0.14 * (1.0 + sin(uTime * 6.2832 / period + phase));
  }

  vec3 ink = mix(uCool, uHot, pow(lv / 5.0, 1.4));
  float eA = alpha * cellMask;
  vec3 col = ink * eA + chargeColor * chargeA * (1.0 - eA);
  float a = eA + chargeA * (1.0 - eA);

  if (a <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  outColor = vec4(col, a);
}
`;

interface GridUniforms {
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
  uFade: WebGLUniformLocation | null;
  uPos: WebGLUniformLocation | null;
  uSeed: WebGLUniformLocation | null;
  uHot: WebGLUniformLocation | null;
  uCool: WebGLUniformLocation | null;
  uCharge0: WebGLUniformLocation | null;
  uCharge1: WebGLUniformLocation | null;
  uBurstTime: WebGLUniformLocation | null;
  uBurstCenter: WebGLUniformLocation | null;
  uBurstGain: WebGLUniformLocation | null;
}

class ClaudeGridField {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext | null;
  program: WebGLProgram | null = null;
  buffer: WebGLBuffer | null = null;
  aPos = -1;
  u: GridUniforms | null = null;
  cssW = 1;
  cssH = 1;
  pxW = 1;
  pxH = 1;
  pos = 1;
  lit = false;
  fade = 0;
  seed = 0;
  slot = 0;
  pressElapsed = 0;
  nextBurst = 0;
  drawn = false;
  dpr = 1;
  burstTimes = new Float32Array(8);
  burstCenters = new Float32Array(16);
  burstGains = new Float32Array(8);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: "low-power",
    });
    if (!this.gl) return;

    this.burstTimes.fill(-1000);
    this.burstGains.fill(0);

    if (!this.init()) {
      this.gl = null;
      return;
    }
    this.resize(1, 1, 1);
  }

  isReady(): boolean {
    return this.gl !== null && this.program !== null;
  }

  private compile(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) return null;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private init(): boolean {
    const gl = this.gl;
    if (!gl) return false;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 0);

    const vs = this.compile(gl.VERTEX_SHADER, GRID_VS);
    const fs = this.compile(gl.FRAGMENT_SHADER, GRID_FS);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return false;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return false;
    }

    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      return false;
    }

    this.program = program;
    this.buffer = buffer;
    this.aPos = gl.getAttribLocation(program, "aPos");
    this.u = {
      uRes: gl.getUniformLocation(program, "uRes"),
      uTime: gl.getUniformLocation(program, "uTime"),
      uFade: gl.getUniformLocation(program, "uFade"),
      uPos: gl.getUniformLocation(program, "uPos"),
      uSeed: gl.getUniformLocation(program, "uSeed"),
      uHot: gl.getUniformLocation(program, "uHot"),
      uCool: gl.getUniformLocation(program, "uCool"),
      uCharge0: gl.getUniformLocation(program, "uCharge0"),
      uCharge1: gl.getUniformLocation(program, "uCharge1"),
      uBurstTime: gl.getUniformLocation(program, "uBurstTime[0]"),
      uBurstCenter: gl.getUniformLocation(program, "uBurstCenter[0]"),
      uBurstGain: gl.getUniformLocation(program, "uBurstGain[0]"),
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    gl.useProgram(program);
    gl.uniform3f(this.u.uHot, 0.627, 0.588, 0.922);
    gl.uniform3f(this.u.uCool, 1.0, 1.0, 1.0);
    gl.uniform4f(this.u.uCharge0, 0.62, 0.5, 0.92, 1.0);
    gl.uniform4f(this.u.uCharge1, 0.35, 0.25, 0.6, 1.0);
    return true;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number) {
    const gl = this.gl;
    if (!gl) return;
    const w = Math.max(1, cssWidth);
    const h = Math.max(1, cssHeight);
    const nextDpr = clamp(dpr || 1, 1, 2);
    const pxW = Math.max(1, Math.round(w * nextDpr));
    const pxH = Math.max(1, Math.round(h * nextDpr));

    if (this.cssW > 1) {
      const sx = w / this.cssW;
      const sy = h / this.cssH;
      for (let i = 0; i < 8; i += 1) {
        this.burstCenters[i * 2] = (this.burstCenters[i * 2] ?? 0) * sx;
        this.burstCenters[i * 2 + 1] = (this.burstCenters[i * 2 + 1] ?? 0) * sy;
      }
    }

    this.cssW = w;
    this.cssH = h;
    this.dpr = nextDpr;

    if (this.pxW === pxW && this.pxH === pxH) {
      this.drawn = false;
      return;
    }

    this.pxW = pxW;
    this.pxH = pxH;
    this.canvas.width = pxW;
    this.canvas.height = pxH;
    gl.viewport(0, 0, pxW, pxH);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawn = false;
  }

  setPos(pos: number) {
    this.pos = clamp(pos, 0.02, 1);
  }

  setLit(lit: boolean) {
    if (lit === this.lit) return;
    this.lit = lit;
    if (!lit) return;

    const now = performance.now() / 1000;
    this.seed = Math.random() * 512;
    this.burstTimes.fill(-1000);
    this.burstGains.fill(0);
    this.pressElapsed = 0;
    this.fade = 0;
    this.nextBurst = now;
    this.spawnBurst(now);
    this.nextBurst = now + 0.3 + Math.random() * 0.45;
  }

  spawnBurst(now: number) {
    const base = Math.min(
      1,
      (0.15 + 0.7 * this.pos) * (0.45 + 0.55 * Math.min(this.pressElapsed / 1.6, 1)),
    );
    const gain = Math.min(1, base * (0.85 + Math.random() * 0.3));

    const i = this.slot;
    this.slot = (this.slot + 1) % 8;
    this.burstTimes[i] = now;
    this.burstCenters[i * 2] = this.pos * this.cssW;
    this.burstCenters[i * 2 + 1] = (0.35 + Math.random() * 0.3) * this.cssH;
    this.burstGains[i] = gain;
  }

  render(time: number, dt: number) {
    if (!this.gl) return;

    const targetLit = this.lit;
    if (targetLit) this.pressElapsed += dt;

    const rate = targetLit ? dt / 0.45 : dt / 0.85;
    this.fade = clamp(this.fade + (targetLit ? rate : -rate), 0, 1);

    if (targetLit) {
      while (time >= this.nextBurst) {
        this.spawnBurst(this.nextBurst);
        this.nextBurst += 0.3 + Math.random() * 0.45;
      }
    }

    if (this.fade <= 0.002 && !targetLit) {
      if (this.drawn) {
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
        this.drawn = false;
      }
      return;
    }

    this.draw(time);
    this.drawn = true;
  }

  private draw(time: number) {
    const gl = this.gl;
    if (!gl || !this.program || !this.buffer || !this.u || this.pxW < 1) return;

    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.enableVertexAttribArray(this.aPos);
    gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, 0, 0);

    gl.uniform2f(this.u.uRes, this.cssW, this.cssH);
    gl.uniform1f(this.u.uTime, time);
    gl.uniform1f(this.u.uFade, smooth(this.fade));
    gl.uniform1f(this.u.uPos, this.pos);
    gl.uniform1f(this.u.uSeed, this.seed);
    gl.uniform1fv(this.u.uBurstTime, this.burstTimes);
    gl.uniform2fv(this.u.uBurstCenter, this.burstCenters);
    gl.uniform1fv(this.u.uBurstGain, this.burstGains);

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  dispose() {
    const gl = this.gl;
    if (!gl) return;
    if (this.program) gl.deleteProgram(this.program);
    if (this.buffer) gl.deleteBuffer(this.buffer);
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    this.gl = null;
    this.program = null;
    this.buffer = null;
  }
}

interface SliderGeo {
  width: number;
  height: number;
  thumbWidth: number;
  travel: number;
}

export function ClaudeDesktopEffortSlider() {
  const popoverRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  const [canvasEl, setCanvasEl] = useState<HTMLCanvasElement | null>(null);
  const [geo, setGeo] = useState<SliderGeo>({
    width: 242,
    height: 24,
    thumbWidth: 20,
    travel: 222,
  });
  const [level, setLevel] = useState<number>(ULTRA);
  const [pos, setPos] = useState<number>(1);
  const [dragging, setDragging] = useState<boolean>(false);

  const geoRef = useRef<SliderGeo>({ width: 242, height: 24, thumbWidth: 20, travel: 222 });
  const posRef = useRef<number>(1);
  const levelRef = useRef<number>(ULTRA);
  const springingRef = useRef<boolean>(false);
  const targetRef = useRef<number>(1);
  const velocityRef = useRef<number>(0);
  const dragRef = useRef<{ active: boolean; pointerId: number | null; offset: number }>({
    active: false,
    pointerId: null,
    offset: 0,
  });
  const gridRef = useRef<ClaudeGridField | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors React slider geometry and position into imperative refs for the RAF spring and WebGL2 loop
  useEffect(() => {
    geoRef.current = geo;
    posRef.current = pos;
    levelRef.current = level;
  }, [geo, pos, level]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- observes live track dimensions to compute exact stop and thumb travel geometry
  useLayoutEffect(() => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;
    const measure = () => {
      const width = track.clientWidth;
      const height = track.clientHeight;
      if (width < 2 || height < 2) return;
      const thumbWidth = thumb.offsetWidth || 20;
      const travel = Math.max(1, width - thumbWidth);
      setGeo((previous) =>
        previous.width === width && previous.height === height && previous.thumbWidth === thumbWidth
          ? previous
          : { width, height, thumbWidth, travel },
      );
    };
    measure();
    const stopResize = observeResize(track, measure);
    window.addEventListener("resize", measure);
    return () => {
      stopResize();
      window.removeEventListener("resize", measure);
    };
  }, []);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- manages the persistent WebGL2 energy grid and spring physics RAF loop
  useEffect(() => {
    if (!canvasEl) return;
    if (prefersReducedMotion()) {
      popoverRef.current?.classList.add("ccs-no-webgl");
      return;
    }
    const grid = new ClaudeGridField(canvasEl);
    if (!grid.isReady()) {
      popoverRef.current?.classList.add("ccs-no-webgl");
      return;
    }
    popoverRef.current?.classList.remove("ccs-no-webgl");
    gridRef.current = grid;
    const startGeo = geoRef.current;
    if (startGeo.width > 1) {
      grid.resize(startGeo.width, startGeo.height, Math.min(window.devicePixelRatio || 1, 2));
    }
    grid.setLit(levelRef.current === ULTRA);

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;

      if (springingRef.current) {
        const steps = Math.max(1, Math.ceil(dt / 0.006));
        const step = dt / steps;
        let value = posRef.current;
        let velocity = velocityRef.current;
        for (let i = 0; i < steps; i += 1) {
          const acceleration = 520 * (targetRef.current - value) - 38 * velocity;
          velocity += acceleration * step;
          value += velocity * step;
          if (value <= 0) {
            value = 0;
            if (velocity < 0) velocity = 0;
          } else if (value >= 1) {
            value = 1;
            if (velocity > 0) velocity = 0;
          }
          if (Math.abs(targetRef.current - value) < 0.0004 && Math.abs(velocity) < 0.02) {
            value = targetRef.current;
            velocity = 0;
            springingRef.current = false;
            break;
          }
        }
        velocityRef.current = velocity;
        posRef.current = value;
        setPos(value);
      }

      const currentGeo = geoRef.current;
      if (currentGeo.width > 1) {
        const fillEnd = currentGeo.thumbWidth / 2 + posRef.current * currentGeo.travel;
        grid.setPos(fillEnd / currentGeo.width);
      }
      grid.render(now / 1000, dt);
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frame);
      grid.dispose();
      gridRef.current = null;
    };
  }, [canvasEl]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- resizes the WebGL2 framebuffer whenever track dimensions change
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || geo.width < 2) return;
    grid.resize(geo.width, geo.height, Math.min(window.devicePixelRatio || 1, 2));
  }, [geo.width, geo.height]);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- toggles the WebGL2 energy grid burst excitation when entering or leaving Ultracode
  useEffect(() => {
    gridRef.current?.setLit(level === ULTRA);
  }, [level]);

  const animateLabel = () => {
    const element = labelRef.current;
    if (!element || prefersReducedMotion() || typeof element.animate !== "function") return;
    element.animate(
      [
        { opacity: 0.15, transform: "translateY(4px)", filter: "blur(2px)" },
        { opacity: 1, transform: "translateY(0)", filter: "blur(0)" },
      ],
      { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  };

  const settle = (nextLevel: number) => {
    const clamped = clamp(Math.round(nextLevel), 0, ULTRA);
    if (clamped !== levelRef.current) animateLabel();
    setLevel(clamped);
    levelRef.current = clamped;
    const target = clamped / (N - 1);
    targetRef.current = target;
    velocityRef.current = 0;
    if (prefersReducedMotion()) {
      springingRef.current = false;
      setPos(target);
      posRef.current = target;
    } else {
      springingRef.current = true;
    }
  };

  const positionFromClientX = (clientX: number) => {
    const track = trackRef.current;
    if (!track) return posRef.current;
    const rect = track.getBoundingClientRect();
    const currentGeo = geoRef.current;
    const x = clientX - rect.left - dragRef.current.offset;
    return clamp((x - currentGeo.thumbWidth / 2) / currentGeo.travel, 0, 1);
  };

  const setLevelFromPos = (next: number) => {
    const candidate = clamp(Math.round(next * (N - 1)), 0, ULTRA);
    if (candidate === levelRef.current) return;
    animateLabel();
    setLevel(candidate);
    levelRef.current = candidate;
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    springingRef.current = false;
    velocityRef.current = 0;
    dragRef.current = { active: true, pointerId: event.pointerId, offset: 0 };
    setDragging(true);
    const slider = sliderRef.current;
    if (slider) {
      slider.focus({ preventScroll: true });
      slider.classList.add("no-ring");
      slider.setPointerCapture(event.pointerId);
    }
    const track = trackRef.current;
    if (track) {
      const rect = track.getBoundingClientRect();
      const currentGeo = geoRef.current;
      const center = rect.left + currentGeo.thumbWidth / 2 + posRef.current * currentGeo.travel;
      const offset = event.clientX - center;
      dragRef.current.offset = Math.abs(offset) <= (currentGeo.thumbWidth * 0.7) / 2 ? offset : 0;
    }
    const next = positionFromClientX(event.clientX);
    posRef.current = next;
    setPos(next);
    setLevelFromPos(next);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const next = positionFromClientX(event.clientX);
    posRef.current = next;
    setPos(next);
    setLevelFromPos(next);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;
    if (drag.pointerId !== null && event.pointerId !== drag.pointerId) return;
    drag.active = false;
    setDragging(false);
    const slider = sliderRef.current;
    if (slider && drag.pointerId !== null && slider.hasPointerCapture(drag.pointerId)) {
      slider.releasePointerCapture(drag.pointerId);
    }
    drag.pointerId = null;
    drag.offset = 0;
    settle(levelRef.current);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next = levelRef.current;
    let handled = true;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
      case "PageUp":
        next += 1;
        break;
      case "ArrowLeft":
      case "ArrowDown":
      case "PageDown":
        next -= 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = ULTRA;
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        settle(levelRef.current);
        return;
      default:
        handled = false;
    }
    if (!handled) return;
    event.preventDefault();
    sliderRef.current?.classList.remove("no-ring");
    settle(next);
  };

  const ultraMode = level === ULTRA;
  const travel = Math.max(1, geo.width - geo.thumbWidth);
  const thumbX = pos * travel;
  const fillEnd = geo.thumbWidth / 2 + pos * travel;
  const info = LEVELS[level] ?? LEVELS[ULTRA]!;
  const description = info.warning ?? info.desc;

  return (
    <div className="ccs-stage">
      <div className="ccs-stack">
        <section
          ref={popoverRef}
          className={`ccs-popover${ultraMode ? " is-ultra" : ""}`}
          role="dialog"
          aria-label="Effort settings"
          style={
            {
              "--ccs-thumb-x": `${thumbX.toFixed(2)}px`,
              "--ccs-fill-end": `${fillEnd.toFixed(2)}px`,
            } as CSSProperties
          }
        >
          <div className="ccs-popover__head">
            <div className="ccs-popover__status">
              <span className="ccs-popover__title">Effort</span>
              <span ref={labelRef} className="ccs-level">
                {info.name}
              </span>
            </div>
            <button
              type="button"
              className="ccs-help"
              aria-label="About effort"
              data-tip="Faster on the left, smarter on the right. Choose Ultracode to add dynamic workflows."
            >
              ?
            </button>
          </div>

          <div className="ccs-ends" aria-hidden="true">
            <span>Faster</span>
            <span>Smarter</span>
          </div>

          <div
            ref={sliderRef}
            className={`ccs-slider${dragging ? " is-dragging" : ""}`}
            role="slider"
            tabIndex={0}
            aria-label="Effort"
            aria-valuemin={0}
            aria-valuemax={ULTRA}
            aria-valuenow={level}
            aria-valuetext={`${info.name}. ${description}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={handleKeyDown}
            onBlur={() => {
              sliderRef.current?.classList.remove("no-ring");
            }}
          >
            <div ref={trackRef} className="ccs-track">
              <div className="ccs-fill" aria-hidden="true">
                <div className="ccs-fill__inner">
                  <canvas ref={setCanvasEl} className="ccs-grid" aria-hidden="true" />
                </div>
              </div>
              <div className="ccs-stops" aria-hidden="true">
                {LEVELS.map((entry, index) => {
                  const left = geo.thumbWidth / 2 + (index * travel) / (N - 1);
                  return (
                    <span
                      key={entry.name}
                      className="ccs-stop"
                      style={{ left: `${left.toFixed(2)}px` }}
                    >
                      <span className="ccs-stop__dot" />
                    </span>
                  );
                })}
              </div>
              <div ref={thumbRef} className="ccs-thumb" aria-hidden="true" />
            </div>
          </div>

          <p className={`ccs-desc${info.warning ? " is-warning" : ""}`}>{description}</p>

          <div className="ccs-toggleRow">
            <div className="ccs-toggleRow__copy">
              <label className="ccs-toggleRow__label" htmlFor="ccs-ultra-toggle">
                Ultracode
              </label>
              <p className="ccs-toggleRow__desc">
                Standing dynamic-workflow orchestration for this session.
              </p>
            </div>
            <label className="ccs-switch">
              <input
                id="ccs-ultra-toggle"
                type="checkbox"
                role="switch"
                checked={ultraMode}
                onChange={() => settle(ultraMode ? MAX_LEVEL : ULTRA)}
              />
              <span className="ccs-switch__track" aria-hidden="true">
                <span className="ccs-switch__knob" />
              </span>
            </label>
          </div>
        </section>

        <button
          type="button"
          className={`ccs-pill${ultraMode ? " is-ultra" : ""}`}
          aria-expanded="true"
          aria-label={`Effort: ${info.name}`}
          onClick={() => settle((level + 1) % N)}
        >
          <svg className="ccs-pill__gauge" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.4 8h11.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            <circle cx="10.2" cy="8" r="2.1" fill="currentColor" />
          </svg>
          <span className="ccs-pill__text">Effort: {info.name}</span>
          <svg className="ccs-pill__chevron" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path
              d="m2.5 7.5 3.5-3 3.5 3"
              stroke="currentColor"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
