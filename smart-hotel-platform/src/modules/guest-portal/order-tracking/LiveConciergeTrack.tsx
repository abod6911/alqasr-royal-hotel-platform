import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { HospitalityIcon } from "./HospitalityIcons";
import {
  EASE_ARCHITECTURAL,
  type HospitalityIconKind,
  type TrackTone,
} from "./orderTrackingMeta";

interface LiveConciergeTrackProps {
  departmentLabel: string;
  roomNumber: string;
  progressPercent: number;
  iconKind: HospitalityIconKind;
  tone: TrackTone;
  isComplete: boolean;
  dir: "rtl" | "ltr";
  prefersReducedMotion: boolean;
}

const TICK_COUNT = 17;
const CARRIAGE_SIZE = 24;
const TRACK_TICKS = Array.from({ length: TICK_COUNT }, (_, i) => i);

/**
 * Watch-dial-inspired architectural in-hotel journey track.
 * Mirrors seamlessly across RTL (origin right -> destination left) and LTR (left -> right).
 */
export function LiveConciergeTrack({
  departmentLabel,
  roomNumber,
  progressPercent,
  iconKind,
  tone,
  isComplete,
  dir,
  prefersReducedMotion,
}: LiveConciergeTrackProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [railWidth, setRailWidth] = useState(0);

  useLayoutEffect(() => {
    const el = railRef.current;
    if (!el) return;

    const measure = () => {
      setRailWidth(el.getBoundingClientRect().width);
    };
    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure, { passive: true });
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isRtl = dir === "rtl";
  const clamped = Math.min(100, Math.max(0, progressPercent));
  const isNearArrival = isComplete || clamped >= 80;
  const isAmber = tone === "amber";

  const travelRange = Math.max(0, railWidth - CARRIAGE_SIZE);
  const carriageOffset = (clamped / 100) * travelRange;
  const carriageX = isRtl ? -carriageOffset : carriageOffset;

  const fillColor = isAmber ? "bg-amber-500" : "bg-emerald-500";
  const originDotColor = isAmber ? "bg-amber-500" : "bg-emerald-500";
  const carriageBorderColor = isAmber
    ? "border-amber-500/45 text-amber-700 dark:text-amber-300"
    : "border-emerald-500/45 text-emerald-700 dark:text-emerald-300";

  return (
    <div
      data-testid="live-concierge-track"
      data-track-dir={dir}
      data-track-progress={clamped}
      className="space-y-1.5 pt-0.5"
    >
      {/* Anchored Endpoints: Origin (Dept) -> Destination (#Room) */}
      <div className="flex items-center justify-between gap-2 text-[10.5px]">
        <div
          data-track-origin="true"
          className="flex min-w-0 items-center gap-1.5 font-medium text-[var(--text-secondary)]"
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${originDotColor}`}
          />
          <span className="truncate">{departmentLabel}</span>
        </div>

        <span
          data-track-destination="true"
          data-imminent-arrival={isNearArrival ? "true" : "false"}
          dir="ltr"
          className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums transition-colors duration-500 ${
            isNearArrival
              ? isAmber
                ? "border-amber-500/45 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                : "border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200"
              : "border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
          }`}
        >
          #{roomNumber}
        </span>
      </div>

      {/* Precision Micro-Tick Hairline Track + Traveling Hospitality Carriage */}
      <div
        ref={railRef}
        className="relative flex h-7 w-full items-center"
        aria-hidden="true"
      >
        {/* Architectural Hairline Rail (2px) */}
        <div className="relative h-[2px] w-full overflow-hidden rounded-full bg-[var(--text-primary)]/10">
          <motion.div
            data-track-fill="true"
            className={`h-full w-full rounded-full ${fillColor}`}
            style={{
              transformOrigin: isRtl ? "right center" : "left center",
              willChange: "transform",
            }}
            initial={false}
            animate={{ scaleX: clamped / 100 }}
            transition={
              prefersReducedMotion
                ? { duration: 0 }
                : { duration: 0.72, ease: EASE_ARCHITECTURAL }
            }
          />
        </div>

        {/* Watch-Dial Micro-Ticks */}
        <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-between px-[1px]">
          {TRACK_TICKS.map((tick) => {
            const isMajor = tick === 0 || tick === 8 || tick === TICK_COUNT - 1;
            return (
              <span
                key={tick}
                className={`block w-[1px] rounded-full bg-[var(--text-primary)] ${
                  isMajor ? "h-[7px] opacity-25" : "h-[5px] opacity-[0.18]"
                }`}
              />
            );
          })}
        </div>

        {/* Traveling Hospitality Vector Marker Carriage */}
        <motion.div
          data-track-carriage="true"
          className={`absolute top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border bg-[var(--bg-surface)] shadow-[0_1px_4px_rgba(15,15,20,0.08)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${carriageBorderColor}`}
          style={{
            ...(isRtl ? { right: 0 } : { left: 0 }),
            willChange: "transform",
          }}
          initial={false}
          animate={{ x: carriageX }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.72, ease: EASE_ARCHITECTURAL }
          }
        >
          <HospitalityIcon
            kind={iconKind}
            className="h-[13px] w-[13px]"
            strokeWidth={1.55}
          />
        </motion.div>
      </div>
    </div>
  );
}
