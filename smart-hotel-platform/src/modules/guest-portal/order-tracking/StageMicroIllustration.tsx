import { motion } from "framer-motion";
import type { RequestStatus } from "../../../types/hotel";
import { EASE_STATELY, type HospitalityIconKind } from "./orderTrackingMeta";

interface StageMicroIllustrationProps {
  status: RequestStatus;
  iconKind: HospitalityIconKind;
  isCelebrating: boolean;
  dir: "rtl" | "ltr";
  prefersReducedMotion: boolean;
  isDocVisible: boolean;
  className?: string;
}

/**
 * Silent, restrained 22px 1.5px-stroke animated SVG micro-scenes representing
 * the true current stage without visual noise or AI-style gimmicks.
 */
export function StageMicroIllustration({
  status,
  iconKind,
  isCelebrating,
  dir,
  prefersReducedMotion,
  isDocVisible,
  className = "h-[22px] w-[22px]",
}: StageMicroIllustrationProps) {
  const sceneKey = isCelebrating ? "completed" : status;
  const animateAmbient = !prefersReducedMotion && isDocVisible;
  const isRtl = dir === "rtl";

  if (sceneKey === "completed" || sceneKey === "approved") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${className} shrink-0 text-emerald-600 dark:text-emerald-400`}
        data-stage-scene="completed"
        aria-hidden="true"
      >
        <defs>
          <clipPath id="stage-check-circle-clip">
            <circle cx="12" cy="12" r="9" />
          </clipPath>
          <linearGradient id="stage-check-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
            <stop offset="50%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <motion.circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="1.5"
          initial={prefersReducedMotion ? false : { pathLength: 0.4, opacity: 0.4 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            prefersReducedMotion ? { duration: 0 } : { duration: 0.48, ease: EASE_STATELY }
          }
        />
        {animateAmbient && (
          <g clipPath="url(#stage-check-circle-clip)">
            <motion.rect
              x={-8}
              y={0}
              width="7"
              height="24"
              fill="url(#stage-check-sheen)"
              style={{ transformOrigin: "12px 12px", rotate: -20 }}
              initial={{ x: -8, opacity: 0 }}
              animate={{ x: 26, opacity: [0, 1, 0] }}
              transition={{ duration: 0.9, delay: 0.3, ease: EASE_STATELY }}
            />
          </g>
        )}
        <motion.path
          d="M8.25 12.25L10.85 14.85L15.95 9.2"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.42, delay: 0.16, ease: EASE_STATELY }
          }
        />
      </svg>
    );
  }

  if (sceneKey === "received") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} shrink-0 text-emerald-600 dark:text-emerald-400`}
        data-stage-scene="received"
        aria-hidden="true"
      >
        {/* Subtle single concentric arc ripple fading out (~4.5s loop) */}
        {animateAmbient && (
          <motion.path
            d="M8.2 5.4a5.5 5.5 0 0 1 7.6 0"
            strokeWidth="1.15"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: [0, 0.55, 0], scale: [0.88, 1.32, 1.45] }}
            style={{ transformOrigin: "12px 7.5px" }}
            transition={{
              duration: 1.05,
              repeat: Infinity,
              repeatDelay: 3.45,
              ease: "easeOut",
            }}
          />
        )}
        {/* Concierge bell plunger press */}
        <motion.g
          animate={animateAmbient ? { y: [0, 1.15, 0] } : undefined}
          transition={{
            duration: 0.55,
            repeat: Infinity,
            repeatDelay: 3.95,
            ease: EASE_STATELY,
          }}
        >
          <path d="M10.25 7.25h3.5" />
          <path d="M12 7.25v2" />
        </motion.g>
        <path d="M5.5 17a6.5 6.5 0 0 1 13 0" />
        <path d="M3.5 17.5h17" />
        <path d="M5.25 19.75h13.5" />
      </svg>
    );
  }

  if (sceneKey === "in_progress") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} shrink-0 text-emerald-600 dark:text-emerald-400`}
        data-stage-scene="in_progress"
        aria-hidden="true"
      >
        {/* Two graceful drifting steam / care wisps (~3.2s loop) */}
        <motion.path
          d="M9.6 8.2c-.55-1.15.55-2 .1-3.35"
          strokeWidth="1.25"
          initial={{ opacity: 0.35, y: 0 }}
          animate={
            animateAmbient
              ? { opacity: [0, 0.72, 0], y: [1.5, -1.8, -3] }
              : { opacity: 0.5, y: 0 }
          }
          transition={
            animateAmbient
              ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
        />
        <motion.path
          d="M14.4 8.2c-.5-1.1.55-2 .1-3.2"
          strokeWidth="1.25"
          initial={{ opacity: 0.35, y: 0 }}
          animate={
            animateAmbient
              ? { opacity: [0, 0.65, 0], y: [1.5, -1.7, -2.9] }
              : { opacity: 0.45, y: 0 }
          }
          transition={
            animateAmbient
              ? { duration: 3.2, delay: 1.15, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
        />

        {iconKind === "linens" ? (
          <>
            <rect x="4" y="11.25" width="16" height="3.8" rx="1.9" />
            <rect x="4" y="15.05" width="16" height="4" rx="2" />
            <path d="M16.5 11.25v7.8" opacity="0.45" />
          </>
        ) : (
          <>
            <circle cx="12" cy="9.9" r="1.15" />
            <path d="M5 17.5A7 7 0 0 1 19 17.5" />
            <path d="M3.25 17.5h17.5" />
            <path d="M5 19.75h14" />
          </>
        )}
      </svg>
    );
  }

  if (sceneKey === "ready_for_delivery") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`${className} shrink-0 text-amber-600 dark:text-amber-400`}
        data-stage-scene="ready_for_delivery"
        aria-hidden="true"
      >
        {/* Calm waiting-for-runner pulse (distinct from moving on_the_way glide) */}
        <motion.g
          style={{ transformOrigin: "12px 15px" }}
          animate={animateAmbient ? { scale: [1, 1.045, 1] } : undefined}
          transition={
            animateAmbient
              ? { duration: 3.0, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
        >
          {iconKind === "linens" ? (
            <>
              <rect x="4" y="10.25" width="14.5" height="3.9" rx="1.95" />
              <rect x="4" y="14.15" width="14.5" height="4.1" rx="2" />
              <path d="M19.25 4.8v3.2M17.65 6.4h3.2" strokeWidth="1.35" />
            </>
          ) : (
            <>
              <circle cx="12" cy="7.2" r="1.25" />
              <path d="M4.75 16.5A7.25 7.25 0 0 1 19.25 16.5" />
              <path d="M8 14.5a4.6 4.6 0 0 1 2.2-3.1" opacity="0.45" />
              <path d="M3 16.5h18" />
              <path d="M4.75 19h14.5" />
            </>
          )}
        </motion.g>
      </svg>
    );
  }

  // on_the_way — smooth poised glide with whisper-quiet mirrored trailing lines
  const glideDir = isRtl ? -1 : 1;
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} shrink-0 text-emerald-600 dark:text-emerald-400`}
      data-stage-scene="on_the_way"
      aria-hidden="true"
    >
      {/* Trailing speed hairlines behind travel direction */}
      <g
        style={{
          transformOrigin: "12px 12px",
          transform: isRtl ? "scaleX(-1)" : undefined,
        }}
      >
        <motion.path
          d="M2.5 13h3.2"
          strokeWidth="1.2"
          animate={
            animateAmbient
              ? { opacity: [0.18, 0.55, 0.18], x: [0, -1, 0] }
              : { opacity: 0.45 }
          }
          transition={
            animateAmbient
              ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
        />
        <motion.path
          d="M3.6 16h2.2"
          strokeWidth="1.2"
          animate={
            animateAmbient
              ? { opacity: [0.14, 0.45, 0.14], x: [0, -0.8, 0] }
              : { opacity: 0.35 }
          }
          transition={
            animateAmbient
              ? { duration: 2.4, delay: 0.4, repeat: Infinity, ease: "easeInOut" }
              : undefined
          }
        />
      </g>

      <motion.g
        animate={
          animateAmbient ? { x: [0, glideDir * 1.15, 0] } : undefined
        }
        transition={
          animateAmbient
            ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
            : undefined
        }
      >
        <circle cx={isRtl ? 10.6 : 13.4} cy="7.6" r="1.1" />
        <path
          d={
            isRtl
              ? "M4.6 16.4A6 6 0 0 1 16.6 16.4"
              : "M7.4 16.4A6 6 0 0 1 19.4 16.4"
          }
        />
        <path d={isRtl ? "M3.2 16.4H18" : "M6 16.4H20.8"} />
        <path d={isRtl ? "M4.8 18.8H16.4" : "M7.6 18.8H19.2"} />
      </motion.g>
    </svg>
  );
}
