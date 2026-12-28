import { motion } from "framer-motion";
import { EASE_STATELY, type HospitalityIconKind } from "./orderTrackingMeta";

interface IconProps {
  className?: string;
  strokeWidth?: number;
}

/**
 * Luxury hotel serving dome (Cloche) — 1.5px stroke, bespoke hospitality geometry.
 */
export function ClocheIcon({ className = "h-4 w-4", strokeWidth = 1.5 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      data-hospitality-icon="cloche"
      aria-hidden="true"
    >
      <circle cx="12" cy="6.25" r="1.35" />
      <path d="M4.25 16.25A7.75 7.75 0 0 1 19.75 16.25" />
      <path d="M7.6 14.3a4.9 4.9 0 0 1 2.5-3.4" opacity="0.45" />
      <path d="M2.75 16.25H21.25" />
      <path d="M4.25 18.75H19.75" />
    </svg>
  );
}

/**
 * Folded luxury linens stack with a restrained 4-point sparkle.
 */
export function LinensIcon({ className = "h-4 w-4", strokeWidth = 1.5 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      data-hospitality-icon="linens"
      aria-hidden="true"
    >
      <rect x="3.5" y="10.25" width="14.5" height="4" rx="2" />
      <rect x="3.5" y="14.25" width="14.5" height="4.25" rx="2" />
      <path d="M15.75 10.25v8.25" opacity="0.45" />
      <path d="M19.25 4.25v3.5M17.5 6h3.5" />
    </svg>
  );
}

/**
 * Classic hotel concierge desk bell with plunger and stepped base.
 */
export function ConciergeBellIcon({ className = "h-4 w-4", strokeWidth = 1.5 }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      data-hospitality-icon="bell"
      aria-hidden="true"
    >
      <path d="M10.25 6.25h3.5" />
      <path d="M12 6.25v2" />
      <path d="M5 16a7 7 0 0 1 14 0" />
      <path d="M3 16.5h18" />
      <path d="M4.75 19h14.5" />
    </svg>
  );
}

export function HospitalityIcon({
  kind,
  className = "h-4 w-4",
  strokeWidth = 1.5,
}: IconProps & { kind: HospitalityIconKind }) {
  if (kind === "cloche") {
    return <ClocheIcon className={className} strokeWidth={strokeWidth} />;
  }
  if (kind === "linens") {
    return <LinensIcon className={className} strokeWidth={strokeWidth} />;
  }
  return <ConciergeBellIcon className={className} strokeWidth={strokeWidth} />;
}

/**
 * Precision architectural checkmark with optional smooth pathLength draw.
 */
export function PrecisionCheckIcon({
  className = "h-3 w-3",
  strokeWidth = 2.25,
  animateDraw = true,
  prefersReducedMotion = false,
}: {
  className?: string;
  strokeWidth?: number;
  animateDraw?: boolean;
  prefersReducedMotion?: boolean;
}) {
  const skip = !animateDraw || prefersReducedMotion;
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <motion.path
        d="M3.4 8.4L6.45 11.45L12.6 4.7"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={skip ? false : { pathLength: 0, opacity: 0.45 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={
          skip ? { duration: 0 } : { duration: 0.38, ease: EASE_STATELY }
        }
      />
    </svg>
  );
}
