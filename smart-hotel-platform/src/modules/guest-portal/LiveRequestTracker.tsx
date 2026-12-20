import { CheckCircle2, Clock, CookingPot, Truck, XCircle } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { GuestRequest, RequestStatus } from "../../types/hotel";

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

function getStepIndex(status: RequestStatus): number {
  if (status === "approved") return 3;
  if (status === "ready_for_delivery") return 2;
  if (status === "declined") return -1;
  return STANDARD_STEPS.indexOf(status);
}

function formatTimeAgo(iso: string, justNowLabel: string, isAr: boolean): string {
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return justNowLabel;
  return isAr ? `منذ ${mins} د` : `${mins}m`;
}

export function LiveRequestTracker({ requests, limit }: LiveRequestTrackerProps) {
  const { t, loc, lang } = useLanguage();
  const isAr = lang === "ar";
  const visible = limit ? requests.slice(0, limit) : requests;

  return (
    <section className="surface-card squircle-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse-soft" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t("tracker.title")}
          </h3>
        </div>
        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          {requests.length}
        </span>
      </div>

      {requests.length === 0 ? (
        <p className="rounded-[14px] bg-[var(--bg-muted)] p-4 text-center text-xs text-[var(--text-muted)]">
          {t("tracker.empty")}
        </p>
      ) : (
        <div className="space-y-3">
          {visible.map((req) => {
            const currentIdx = getStepIndex(req.status);
            const isDeclined = req.status === "declined";
            const isApproved = req.status === "approved";

            return (
              <div
                key={req.id}
                className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {loc(req.title)}
                      </p>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
                        {t(`dept.${req.department}`)}
                      </span>
                      {req.status === "ready_for_delivery" && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          {t("tracker.ready_for_delivery")}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
                    {formatTimeAgo(req.createdAt, t("common.justNow"), isAr)}
                  </span>
                </div>

                {isDeclined ? (
                  <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                    <XCircle className="h-4 w-4 shrink-0" />
                    <span>{t("tracker.declined")}</span>
                  </div>
                ) : isApproved ? (
                  <div className="mt-3 flex items-center gap-2 rounded-[10px] bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>{t("tracker.approved")}</span>
                  </div>
                ) : (
                  <div className="mt-3.5">
                    <div className="grid grid-cols-4 gap-1.5">
                      {STANDARD_STEPS.map((step, idx) => {
                        const active = idx <= currentIdx;
                        const isCurrent = idx === currentIdx;
                        const StepIcon =
                          idx === 0
                            ? Clock
                            : idx === 1
                            ? CookingPot
                            : idx === 2
                            ? Truck
                            : CheckCircle2;
                        return (
                          <div key={step} className="flex flex-col items-center gap-1.5">
                            <div
                              className={`h-1.5 w-full rounded-full transition-colors ${
                                active ? "bg-emerald-500" : "bg-[var(--border-strong)]"
                              }`}
                            />
                            <div
                              className={`flex items-center gap-1 text-[10px] font-medium ${
                                isCurrent
                                  ? "font-bold text-emerald-600 dark:text-emerald-400"
                                  : active
                                  ? "text-[var(--text-primary)]"
                                  : "text-[var(--text-muted)]"
                              }`}
                            >
                              <StepIcon className="h-3 w-3 shrink-0" />
                              <span className="truncate">{t(`tracker.${step}`)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
