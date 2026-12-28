import { AnimatePresence, motion } from "framer-motion";
import { HospitalityIcon, PrecisionCheckIcon } from "./HospitalityIcons";
import {
  EASE_ARCHITECTURAL,
  type HospitalityIconKind,
  type TrackTone,
} from "./orderTrackingMeta";

interface OrderStatusPillProps {
  statusKey: string;
  label: string;
  tone: TrackTone;
  iconKind: HospitalityIconKind;
  isComplete: boolean;
  prefersReducedMotion: boolean;
}

/**
 * Morphing hospitality status pill replacing generic cardboard shipping icons.
 * Animates width, tint, and icon/text crossfade smoothly on live status updates.
 */
export function OrderStatusPill({
  statusKey,
  label,
  tone,
  iconKind,
  isComplete,
  prefersReducedMotion,
}: OrderStatusPillProps) {
  const isAmber = tone === "amber" && !isComplete;

  return (
    <motion.span
      layout={!prefersReducedMotion}
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.3, ease: EASE_ARCHITECTURAL }
      }
      data-testid="order-status-pill"
      data-status-key={statusKey}
      className={`inline-flex shrink-0 items-center gap-1.5 overflow-hidden rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors duration-300 ${
        isAmber
          ? "border-amber-500/25 bg-amber-500/12 text-amber-800 dark:text-amber-300"
          : "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={statusKey}
          initial={prefersReducedMotion ? false : { opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.22, ease: EASE_ARCHITECTURAL }
          }
          className="inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          {isComplete ? (
            <PrecisionCheckIcon
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={2.2}
              prefersReducedMotion={prefersReducedMotion}
            />
          ) : (
            <HospitalityIcon
              kind={iconKind}
              className="h-3.5 w-3.5 shrink-0"
              strokeWidth={1.55}
            />
          )}
          <span>{label}</span>
        </motion.span>
      </AnimatePresence>
    </motion.span>
  );
}
