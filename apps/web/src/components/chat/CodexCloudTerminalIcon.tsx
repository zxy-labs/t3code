import { useGT } from "gt-react";
import { useEffect, useId, useRef, useState } from "react";

import { useMediaQuery } from "~/hooks/useMediaQuery";
import { cn } from "~/lib/utils";

function scheduleEarDrops(svg: SVGSVGElement | null) {
  if (!svg) return;
  let left = Math.random() < 0.5;
  const drop = () => {
    if (!svg.ownerDocument.hidden && !svg.closest("[data-typing]")) {
      svg.dataset.catRain = left ? "left" : "right";
      left = !left;
    }
    timer = window.setTimeout(drop, 8500 + Math.random() * 7000);
  };
  let timer = window.setTimeout(drop, 2400 + Math.random() * 1600);
  return () => {
    window.clearTimeout(timer);
    delete svg.dataset.catRain;
  };
}

function CatEar({ side }: { side: "left" | "right" }) {
  const left = side === "left";
  return (
    <g
      data-cat-ear={side}
      transform={left ? undefined : "translate(42 0) scale(-1 1)"}
      color={left ? "var(--cat-sky)" : "var(--cat-violet)"}
    >
      <g data-cat-ear-tip="">
        <path fill="currentColor" d="M9 3h1V2h2v1h2v1h1v1h1v1h1v2H9z" />
        <path fill="var(--cat-fur)" d="M10 4h2v1h2v1h1v1h1v2h-3v1h-3z" />
        <path fill="currentColor" d="M11 6h1v1h2v1h-1v1h-2z" opacity="0.6" />
        <path fill="var(--cat-light)" d={left ? "M9 3h1V2h2v1h-2v4H9z" : "M10 2h2v1h-2z"} />
      </g>
      <g data-cat-drop="" fill="currentColor" opacity="0">
        <path d="M10.5 -9h1v1h-1zM10.5 -5h1v2h-1z" opacity="0.55" />
        <path d="M10.5 -1h1v1h1v1h-1v1h-1V1h-1V0h1z" />
        <path fill="var(--cat-drop-core)" d="M10.5 0h1v1h-1z" />
      </g>
      <path
        data-cat-splash=""
        fill="currentColor"
        opacity="0"
        d="M7 0h1v1H7zM10 -2h1v1h-1zM13 -1h1v1h-1z"
      />
    </g>
  );
}

export function CodexCloudTerminalIcon({ className }: { className?: string }) {
  const gt = useGT();
  const rimId = useId();
  const furId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [pets, setPets] = useState(0);
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- track pointer and editor events within this chat pane
  useEffect(() => {
    const button = buttonRef.current;
    const pane = button?.closest<HTMLElement>("[data-chat-canvas]");
    if (!button || !pane || reducedMotion) return;

    const look = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = button.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      const distance = Math.max(64, Math.hypot(x, y));
      const dx = Math.round((4 * x) / distance) / 2;
      const dy = Math.round((2 * y) / distance) / 2;
      button.style.setProperty("--cat-look", `${dx}px ${dy}px`);
    };
    const reset = () => {
      button.style.removeProperty("--cat-look");
    };
    let idleTimer: number | undefined;
    const lookUp = () => {
      window.clearTimeout(idleTimer);
      button.removeAttribute("data-typing");
    };
    const watchTyping = (event: Event) => {
      if (!(event.target instanceof Element && event.target.closest("[data-composer-rich-text]"))) {
        return;
      }
      button.toggleAttribute("data-typing", true);
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(lookUp, 750);
    };

    pane.addEventListener("input", watchTyping, true);
    pane.addEventListener("compositionupdate", watchTyping, true);
    button.addEventListener("click", lookUp);
    pane.addEventListener("pointermove", look, { passive: true });
    pane.addEventListener("pointerleave", reset);
    return () => {
      pane.removeEventListener("input", watchTyping, true);
      pane.removeEventListener("compositionupdate", watchTyping, true);
      button.removeEventListener("click", lookUp);
      lookUp();
      pane.removeEventListener("pointermove", look);
      pane.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [reducedMotion]);

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label={gt`Pet the cat`}
      data-codex-hero-icon="true"
      className={cn(
        "pointer-events-auto h-15 w-22 shrink-0 cursor-pointer touch-manipulation rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
      onClick={() => setPets((count) => count + 1)}
    >
      <svg
        key={pets}
        ref={reducedMotion ? null : scheduleEarDrops}
        data-petted={pets > 0 || undefined}
        aria-hidden="true"
        className="pointer-events-none size-full overflow-visible"
        viewBox="0 0 44 30"
        shapeRendering="crispEdges"
      >
        <defs>
          <linearGradient id={rimId} x1="0" y1="0" x2="1" y2="0.2">
            <stop stopColor="var(--cat-sky)" />
            <stop offset="0.45" stopColor="var(--cat-blue)" />
            <stop offset="1" stopColor="var(--cat-violet)" />
          </linearGradient>
          <linearGradient id={furId} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="var(--cat-crown)" />
            <stop offset="0.68" stopColor="var(--cat-fur)" />
            <stop offset="1" stopColor="var(--cat-shade)" />
          </linearGradient>
        </defs>
        <g data-cat-body="">
          <g data-cat-tail="">
            <path fill="var(--cat-violet)" d="M32 20h4v-2h2v-6h1v-1h3v1h1v7h-1v2h-2v2h-2v1h-6z" />
            <path fill="var(--cat-shade)" d="M34 21h3v-2h2v-6h3v5h-1v2h-2v2h-2v1h-3z" />
            <path fill="var(--cat-light)" d="M38 14v-2h1v-1h3v2h-2v1z" />
          </g>
          <g data-cat-head="">
            <path
              fill={`url(#${rimId})`}
              d="M9 7H33v4h1v2h1v2h1v6h-1v2h-2v1h-2v1H11v-1H9v-1H7v-2H6v-6h1v-2h1v-2h1z"
            />
            <path
              fill={`url(#${furId})`}
              d="M10 8h22v4h1v2h1v2h1v5h-2v1h-2v2H11v-2H9v-1H7v-5h1v-2h1v-2h1z"
            />
            <path
              fill={`url(#${rimId})`}
              d="M17 8h2v1h-2zM20 8h2v2h-2zM23 8h2v1h-2z"
              opacity="0.6"
            />
            <path fill="var(--cat-light)" d="M17 7h4v1h-4zM34 13h1v2h-1zM6 16h1v3H6z" />
            <CatEar side="left" />
            <CatEar side="right" />
            <g data-cat-face="">
              <g data-cat-eyes="">
                <path
                  fill={`url(#${rimId})`}
                  d="M14 12h2v1h1v4h-1v1h-2v-1h-1v-4h1zM26 12h2v1h1v4h-1v1h-2v-1h-1v-4h1z"
                />
                <path fill="var(--cat-eye)" d="M14 12h2v4h-2zM26 12h2v4h-2z" />
              </g>
              <path
                data-cat-smile=""
                fill="var(--cat-light)"
                d="M12 16h1v-2h1v-1h2v1h1v2h1v1h-2v-2h-2v2h-2zM24 16h1v-2h1v-1h2v1h1v2h1v1h-2v-2h-2v2h-2z"
              />
              <path fill="var(--cat-light)" d="M18 18h1v1h1v-1h2v1h1v-1h1v2h-2v-1h-2v1h-2z" />
              <path
                fill={`url(#${rimId})`}
                d="M10 18h1v1h-1zM12 18h1v1h-1zM29 18h1v1h-1zM31 18h1v1h-1z"
              />
            </g>
          </g>
          <path
            fill={`url(#${rimId})`}
            d="M10 24h1v-1h1v-1h4v1h1v3h-1v1h-5v-1h-1zM25 23h1v-1h4v1h1v1h1v2h-1v1h-5v-1h-1z"
          />
          <path fill="var(--cat-fur)" d="M11 24h1v-1h4v3h-5zM26 23h4v1h1v2h-5z" />
        </g>
        <g data-cat-motes="">
          <path fill="var(--cat-sky)" d="M2 11h1v1h1v1H3v1H2v-1H1v-1h1z" />
          <path fill="var(--cat-violet)" d="M38 1h1v1h1v1h-1v1h-1V3h-1V2h1z" />
          <path
            fill="var(--cat-blue)"
            d="M5 6h1v1H5zM2 8h1v1H2zM38 -2h1v1h-1zM41 6h1v1h-1z"
            opacity="0.55"
          />
        </g>
        <g transform={pets % 2 === 0 ? "translate(39 -3) scale(-1 1)" : "translate(3 -3)"}>
          <g data-cat-heart="">
            <path
              fill="var(--cat-heart)"
              d="M32 0h1v-1h2v1h2v-1h2v1h1v3h-1v1h-1v1h-1v1h-2V5h-1V4h-1V3h-1z"
            />
            <path fill="var(--cat-light)" d="M33 0h1v1h-1z" />
          </g>
        </g>
      </svg>
    </button>
  );
}
