import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import { Camera, Check, CheckCircle2, ChevronDown, Clock, X } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { computeRequestEta, formatClockEta } from "../../utils/requestEta";
import type { GuestRequest, LanguageCode, RequestStatus } from "../../types/hotel";
import { PrecisionCheckIcon } from "./order-tracking/HospitalityIcons";
import { LiveConciergeTrack } from "./order-tracking/LiveConciergeTrack";
import { OrderDepthStack } from "./order-tracking/OrderDepthStack";
import { OrderStatusPill } from "./order-tracking/OrderStatusPill";
import { CountdownOdometerPill, RollingOdometer } from "./order-tracking/RollingOdometer";
import { StageMicroIllustration } from "./order-tracking/StageMicroIllustration";
import {
  EASE_ARCHITECTURAL,
  resolveHospitalityIconKind,
  resolveOrderTrackState,
} from "./order-tracking/orderTrackingMeta";
import { useDocumentVisible } from "./order-tracking/useDocumentVisible";

interface LiveRequestTrackerProps {
  requests: GuestRequest[];
  limit?: number;
}

const STEP_BASE_KEYS = [
  "tracker.received",
  "tracker.in_progress",
  "tracker.on_the_way",
  "tracker.completed",
] as const;

const CELEBRATION_MS = 1650;

function isFinishedStatus(status: RequestStatus): boolean {
  return status === "completed" || status === "approved" || status === "declined";
}

function formatTimeAgo(iso: string, justNowLabel: string, lang: LanguageCode): string {
  const diffMs = Math.max(0, Date.now() - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return justNowLabel;

  if (mins < 60) {
    if (lang === "ar") return `منذ ${mins} د`;
    if (lang === "fr") return `il y a ${mins} min`;
    if (lang === "tr") return `${mins} dk`;
    return `${mins}m ago`;
  }

  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    if (lang === "ar") return `منذ ${hrs} س`;
    if (lang === "fr") return `il y a ${hrs} h`;
    if (lang === "tr") return `${hrs} sa`;
    return `${hrs}h ago`;
  }

  const days = Math.floor(hrs / 24);
  if (lang === "ar") {
    if (days === 1) return "منذ يوم";
    if (days === 2) return "منذ يومين";
    if (days <= 10) return `منذ ${days} أيام`;
    return `منذ ${days} يوم`;
  }
  if (lang === "fr") return `il y a ${days} j`;
  if (lang === "tr") return `${days} g`;
  return `${days}d ago`;
}

function formatClockTime(iso: string, lang: LanguageCode): string {
  const locale =
    lang === "ar" ? "ar-SA" : lang === "fr" ? "fr-FR" : lang === "tr" ? "tr-TR" : "en-US";
  return new Date(iso).toLocaleTimeString(locale, {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface ActiveOrderCardProps {
  req: GuestRequest;
  nowMs: number;
  isCelebrating: boolean;
  prefersReducedMotion: boolean;
  isDocVisible: boolean;
}

function ActiveOrderCard({
  req,
  nowMs,
  isCelebrating,
  prefersReducedMotion,
  isDocVisible,
}: ActiveOrderCardProps) {
  const { t, loc, lang, dir } = useLanguage();
  const eta = computeRequestEta(req, nowMs);
  const trackState = resolveOrderTrackState(
    req.status,
    isCelebrating,
    eta.progressPercent,
    eta.isDelayed
  );
  const iconKind = resolveHospitalityIconKind(req.department, req.kind);
  const isAmber = trackState.tone === "amber" && !trackState.isComplete;
  const isImminent =
    !isCelebrating &&
    !eta.isTerminal &&
    !eta.isDelayed &&
    eta.remainingSeconds > 0 &&
    eta.remainingSeconds <= 59;
  const animateAmbient = !prefersReducedMotion && isDocVisible;
  const isRtl = dir === "rtl";

  return (
    <motion.article
      layout={!prefersReducedMotion}
      data-testid="active-order-card"
      data-order-id={req.id}
      data-order-status={req.status}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: 0.3, ease: EASE_ARCHITECTURAL }}
      className={`rounded-[18px] border p-4 transition-colors duration-300 ${
        isCelebrating
          ? "border-emerald-500/40 bg-emerald-500/[0.04]"
          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/65"
      }`}
    >
      {/* Top Row: Title + Department/Time + Morphing Hospitality Status Pill */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold leading-snug text-[var(--text-primary)]">
            {loc(req.title)}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
            <span className="truncate">{t(`dept.${req.department}`)}</span>
            <span aria-hidden="true" className="opacity-45">
              •
            </span>
            <span className="shrink-0 tabular-nums">
              {formatTimeAgo(req.createdAt, t("common.justNow"), lang)}
            </span>
          </div>
        </div>

        <OrderStatusPill
          statusKey={isCelebrating ? "completed" : trackState.canonicalStatus}
          label={t(trackState.pillLabelKey)}
          tone={trackState.tone}
          iconKind={iconKind}
          isComplete={trackState.isComplete}
          prefersReducedMotion={prefersReducedMotion}
        />
      </div>

      {/* Live Concierge Track Panel */}
      {!isCelebrating && !eta.isTerminal && (
        <div
          className={`mt-3.5 space-y-2.5 rounded-[14px] border px-3 py-2.5 transition-colors duration-300 ${
            eta.isDelayed || isAmber
              ? "border-amber-500/25 bg-amber-500/[0.05]"
              : "border-emerald-500/20 bg-emerald-500/[0.035]"
          }`}
        >
          {/* Status Micro-Scene + Live Caption + Rolling Odometer & ETA */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2 text-[11.5px] font-medium text-[var(--text-secondary)]">
              <StageMicroIllustration
                status={trackState.canonicalStatus}
                iconKind={iconKind}
                isCelebrating={isCelebrating}
                dir={dir}
                prefersReducedMotion={prefersReducedMotion}
                isDocVisible={isDocVisible}
              />
              <span data-testid="live-stage-caption" className="truncate">
                {eta.isDelayed ? t("eta.arrivingShortly") : t(trackState.stageHintKey)}
              </span>
            </div>

            {!eta.isDelayed && (
              <div className="flex shrink-0 items-center gap-2">
                <CountdownOdometerPill
                  formattedCountdown={eta.formattedCountdown}
                  isImminent={isImminent}
                  tone={eta.isDelayed ? "amber" : trackState.tone}
                  prefersReducedMotion={prefersReducedMotion}
                  isDocVisible={isDocVisible}
                />
                <span className="text-[10.5px] font-medium text-[var(--text-muted)] tabular-nums">
                  {t("eta.expectedAt")} {formatClockEta(eta.targetTimestampMs, lang)}
                </span>
              </div>
            )}
          </div>

          {/* Architectural Watch-Dial Concierge Track */}
          <LiveConciergeTrack
            departmentLabel={t(`dept.${req.department}`)}
            roomNumber={req.roomNumber}
            progressPercent={trackState.journeyPercent}
            iconKind={iconKind}
            tone={eta.isDelayed ? "amber" : trackState.tone}
            isComplete={trackState.isComplete}
            dir={dir}
            prefersReducedMotion={prefersReducedMotion}
          />
        </div>
      )}

      {/* 4-Stage Precision Stepper with Segment-Draw Connectors & Serene Active Ring */}
      <div className="relative mt-4 pt-0.5" data-testid="order-stepper">
        {/* 3 Connector Segments aligned exactly between the 4 column centers (12.5% -> 87.5%) */}
        <div
          className="pointer-events-none absolute inset-x-[12.5%] top-[9px] grid h-[2px] grid-cols-3"
          aria-hidden="true"
        >
          {trackState.segments.map((fillValue, segIdx) => {
            const isSegmentAmber = isAmber && segIdx === 1;
            return (
              <div
                key={`seg-${segIdx}`}
                className="relative h-full w-full overflow-hidden bg-[var(--border-strong)]/40"
              >
                <motion.div
                  data-stepper-segment={segIdx}
                  className={`h-full w-full ${
                    isSegmentAmber ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                  style={{
                    transformOrigin: isRtl ? "right center" : "left center",
                    willChange: "transform",
                  }}
                  initial={false}
                  animate={{ scaleX: fillValue }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.55, ease: EASE_ARCHITECTURAL }
                  }
                />
              </div>
            );
          })}
        </div>

        <div className="relative grid grid-cols-4">
          {STEP_BASE_KEYS.map((baseKey, idx) => {
            const labelKey = idx === 2 ? trackState.step2LabelKey : baseKey;
            const isPassed = trackState.isComplete || idx <= trackState.passedUpToIndex;
            const isCurrent = !trackState.isComplete && idx === trackState.activeStepIndex;
            const nodeState = isPassed ? "passed" : isCurrent ? "active" : "pending";
            const nodeIsAmber = isCurrent && isAmber;

            return (
              <div
                key={`step-${idx}`}
                data-step-index={idx}
                data-step-state={nodeState}
                data-step-active={isCurrent ? "true" : "false"}
                className="flex flex-col items-center gap-2"
              >
                <div className="relative flex h-5 w-5 items-center justify-center">
                  {isPassed ? (
                    <motion.div
                      initial={prefersReducedMotion ? false : { scale: 0.85 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.28, ease: EASE_ARCHITECTURAL }}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_3px_var(--bg-canvas)]"
                    >
                      <PrecisionCheckIcon
                        className="h-3 w-3"
                        strokeWidth={2.4}
                        prefersReducedMotion={prefersReducedMotion}
                      />
                    </motion.div>
                  ) : isCurrent ? (
                    <>
                      {animateAmbient && (
                        <motion.span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-0 rounded-full ${
                            nodeIsAmber ? "bg-amber-500/35" : "bg-emerald-500/35"
                          }`}
                          animate={{ scale: [1, 1.9], opacity: [0.35, 0] }}
                          transition={{
                            duration: 2.6,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                        />
                      )}
                      <div
                        className={`relative flex h-5 w-5 items-center justify-center rounded-full border-2 bg-[var(--bg-surface)] shadow-[0_0_0_3px_var(--bg-canvas)] ${
                          nodeIsAmber ? "border-amber-500" : "border-emerald-500"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            nodeIsAmber ? "bg-amber-500" : "bg-emerald-500"
                          }`}
                        />
                      </div>
                    </>
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_0_0_3px_var(--bg-canvas)]" />
                  )}
                </div>

                <span
                  data-step-label="true"
                  className={`max-w-full truncate px-0.5 text-center text-[10.5px] leading-tight transition-colors ${
                    isCurrent
                      ? nodeIsAmber
                        ? "font-semibold text-amber-700 dark:text-amber-400"
                        : "font-semibold text-emerald-600 dark:text-emerald-400"
                      : isPassed
                      ? "font-medium text-[var(--text-secondary)]"
                      : "text-[var(--text-muted)]/65"
                  }`}
                >
                  {t(labelKey)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Photo attachment badge if present */}
      {(req.photoPath || req.photoDataUrl) && (
        <div className="mt-3 flex items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-muted)]/70 px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-secondary)]">
            <Camera className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
            <span>{t("tracker.photoAttached")}</span>
          </span>
        </div>
      )}

      {/* Neat Completion Flourish before folding into Completed */}
      <AnimatePresence initial={false}>
        {isCelebrating && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EASE_ARCHITECTURAL }}
            className="overflow-hidden"
          >
            <div className="mt-3.5 flex items-center gap-2 border-t border-emerald-500/20 pt-2.5 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              <StageMicroIllustration
                status="completed"
                iconKind={iconKind}
                isCelebrating
                dir={dir}
                prefersReducedMotion={prefersReducedMotion}
                isDocVisible={isDocVisible}
                className="h-4 w-4"
              />
              <span>{t("tracker.allStagesDone")}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

interface CompletedOrderRowProps {
  req: GuestRequest;
  prefersReducedMotion: boolean;
}

function CompletedOrderRow({ req, prefersReducedMotion }: CompletedOrderRowProps) {
  const { t, loc, lang } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const isDeclined = req.status === "declined";
  const statusLabel =
    req.status === "approved"
      ? t("tracker.approved")
      : isDeclined
      ? t("tracker.declined")
      : t("tracker.completed");

  const finishedTimestamp = req.completedAt ?? req.createdAt;
  const hasDetails = Boolean(
    !isDeclined ||
      (req.items && req.items.length > 0) ||
      req.originalText ||
      req.photoPath ||
      req.photoDataUrl
  );

  return (
    <motion.div
      layout={!prefersReducedMotion}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={{ duration: 0.28, ease: EASE_ARCHITECTURAL }}
      className="overflow-hidden rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/40"
    >
      <button
        type="button"
        onClick={() => hasDetails && setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2.5 px-3 py-2.5 text-start transition-colors hover:bg-[var(--bg-muted)]/45"
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
            isDeclined
              ? "bg-red-500/12 text-red-500 dark:text-red-400"
              : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
          }`}
        >
          {isDeclined ? <X className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
            {loc(req.title)}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-[var(--text-muted)]">
            <span className="truncate">{t(`dept.${req.department}`)}</span>
            <span aria-hidden="true" className="opacity-45">
              •
            </span>
            <span className="shrink-0 tabular-nums">
              {formatTimeAgo(finishedTimestamp, t("common.justNow"), lang)}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`text-[10.5px] font-semibold ${
              isDeclined
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {statusLabel}
          </span>
          {hasDetails && (
            <motion.span
              animate={{ rotate: expanded ? 180 : 0 }}
              transition={{ duration: 0.2, ease: EASE_ARCHITECTURAL }}
              className="flex text-[var(--text-muted)]"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </motion.span>
          )}
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.24, ease: EASE_ARCHITECTURAL }}
            className="overflow-hidden"
          >
            <div className="space-y-2 border-t border-[var(--border-hairline)]/60 px-3 pb-3 pt-2.5">
              {!isDeclined && (
                <div className="space-y-1.5">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-500/15">
                    <motion.div
                      className="h-full rounded-full bg-emerald-500/75"
                      initial={prefersReducedMotion ? false : { scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      style={{ transformOrigin: "left center" }}
                      transition={{ duration: 0.45, ease: EASE_ARCHITECTURAL }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px] text-[var(--text-muted)]">
                    <span className="font-medium text-emerald-700/90 dark:text-emerald-300/90">
                      {t("tracker.allStagesDone")}
                    </span>
                    {req.completedAt && (
                      <span className="shrink-0 tabular-nums">
                        {formatClockTime(req.completedAt, lang)}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {req.items && req.items.length > 0 ? (
                <ul className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                  {req.items.map((item, idx) => (
                    <li
                      key={`${item.itemId}-${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{loc(item.name)}</span>
                      <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-muted)] tabular-nums">
                        ×{item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : req.originalText ? (
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {req.originalText}
                </p>
              ) : null}

              {(req.photoPath || req.photoDataUrl) && (
                <div className="pt-0.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-muted)]/70 px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-secondary)]">
                    <Camera className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
                    <span>{t("tracker.photoAttached")}</span>
                  </span>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function LiveRequestTracker({ requests, limit }: LiveRequestTrackerProps) {
  const { t, loc } = useLanguage();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const isDocVisible = useDocumentVisible();
  const [completedOpen, setCompletedOpen] = useState(true);
  const [stackExpanded, setStackExpanded] = useState(false);
  const [celebratingIds, setCelebratingIds] = useState<Set<string>>(() => new Set());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const prevStatusRef = useRef<Map<string, RequestStatus>>(new Map());
  const timersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    const prevMap = prevStatusRef.current;
    const newlyCompleted: string[] = [];

    for (const req of requests) {
      const prevStatus = prevMap.get(req.id);
      if (
        prevStatus &&
        !isFinishedStatus(prevStatus) &&
        (req.status === "completed" || req.status === "approved")
      ) {
        newlyCompleted.push(req.id);
      }
    }

    if (newlyCompleted.length > 0) {
      setCelebratingIds((prev) => {
        const next = new Set(prev);
        for (const id of newlyCompleted) next.add(id);
        return next;
      });

      for (const id of newlyCompleted) {
        const existing = timersRef.current.get(id);
        if (existing !== undefined) window.clearTimeout(existing);

        const timerId = window.setTimeout(() => {
          timersRef.current.delete(id);
          setCelebratingIds((prev) => {
            if (!prev.has(id)) return prev;
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
        }, CELEBRATION_MS);

        timersRef.current.set(id, timerId);
      }
    }

    const nextMap = new Map<string, RequestStatus>();
    for (const req of requests) {
      nextMap.set(req.id, req.status);
    }
    prevStatusRef.current = nextMap;
  }, [requests]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        window.clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const visible = useMemo(
    () => (limit ? requests.slice(0, limit) : requests),
    [requests, limit]
  );

  const activeRequests = useMemo(
    () =>
      visible.filter(
        (req) => !isFinishedStatus(req.status) || celebratingIds.has(req.id)
      ),
    [visible, celebratingIds]
  );

  const finishedRequests = useMemo(
    () =>
      visible.filter(
        (req) => isFinishedStatus(req.status) && !celebratingIds.has(req.id)
      ),
    [visible, celebratingIds]
  );

  const hasActive = activeRequests.length > 0;
  const hasMultipleActive = activeRequests.length >= 2;
  const hasFinished = finishedRequests.length > 0;

  // Reset stack expanded state cleanly if count drops below 2
  useEffect(() => {
    if (!hasMultipleActive && stackExpanded) {
      setStackExpanded(false);
    }
  }, [hasMultipleActive, stackExpanded]);

  // Tick ETA countdown every 1s ONLY while at least one request is active AND tab is visible
  useEffect(() => {
    if (!hasActive || !isDocVisible) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActive, isDocVisible]);

  return (
    <section
      data-testid="live-request-tracker"
      className="surface-card squircle-card overflow-hidden p-4"
    >
      {/* Header Row */}
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasActive ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {!prefersReducedMotion && isDocVisible && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-emerald-500/40"
                  animate={{ scale: [1, 1.9], opacity: [0.35, 0] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
            </span>
          ) : hasFinished ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
          ) : (
            <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--text-muted)]/40" />
          )}
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t("tracker.title")}
          </h3>
        </div>

        {hasActive ? (
          hasMultipleActive ? (
            <button
              type="button"
              data-testid="active-orders-toggle"
              aria-expanded={stackExpanded}
              aria-label={
                stackExpanded ? t("tracker.collapseStack") : t("tracker.expandStack")
              }
              onClick={() => setStackExpanded((prev) => !prev)}
              className="-my-2 inline-flex min-h-[44px] items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 tabular-nums transition-colors hover:bg-emerald-500/15 dark:text-emerald-300">
                <RollingOdometer
                  value={String(activeRequests.length)}
                  prefersReducedMotion={prefersReducedMotion}
                  testId="active-count-odometer"
                />
                <span>{t("guest.activeCount")}</span>
                <motion.span
                  animate={{ rotate: stackExpanded ? 180 : 0 }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.24, ease: EASE_ARCHITECTURAL }
                  }
                  className="inline-flex"
                >
                  <ChevronDown className="h-3 w-3 opacity-80" />
                </motion.span>
              </span>
            </button>
          ) : (
            <span
              data-testid="active-orders-badge"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300"
            >
              <RollingOdometer
                value={String(activeRequests.length)}
                prefersReducedMotion={prefersReducedMotion}
                testId="active-count-odometer"
              />
              <span>{t("guest.activeCount")}</span>
            </span>
          )
        ) : hasFinished ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <Check className="h-3 w-3" />
            <span>{t("tracker.allDoneShort")}</span>
          </span>
        ) : (
          <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)] tabular-nums">
            0
          </span>
        )}
      </div>

      {requests.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-[16px] bg-[var(--bg-muted)]/60 px-4 py-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--text-muted)] shadow-xs">
            <Clock className="h-4 w-4" />
          </span>
          <p className="text-xs text-[var(--text-muted)]">{t("tracker.empty")}</p>
        </div>
      ) : (
        <LayoutGroup>
          {/* Quiet All-Completed Confirmation Banner */}
          <AnimatePresence initial={false}>
            {!hasActive && hasFinished && (
              <motion.div
                layout={!prefersReducedMotion}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: EASE_ARCHITECTURAL }}
                className="flex items-center justify-between gap-2.5 rounded-[14px] border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <PrecisionCheckIcon
                      className="h-3.5 w-3.5"
                      prefersReducedMotion={prefersReducedMotion}
                    />
                  </span>
                  <span className="truncate text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    {t("tracker.allCompleted")}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {finishedRequests.length}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Active Orders — Tactile Depth Stack when 2+ active */}
          {hasActive && (
            <OrderDepthStack
              activeRequests={activeRequests}
              expanded={stackExpanded}
              onToggleExpand={() => setStackExpanded((prev) => !prev)}
              renderCard={(req) => (
                <ActiveOrderCard
                  key={req.id}
                  req={req}
                  nowMs={nowMs}
                  isCelebrating={celebratingIds.has(req.id)}
                  prefersReducedMotion={prefersReducedMotion}
                  isDocVisible={isDocVisible}
                />
              )}
              getPeekTitle={(req) => loc(req.title)}
              getPeekStatus={(req) => {
                const state = resolveOrderTrackState(req.status, false, 0, false);
                return t(state.pillLabelKey);
              }}
              moreActiveLabel={t("tracker.moreActive")}
              expandAriaLabel={t("tracker.expandStack")}
              prefersReducedMotion={prefersReducedMotion}
            />
          )}

          {/* Tidy Collapsible Completed Section */}
          {hasFinished && (
            <div className={hasActive ? "mt-4" : "mt-3"}>
              <button
                type="button"
                onClick={() => setCompletedOpen((prev) => !prev)}
                aria-expanded={completedOpen}
                className="flex w-full items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-start transition-opacity hover:opacity-85"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11.5px] font-semibold text-[var(--text-secondary)]">
                    {t("tracker.completedSection")}
                  </span>
                  <span className="rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-muted)] tabular-nums">
                    {finishedRequests.length}
                  </span>
                </div>
                <motion.span
                  animate={{ rotate: completedOpen ? 180 : 0 }}
                  transition={{ duration: 0.2, ease: EASE_ARCHITECTURAL }}
                  className="flex text-[var(--text-muted)]"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </motion.span>
              </button>

              <AnimatePresence initial={false}>
                {completedOpen && (
                  <motion.div
                    initial={
                      prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
                    }
                    animate={{ opacity: 1, height: "auto" }}
                    exit={
                      prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
                    }
                    transition={{ duration: 0.25, ease: EASE_ARCHITECTURAL }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-2 pt-2.5">
                      <AnimatePresence mode="popLayout" initial={false}>
                        {finishedRequests.map((req) => (
                          <CompletedOrderRow
                            key={req.id}
                            req={req}
                            prefersReducedMotion={prefersReducedMotion}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </LayoutGroup>
      )}
    </section>
  );
}
