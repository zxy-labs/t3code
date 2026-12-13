import { useEffect, useState } from "react";

import { observeResize } from "~/lib/observeResize";
import { createPixelCodeRainRenderer } from "./pixelCodeRainRenderer";

const FRAME_INTERVAL_MS = 25; // cap at ~40 FPS so 120Hz+ displays never peg the GPU
const SPRING_STIFFNESS = 68;
const SPRING_DAMPING = 15;
const MAX_PARALLAX_YAW = 0.075;
const MAX_PARALLAX_PITCH = 0.045;

interface SpringAxis {
  x: number;
  v: number;
}

function stepSpring(state: SpringAxis, target: number, dt: number): void {
  const x0 = state.x - target;
  const v0 = state.v;
  const w0 = Math.sqrt(SPRING_STIFFNESS);
  const zeta = SPRING_DAMPING / (2 * w0);

  if (zeta < 0.9999) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const decay = Math.exp(-zeta * w0 * dt);
    const cos = Math.cos(wd * dt);
    const sin = Math.sin(wd * dt);
    const c2 = (v0 + zeta * w0 * x0) / wd;
    state.x = target + decay * (x0 * cos + c2 * sin);
    state.v = decay * ((c2 * wd - zeta * w0 * x0) * cos - (x0 * wd + zeta * w0 * c2) * sin);
  } else {
    const decay = Math.exp(-w0 * dt);
    const c2 = v0 + w0 * x0;
    state.x = target + decay * (x0 + c2 * dt);
    state.v = decay * (v0 - w0 * c2 * dt);
  }
}

export function PixelCodeBackdrop() {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- manages backdrop renderer lifecycle, resize, intersection, visibility, reduced-motion, and passive parallax
  useEffect(() => {
    if (!canvas) return;

    const renderer = createPixelCodeRainRenderer(canvas);
    const motionQuery =
      typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-reduced-motion: reduce)")
        : null;

    const yaw: SpringAxis = { x: 0, v: 0 };
    const pitch: SpringAxis = { x: 0, v: 0 };
    let targetYaw = 0;
    let targetPitch = 0;

    let simTime = 0;
    let reduced = motionQuery?.matches ?? false;
    let visible = !document.hidden;
    let inView = true;
    let disposed = false;
    let rafId = 0;
    let resizeFrameId = 0;
    let lastTickNow = 0;
    let lastDrawNow = 0;
    const mountTime = performance.now();

    const drawCurrent = (now: number) => {
      const revealRaw = reduced ? 1 : Math.min(1, (now - mountTime) / 1350);
      const reveal = revealRaw * revealRaw * (3 - 2 * revealRaw);
      const isDark = document.documentElement.classList.contains("dark");
      const swayYaw = reduced ? 0 : Math.sin(simTime * 0.24) * 0.022;
      const swayPitch = reduced ? 0 : Math.cos(simTime * 0.19) * 0.014;
      renderer.render(simTime, yaw.x + swayYaw, pitch.x + swayPitch, reveal, isDark, reduced);
    };

    const stopLoop = () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastTickNow = 0;
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || !visible || !inView || reduced) return;

      if (lastDrawNow === 0 || now - lastDrawNow >= FRAME_INTERVAL_MS) {
        const dt = lastTickNow
          ? Math.min(0.05, Math.max(0.001, (now - lastTickNow) / 1000))
          : 1 / 40;
        lastTickNow = now;
        lastDrawNow = now;
        simTime += dt;
        stepSpring(yaw, targetYaw, dt);
        stepSpring(pitch, targetPitch, dt);
        drawCurrent(now);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const syncLoop = () => {
      stopLoop();
      if (disposed || !visible || !inView) return;
      drawCurrent(performance.now());
      if (!reduced) {
        lastDrawNow = 0;
        lastTickNow = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1);
      drawCurrent(performance.now());
    };

    const scheduleResize = () => {
      if (resizeFrameId !== 0) return;
      resizeFrameId = window.requestAnimationFrame(() => {
        resizeFrameId = 0;
        syncSize();
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      if (reduced || !visible || !inView) return;
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetYaw = nx * MAX_PARALLAX_YAW;
      targetPitch = ny * MAX_PARALLAX_PITCH;
    };

    const onPointerLeave = () => {
      targetYaw = 0;
      targetPitch = 0;
    };

    const onVisibilityChange = () => {
      visible = !document.hidden;
      syncLoop();
    };

    const onReducedChange = (e: MediaQueryListEvent) => {
      reduced = e.matches;
      if (reduced) {
        targetYaw = 0;
        targetPitch = 0;
        yaw.x = 0;
        yaw.v = 0;
        pitch.x = 0;
        pitch.v = 0;
      }
      syncLoop();
    };

    const stopObservingResize = observeResize(canvas, scheduleResize);
    const io =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver(
            (entries) => {
              inView = entries[0] ? entries[0].isIntersecting : true;
              syncLoop();
            },
            { threshold: 0.01 },
          )
        : null;
    io?.observe(canvas);

    document.addEventListener("visibilitychange", onVisibilityChange);
    motionQuery?.addEventListener("change", onReducedChange);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });

    syncSize();
    syncLoop();

    return () => {
      disposed = true;
      stopLoop();
      if (resizeFrameId !== 0) window.cancelAnimationFrame(resizeFrameId);
      stopObservingResize();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      motionQuery?.removeEventListener("change", onReducedChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      renderer.destroy();
    };
  }, [canvas]);

  return (
    <canvas
      ref={setCanvas}
      aria-hidden="true"
      data-codex-pixel-code-backdrop="true"
      className="codex-pixel-code-backdrop pointer-events-none absolute inset-0 z-0 size-full select-none"
    />
  );
}
