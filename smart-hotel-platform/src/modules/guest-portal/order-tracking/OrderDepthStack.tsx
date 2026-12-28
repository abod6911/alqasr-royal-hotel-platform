import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import type { GuestRequest } from "../../../types/hotel";
import { EASE_ARCHITECTURAL } from "./orderTrackingMeta";

interface OrderDepthStackProps {
  activeRequests: GuestRequest[];
  expanded: boolean;
  onToggleExpand: () => void;
  renderCard: (req: GuestRequest) => ReactNode;
  getPeekTitle: (req: GuestRequest) => string;
  getPeekStatus: (req: GuestRequest) => string;
  moreActiveLabel: string;
  expandAriaLabel: string;
  prefersReducedMotion: boolean;
}

/**
 * Tactile multi-order depth stack.
 * - 1 active order: renders a single crisp card with zero ghost layers.
 * - 2+ active orders (collapsed): shows primary card + refined peeking 2nd card underneath.
 * - 2+ active orders (expanded): smoothly unfolds all active orders in a clean vertical list.
 */
export function OrderDepthStack({
  activeRequests,
  expanded,
  onToggleExpand,
  renderCard,
  getPeekTitle,
  getPeekStatus,
  moreActiveLabel,
  expandAriaLabel,
  prefersReducedMotion,
}: OrderDepthStackProps) {
  if (activeRequests.length === 0) return null;

  // Single active order: clean standalone card, zero fake stack layers
  if (activeRequests.length === 1) {
    return (
      <div className="space-y-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {renderCard(activeRequests[0])}
        </AnimatePresence>
      </div>
    );
  }

  const primary = activeRequests[0];
  const secondary = activeRequests[1];
  const extraCount = activeRequests.length - 1;
  const hasThirdSliver = activeRequests.length >= 3;

  if (!expanded) {
    return (
      <div className="relative" data-testid="order-depth-stack" data-stack-state="collapsed">
        {/* Top Primary Active Order */}
        <div className="relative z-20">{renderCard(primary)}</div>

        {/* Architectural Peek of the Next Order Card Underneath */}
        <motion.button
          type="button"
          data-testid="order-stack-peek"
          aria-expanded={false}
          aria-label={expandAriaLabel}
          onClick={onToggleExpand}
          initial={prefersReducedMotion ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.34, ease: EASE_ARCHITECTURAL }
          }
          className="relative z-10 -mt-2.5 flex min-h-[44px] w-full origin-top scale-[0.965] items-center justify-between gap-2 rounded-b-[18px] rounded-t-[10px] border border-t-0 border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 pb-2.5 pt-4 text-start shadow-[0_6px_18px_rgba(15,15,20,0.06)] transition-colors hover:border-[var(--border-strong)] dark:shadow-[0_10px_24px_rgba(0,0,0,0.42)]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500/75"
            />
            <span className="truncate text-[11.5px] font-medium text-[var(--text-secondary)]">
              {getPeekTitle(secondary)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-[10.5px] font-semibold text-[var(--text-muted)]">
            <span className="hidden sm:inline">{getPeekStatus(secondary)}</span>
            <span className="rounded-full bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-secondary)]">
              +{extraCount}
            </span>
            <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            <span className="sr-only">
              {extraCount} {moreActiveLabel}
            </span>
          </div>
        </motion.button>

        {/* Ultra-subtle 3rd hairline sliver when 3+ active orders exist */}
        {hasThirdSliver && (
          <div
            aria-hidden="true"
            className="relative z-0 mx-auto -mt-1.5 h-2.5 w-[90%] rounded-b-[14px] border border-t-0 border-[var(--border-hairline)]/70 bg-[var(--bg-muted)]/60"
          />
        )}
      </div>
    );
  }

  return (
    <motion.div
      layout={!prefersReducedMotion}
      data-testid="order-depth-stack"
      data-stack-state="expanded"
      transition={
        prefersReducedMotion
          ? { duration: 0 }
          : { duration: 0.34, ease: EASE_ARCHITECTURAL }
      }
      className="space-y-3"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {activeRequests.map((req) => renderCard(req))}
      </AnimatePresence>
    </motion.div>
  );
}
