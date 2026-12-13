import { useGT } from "gt-react";
import { InfinityIcon, RotateCcwIcon, ZapIcon } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { observeVisibleAnimation } from "~/lib/visibleAnimation";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";
import { ClaudeEffortMotion, ClaudeLoopGlow } from "./ClaudeEffortMotion";
import { EffortSliderFrame, type CodexEffortSliderProps } from "./CodexEffortSlider";

const HOLD_MS = 1120;
const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

function falloff(value: number, from: number, to: number) {
  const t = clamp((value - from) / (to - from), 1);
  return 1 - t * t * (3 - 2 * t);
}

function snapToStop(position: number, range: number, travel: number, pixelsPerMs: number) {
  const nearest = Math.round(position * range) / range;
  const radius = Math.min(10, (travel / range) * 0.25);
  const distance = Math.abs(nearest - position) * travel;
  const pull = falloff(distance, radius * 0.28, radius) * falloff(pixelsPerMs, 0.14, 0.55);
  return position + (nearest - position) * pull;
}

interface Drag {
  pointerId: number;
  offset: number;
  position: number;
  overLoop: boolean;
  clientX: number;
  timeStamp: number;
  pixelsPerMs: number | null;
}

type ClaudeEffortPanelProps = Omit<CodexEffortSliderProps, "sliderTheme" | "trackOnly"> & {
  readonly preview?: boolean;
  readonly speedBadge?: string | undefined;
};

export function ClaudeEffortPanel(props: ClaudeEffortPanelProps) {
  const gt = useGT();
  const { selectedId, disabled, onSelect, preview } = props;
  const loopChoice = props.choices.find((choice) => choice.id === "persistent");
  const choices = props.choices.filter((choice) => choice !== loopChoice);
  const [previousId, setPreviousId] = useState<string | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const slider = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const maxIndex = choices.length - 1;
  const range = Math.max(1, maxIndex);
  const committedLoop = loopChoice?.id === selectedId;
  const persistent = committedLoop && (!drag || drag.overLoop);
  const holding = !committedLoop && drag?.overLoop === true;
  const showLoop = holding || persistent;
  const committed =
    choices.find((choice) => choice.id === (committedLoop ? previousId : selectedId)) ??
    choices.find((choice) => choice.isDefault) ??
    choices[0]!;
  const position = drag?.position ?? choices.indexOf(committed) / range;
  const index = clamp(Math.round(position * range), maxIndex);
  const active = showLoop ? loopChoice! : choices[index]!;
  const maximum = index === maxIndex && maxIndex > 0;
  const speed = props.activeSpeedTier ?? "standard";
  const animateLabel = () => {
    if (!label.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (const animation of label.current.getAnimations()) {
      if (animation.id === "effort-label") animation.cancel();
    }
    label.current.animate(
      [
        { opacity: 0.55, transform: "translateY(3px)" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      { id: "effort-label", duration: 150, easing: "ease-out" },
    );
  };

  const select = (id: string) => {
    if (disabled || id === selectedId) return;
    if (id === loopChoice?.id) setPreviousId(choices[index]!.id);
    onSelect(id);
  };

  const confirmHold = useEffectEvent(() => {
    if (!holding || !loopChoice || disabled) return;
    select(loopChoice.id);
    setDrag(null);
  });

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- pointer movement within the hold zone must not restart the confirmation clock
  useLayoutEffect(() => {
    if (!holding || disabled) return;
    const timer = window.setTimeout(confirmHold, HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [holding, disabled]);

  const dragging = drag !== null;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- a pointer can leave the window before capture is released
  useLayoutEffect(() => {
    if (!dragging) return;
    const cancel = () => setDrag(null);
    window.addEventListener("blur", cancel);
    return () => window.removeEventListener("blur", cancel);
  }, [dragging]);

  const trackPointer = (event: PointerEvent<HTMLElement>) => {
    const track = slider.current;
    if (disabled || !event.isPrimary || !track || !thumb.current) return;
    const down = event.type === "pointerdown";
    const fromLoop = event.currentTarget !== track;
    const { pointerId, clientX, timeStamp } = event;
    if (fromLoop) {
      // Keep a tap on the button. Once the pointer enters the rail, the rail owns the release.
      if (down) {
        if (event.button === 0) event.currentTarget.setPointerCapture(pointerId);
        return;
      }
      if (!event.currentTarget.hasPointerCapture(pointerId)) return;
    } else if (down ? drag || event.button !== 0 : drag?.pointerId !== pointerId) {
      return;
    }
    const rect = track.getBoundingClientRect();
    if (fromLoop && clientX > rect.right) return;
    event.preventDefault();
    const half = thumb.current.offsetWidth / 2;
    const travel = Math.max(1, rect.width - 2 * half);
    const x = clientX - rect.left - half;
    const distance = x - position * travel;
    let offset = drag?.offset ?? 0;
    if (down || fromLoop) {
      setHoveredIndex(null);
      track.setPointerCapture(pointerId);
      track.focus({ preventScroll: true });
      offset = !persistent && Math.abs(distance) <= half * 0.7 ? distance : 0;
    }
    const raw = (x - offset) / travel;
    const beyond = (raw - 1) * travel;
    // A small dead band keeps tremor at the edge from restarting the hold.
    const pulled = !!loopChoice && !down && beyond >= (drag?.overLoop ? 8 : 15);
    let next = clamp(raw, 1);
    let pixelsPerMs: number | null = null;
    if (down) {
      next = Math.round(next * range) / range;
    } else if (drag) {
      // Sample the pointer, not the attracted thumb. A short time average filters input jitter.
      const elapsed = Math.max(1, timeStamp - drag.timeStamp);
      const measured = Math.abs(clientX - drag.clientX) / elapsed;
      const previous = drag.pixelsPerMs ?? measured;
      pixelsPerMs = measured + (previous - measured) * Math.exp(-elapsed / 24);
      if (raw > 0 && raw < 1) {
        next = snapToStop(raw, range, travel, pixelsPerMs);
      } else if (loopChoice && beyond > 0 && !pulled) {
        next = 1 + (raw - 1) * 0.48;
      }
    }
    if (index !== Math.round(next * range) || showLoop !== pulled) animateLabel();
    setDrag({
      pointerId,
      offset,
      position: next,
      overLoop: pulled,
      clientX,
      timeStamp,
      pixelsPerMs,
    });
  };

  const focusLevel = (next: number) => {
    const target = clamp(next, maxIndex);
    if (target !== index) animateLabel();
    select(choices[target]!.id);
    const ticks = slider.current?.querySelectorAll<HTMLButtonElement>("[data-effort-level]");
    ticks?.[target]?.focus({ preventScroll: true });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    if (drag) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setDrag(null);
      }
      return;
    }
    const tick = (event.target as HTMLElement).closest<HTMLElement>("[data-index]");
    const current = tick ? Number(tick.dataset.index) : index;
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
        if (current === 0 && !preview) return;
        next = current - 1;
        break;
      case "ArrowRight":
        next = current + 1;
        break;
      case "PageUp":
      case "ArrowUp":
        next = current + 1;
        break;
      case "PageDown":
      case "ArrowDown":
        next = current - 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = maxIndex;
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    focusLevel(next);
  };

  const rail = (
    <div
      className="cpo-rail"
      data-holding={holding || undefined}
      data-disabled={disabled || undefined}
      data-maximum={maximum || undefined}
      style={
        {
          "--ccs-thumb-x": `calc((100% - var(--ccs-thumb-w)) * ${position})`,
          "--hold-time": `${HOLD_MS}ms`,
        } as CSSProperties
      }
      ref={showLoop ? observeVisibleAnimation : undefined}
    >
      {preview &&
        (holding ? (
          <div className="ccs-ends" role="status">{gt`Keep holding to enable`}</div>
        ) : (
          <div className="ccs-ends" aria-hidden="true">
            <span>{gt`Faster`}</span>
            <span>{gt`Deeper`}</span>
          </div>
        ))}
      <div
        ref={slider}
        className={`ccs-slider no-ring${dragging ? " is-dragging" : ""}`}
        role="radiogroup"
        tabIndex={-1}
        aria-label={props.label}
        aria-disabled={disabled}
        onPointerDown={trackPointer}
        onPointerMove={trackPointer}
        onPointerCancel={(event) => {
          if (drag?.pointerId === event.pointerId) setDrag(null);
        }}
        onPointerUp={(event) => {
          if (drag?.pointerId !== event.pointerId) return;
          if (!persistent) select(choices[index]!.id);
          setDrag(null);
        }}
        onLostPointerCapture={(event) => {
          if (drag?.pointerId === event.pointerId) setDrag(null);
        }}
        onKeyDown={onKeyDown}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setDrag(null);
        }}
      >
        <div className="ccs-track">
          {!showLoop && <ClaudeEffortMotion intensity={index / range} speed={speed} />}
          <div className="ccs-stops">
            {choices.map((choice, i) => (
              <button
                key={choice.id}
                type="button"
                className="ccs-stop"
                role="radio"
                data-index={i}
                data-effort-row
                data-effort-level={choice.label}
                aria-label={choice.label}
                aria-checked={!persistent && index === i}
                disabled={disabled || persistent}
                tabIndex={choice === committed ? 0 : -1}
                style={{
                  left: `calc(var(--ccs-thumb-w) / 2 + (100% - var(--ccs-thumb-w)) * ${i / range})`,
                }}
                onMouseEnter={() => {
                  if (!preview && !disabled && !dragging) setHoveredIndex(i);
                }}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => focusLevel(i)}
              >
                <span className="ccs-stop__dot" />
              </button>
            ))}
          </div>
          <div ref={thumb} className="ccs-thumb" aria-hidden="true">
            {maximum && <span className="claude-effort-sparks contents" />}
          </div>
        </div>
      </div>

      {showLoop && (
        <div className="cpo-loop">
          <ClaudeEffortMotion intensity={1} speed={speed} persistent />
        </div>
      )}
      {loopChoice && (
        <SharedTooltipTrigger
          label={
            persistent
              ? gt`Return to the previous effort`
              : gt`Click or drag right and hold to enable Persistent`
          }
          render={
            <button
              type="button"
              className="cpo-infinity"
              data-effort-row
              data-effort-level={loopChoice.label}
              aria-label={loopChoice.label}
              aria-pressed={persistent}
              disabled={disabled || dragging}
              onPointerDown={persistent ? trackPointer : undefined}
              onPointerMove={persistent ? trackPointer : undefined}
              onClick={(event) => {
                // Capture can deliver a click even when the press ended outside the button.
                if (persistent && event.detail > 0) {
                  const hit = document.elementFromPoint(event.clientX, event.clientY);
                  if (!event.currentTarget.contains(hit)) return;
                }
                animateLabel();
                select(persistent ? committed.id : loopChoice.id);
              }}
            />
          }
        >
          <InfinityIcon aria-hidden="true" className="size-4" />
          {holding && (
            <span className="cpo-hold-progress" aria-hidden="true">
              <InfinityIcon className="size-4" />
            </span>
          )}
          {showLoop && <ClaudeLoopGlow />}
        </SharedTooltipTrigger>
      )}
    </div>
  );

  if (!preview) {
    return (
      <EffortSliderFrame
        {...props}
        selectedId={active.id}
        activeIndex={index}
        hoveredIndex={dragging || persistent ? null : hoveredIndex}
        holding={holding}
        showNotice={persistent && previousId !== null}
      >
        {rail}
      </EffortSliderFrame>
    );
  }

  const standard = {
    tier: "standard" as const,
    label: props.standardSpeedLabel ?? gt({ context: "response speed" })`Standard`,
    description: props.standardSpeedDescription ?? gt`Standard response speed`,
  };
  const speeds = [standard, ...(props.speedOptions ?? [])];
  const currentSpeed = speeds.find((option) => option.tier === speed) ?? standard;
  const speedLabel = gt`Model speed`;
  const hint = active.description;

  return (
    <section
      className={`ccs-popover cpo-popover${showLoop || maximum ? " is-ultra" : ""}`}
      data-slot={persistent ? "persistent" : index}
      data-speed={speed}
      data-disabled={disabled || undefined}
      aria-label={props.modelLabel || props.label}
    >
      <div className="ccs-popover__head">
        <div className="ccs-popover__status">
          <span className="ccs-popover__title">{props.label}</span>
          <span ref={label} className="ccs-level" aria-live="polite">
            {active.label}
          </span>
          {speed !== "standard" && (
            <span className="cpo-speed-badge">
              <ZapIcon size={9} fill="currentColor" aria-hidden="true" />
              {props.speedBadge ?? currentSpeed.label}
            </span>
          )}
        </div>
      </div>

      {rail}

      {hint && (
        <p className="ccs-desc">
          {holding && <>{gt`Release to cancel`} · </>}
          {hint}
        </p>
      )}
      {speeds.length > 1 && props.onPickSpeedTier && (
        <div className="ccs-toggleRow">
          <div className="ccs-toggleRow__copy">
            <span className="cpo-speed-heading">
              <ZapIcon size={11} fill="currentColor" aria-hidden="true" />
              <span>{speedLabel}</span>
            </span>
            {currentSpeed.description && (
              <p className="ccs-toggleRow__desc">{currentSpeed.description}</p>
            )}
          </div>
          <div className="cpo-seg-group" role="group" aria-label={speedLabel}>
            {speeds.map((option) => (
              <button
                key={option.tier}
                type="button"
                className="cpo-seg"
                disabled={disabled}
                data-effort-row
                aria-pressed={speed === option.tier}
                data-active={speed === option.tier ? option.tier : undefined}
                onClick={() => props.onPickSpeedTier?.(option.tier)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {props.onResetToDefault && (
        <SharedTooltipTrigger
          label={gt`Reset to default`}
          render={
            <button
              type="button"
              className="cpo-reset"
              aria-label={gt`Reset to default`}
              disabled={disabled || !props.canResetToDefault}
              onClick={props.onResetToDefault}
            />
          }
        >
          <RotateCcwIcon aria-hidden="true" className="size-2.5" />
        </SharedTooltipTrigger>
      )}
    </section>
  );
}
