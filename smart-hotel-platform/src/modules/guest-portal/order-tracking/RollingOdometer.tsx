import { AnimatePresence, motion } from "framer-motion";
import { EASE_ARCHITECTURAL } from "./orderTrackingMeta";

interface RollingOdometerProps {
  value: string;
  className?: string;
  digitClassName?: string;
  prefersReducedMotion?: boolean;
  testId?: string;
}

const DIGIT_RE = /[0-9\u0660-\u0669]/;

/**
 * Precision per-digit mechanical odometer inspired by Swiss horology & iOS Live Activities.
 * Uses strict tabular-nums fixed-width digit slots so digits never jitter horizontally.
 */
export function RollingOdometer({
  value,
  className = "",
  digitClassName = "",
  prefersReducedMotion = false,
  testId,
}: RollingOdometerProps) {
  const chars = Array.from(value);

  return (
    <span
      data-testid={testId}
      className={`inline-flex items-center leading-none tabular-nums ${className}`}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      {chars.map((char, index) => {
        const isDigit = DIGIT_RE.test(char);
        if (!isDigit) {
          return (
            <span
              key={`sep-${index}`}
              className={`inline-flex h-[1.25em] items-center justify-center px-[0.04em] ${digitClassName}`}
            >
              {char}
            </span>
          );
        }

        if (prefersReducedMotion) {
          return (
            <span
              key={`static-${index}`}
              className={`inline-flex h-[1.25em] w-[0.66em] items-center justify-center overflow-hidden ${digitClassName}`}
            >
              {char}
            </span>
          );
        }

        return (
          <span
            key={`slot-${index}`}
            className="relative inline-flex h-[1.25em] w-[0.66em] items-center justify-center overflow-hidden"
          >
            <AnimatePresence mode="sync" initial={false}>
              <motion.span
                key={char}
                initial={{ y: "100%", opacity: 0.25 }}
                animate={{ y: "0%", opacity: 1 }}
                exit={{ y: "-100%", opacity: 0.2 }}
                transition={{ duration: 0.26, ease: EASE_ARCHITECTURAL }}
                className={`absolute inset-0 inline-flex items-center justify-center will-change-transform ${digitClassName}`}
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
}

interface CountdownOdometerPillProps {
  formattedCountdown: string;
  isImminent: boolean;
  tone: "emerald" | "amber";
  prefersReducedMotion: boolean;
  isDocVisible: boolean;
}

/**
 * Tabular countdown pill with a calm, low-amplitude breathing surface tint
 * during the final 60 seconds (<= 59s and > 0s).
 */
export function CountdownOdometerPill({
  formattedCountdown,
  isImminent,
  tone,
  prefersReducedMotion,
  isDocVisible,
}: CountdownOdometerPillProps) {
  const isAmber = tone === "amber";
  const shouldBreathe = isImminent && !prefersReducedMotion && isDocVisible;

  return (
    <span
      dir="ltr"
      data-testid="countdown-odometer-pill"
      data-imminent={isImminent ? "true" : "false"}
      className={`relative inline-flex items-center justify-center overflow-hidden rounded-full border px-2.5 py-0.5 font-mono text-[11.5px] font-bold tabular-nums transition-colors duration-300 ${
        isAmber
          ? "border-amber-500/25 bg-amber-500/12 text-amber-800 dark:text-amber-300"
          : "border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
      }`}
    >
      {shouldBreathe && (
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 rounded-full ${
            isAmber ? "bg-amber-500" : "bg-emerald-500"
          }`}
          animate={{ opacity: [0.05, 0.17, 0.05] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <span className="relative z-10 inline-flex items-center">
        <RollingOdometer
          value={formattedCountdown}
          prefersReducedMotion={prefersReducedMotion}
          testId="countdown-odometer"
        />
      </span>
    </span>
  );
}
