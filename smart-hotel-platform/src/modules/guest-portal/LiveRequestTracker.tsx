import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CookingPot,
  PackageCheck,
  Timer,
  Truck,
  X,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import { computeRequestEta, formatClockEta } from "../../utils/requestEta";
import type { GuestRequest, LanguageCode, RequestStatus } from "../../types/hotel";

interface LiveRequestTrackerProps {
  requests: GuestRequest[];
  limit?: number;
}

const STANDARD_STEPS: RequestStatus[] = [
  "received",
  "in_progress",
  "on_the_way",
  "completed",
];

const CELEBRATION_MS = 1650;

function getStepIndex(status: RequestStatus): number {
  if (status === "approved") return 3;
  if (status === "ready_for_delivery") return 2;
  if (status === "declined") return -1;
  return STANDARD_STEPS.indexOf(status);
}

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

function AnimatedCheckGlyph({
  className = "h-3 w-3",
  strokeWidth = 2.75,
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <motion.path
        d="M3.5 8.5L6.5 11.5L12.5 4.75"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

function getStatusPillMeta(status: RequestStatus, isCelebrating: boolean) {
  if (isCelebrating || status === "completed" || status === "approved") {
    return {
      key: status === "approved" ? "approved" : "completed",
      labelKey: status === "approved" ? "tracker.approved" : "tracker.completed",
      isAmber: false,
      Icon: CheckCircle2,
      useAnimatedCheck: true,
    };
  }
  if (status === "ready_for_delivery") {
    return {
      key: "ready_for_delivery",
      labelKey: "tracker.ready_for_delivery",
      isAmber: true,
      Icon: PackageCheck,
      useAnimatedCheck: false,
    };
  }
  if (status === "on_the_way") {
    return {
      key: "on_the_way",
      labelKey: "tracker.on_the_way",
      isAmber: false,
      Icon: Truck,
      useAnimatedCheck: false,
    };
  }
  if (status === "in_progress") {
    return {
      key: "in_progress",
      labelKey: "tracker.in_progress",
      isAmber: false,
      Icon: CookingPot,
      useAnimatedCheck: false,
    };
  }
  return {
    key: "received",
    labelKey: "tracker.received",
    isAmber: false,
    Icon: Clock,
    useAnimatedCheck: false,
  };
}

interface ActiveOrderCardProps {
  req: GuestRequest;
  nowMs: number;
  isCelebrating: boolean;
  prefersReducedMotion: boolean;
}

function ActiveOrderCard({
  req,
  nowMs,
  isCelebrating,
  prefersReducedMotion,
}: ActiveOrderCardProps) {
  const { t, loc, lang, dir } = useLanguage();
  const effectiveIdx = isCelebrating ? 3 : Math.max(0, getStepIndex(req.status));
  const progressPercent = (effectiveIdx / (STANDARD_STEPS.length - 1)) * 100;
  const pillMeta = getStatusPillMeta(req.status, isCelebrating);
  const PillIcon = pillMeta.Icon;
  const eta = computeRequestEta(req, nowMs);
  const stageHintKey =
    req.status === "on_the_way"
      ? "eta.onTheWaySoon"
      : req.status === "ready_for_delivery"
      ? "eta.readyForPickup"
      : req.status === "in_progress"
      ? "eta.preparing"
      : "eta.waitingAccept";

  return (
    <motion.article
      layout
      initial={prefersReducedMotion ? false : { opacity: 0, y: 10, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: -6 }}
      transition={{ type: "spring", stiffness: 360, damping: 30 }}
      className={`rounded-[18px] border p-4 transition-colors duration-300 ${
        isCelebrating
          ? "border-emerald-500/45 bg-emerald-500/[0.04]"
          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60"
      }`}
    >
      {/* Top Row: Title + Clean Subtitle + Live Status Pill */}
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

        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={pillMeta.key}
            initial={prefersReducedMotion ? false : { opacity: 0, y: -4, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.94 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${
              pillMeta.isAmber
                ? "border border-amber-500/25 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                : "border border-emerald-500/25 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
            }`}
          >
            {pillMeta.useAnimatedCheck ? (
              <AnimatedCheckGlyph className="h-3 w-3 shrink-0" />
            ) : (
              <PillIcon className="h-3 w-3 shrink-0" />
            )}
            <span>{t(pillMeta.labelKey)}</span>
          </motion.span>
        </AnimatePresence>
      </div>

      {/* Live Ticking ETA Countdown Strip */}
      {!isCelebrating && !eta.isTerminal && (
        <div
          className={`mt-3.5 space-y-2 rounded-[14px] border px-3 py-2.5 ${
            eta.isDelayed
              ? "border-amber-500/30 bg-amber-500/[0.06]"
              : "border-emerald-500/20 bg-emerald-500/[0.04]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <Timer
                className={`h-3.5 w-3.5 shrink-0 ${
                  eta.isDelayed
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              />
              <span className="truncate">
                {eta.isDelayed ? t("eta.arrivingShortly") : t(stageHintKey)}
              </span>
            </div>

            {!eta.isDelayed && (
              <div className="flex shrink-0 items-center gap-2">
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11.5px] font-bold text-emerald-700 tabular-nums dark:text-emerald-300" dir="ltr">
                  {eta.formattedCountdown}
                </span>
                <span className="text-[10.5px] font-medium text-[var(--text-muted)] tabular-nums">
                  {t("eta.expectedAt")} {formatClockEta(eta.targetTimestampMs, lang)}
                </span>
              </div>
            )}
          </div>

          <div className="h-1 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
            <motion.div
              className={`h-full rounded-full ${
                eta.isDelayed ? "bg-amber-500" : "bg-emerald-500"
              }`}
              initial={false}
              animate={{ width: `${eta.isDelayed ? 100 : eta.progressPercent}%` }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.01 }
                  : { duration: 0.6, ease: "easeOut" }
              }
            />
          </div>
        </div>
      )}

      {/* Continuous Animated Stepper Rail */}
      <div className="relative mt-4 pt-0.5">
        <div className="pointer-events-none absolute inset-x-[12.5%] top-[9px] h-[2.5px] overflow-hidden rounded-full bg-[var(--border-strong)]/45">
          <motion.div
            className="relative h-full overflow-hidden rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.45)]"
            style={{ insetInlineStart: 0 }}
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 170, damping: 24 }
            }
          >
            {!isCelebrating && !prefersReducedMotion && progressPercent > 0 && (
              <motion.span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                initial={{ x: dir === "rtl" ? "200%" : "-100%" }}
                animate={{ x: dir === "rtl" ? "-100%" : "200%" }}
                transition={{
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 0.8,
                  ease: "easeInOut",
                }}
              />
            )}
          </motion.div>
        </div>

        <div className="relative grid grid-cols-4">
          {STANDARD_STEPS.map((step, idx) => {
            const isPassed = isCelebrating || idx < effectiveIdx;
            const isCurrent = !isCelebrating && idx === effectiveIdx;

            return (
              <div key={step} className="flex flex-col items-center gap-2">
                <div className="relative flex h-5 w-5 items-center justify-center">
                  {isPassed ? (
                    <motion.div
                      initial={prefersReducedMotion ? false : { scale: 0.72 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", stiffness: 420, damping: 22 }}
                      className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_3px_var(--bg-canvas)]"
                    >
                      <AnimatedCheckGlyph className="h-3 w-3" />
                    </motion.div>
                  ) : isCurrent ? (
                    <>
                      {!prefersReducedMotion && (
                        <motion.span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 rounded-full bg-emerald-500/35"
                          animate={{ scale: [1, 1.85], opacity: [0.55, 0] }}
                          transition={{
                            duration: 2.1,
                            repeat: Infinity,
                            ease: "easeOut",
                          }}
                        />
                      )}
                      <div className="relative flex h-5 w-5 items-center justify-center rounded-full border-2 border-emerald-500 bg-[var(--bg-surface)] shadow-[0_0_0_3px_var(--bg-canvas)]">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      </div>
                    </>
                  ) : (
                    <span className="h-2.5 w-2.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-[0_0_0_3px_var(--bg-canvas)]" />
                  )}
                </div>

                <span
                  className={`max-w-full truncate px-0.5 text-center text-[10.5px] leading-tight transition-colors ${
                    isCurrent
                      ? "font-semibold text-emerald-600 dark:text-emerald-400"
                      : isPassed
                      ? "font-medium text-[var(--text-secondary)]"
                      : "text-[var(--text-muted)]/65"
                  }`}
                >
                  {t(`tracker.${step}`)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Neat Completion Flourish before folding into Completed */}
      {(req.photoPath || req.photoDataUrl) && (
        <div className="mt-3 flex items-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-muted)]/70 px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-secondary)]">
            <Camera className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
            <span>{t("tracker.photoAttached")}</span>
          </span>
        </div>
      )}

      <AnimatePresence initial={false}>
        {isCelebrating && (
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-3.5 flex items-center gap-2 border-t border-emerald-500/20 pt-2.5 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                <AnimatedCheckGlyph className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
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
      layout
      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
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
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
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
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-2 border-t border-[var(--border-hairline)]/60 px-3 pb-3 pt-2.5">
              {!isDeclined && (
                <div className="space-y-1.5">
                  <div className="h-1 w-full overflow-hidden rounded-full bg-emerald-500/15">
                    <motion.div
                      className="h-full rounded-full bg-emerald-500/75"
                      initial={prefersReducedMotion ? false : { width: "0%" }}
                      animate={{ width: "100%" }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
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
  const { t } = useLanguage();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [completedOpen, setCompletedOpen] = useState(true);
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
  const hasFinished = finishedRequests.length > 0;

  // Tick ETA countdown every 1s ONLY while at least one request is active
  useEffect(() => {
    if (!hasActive) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasActive]);

  return (
    <section className="surface-card squircle-card overflow-hidden p-4">
      {/* Header Row */}
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasActive ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
              {!prefersReducedMotion && (
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full bg-emerald-500/45"
                  animate={{ scale: [1, 2], opacity: [0.65, 0] }}
                  transition={{ duration: 1.9, repeat: Infinity, ease: "easeOut" }}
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
          <span className="inline-flex items-center rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
            {activeRequests.length} {t("guest.activeCount")}
          </span>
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
                layout
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-between gap-2.5 rounded-[14px] border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
                    <AnimatedCheckGlyph className="h-3.5 w-3.5" />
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

          {/* Active Orders */}
          {hasActive && (
            <div className="space-y-2.5">
              <AnimatePresence mode="popLayout" initial={false}>
                {activeRequests.map((req) => (
                  <ActiveOrderCard
                    key={req.id}
                    req={req}
                    nowMs={nowMs}
                    isCelebrating={celebratingIds.has(req.id)}
                    prefersReducedMotion={prefersReducedMotion}
                  />
                ))}
              </AnimatePresence>
            </div>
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
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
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
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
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
