import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  CookingPot,
  ExternalLink,
  Languages,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { translateSynchronously } from "../../services/translationService";
import { playNotificationChime } from "../../utils/sound";
import type {
  GuestRequest,
  RequestDepartment,
  StaffRole,
} from "../../types/hotel";

interface LiveCommandCenterProps {
  role: StaffRole;
  staffLang: "ar" | "en";
  soundEnabled: boolean;
}

const DEPT_TABS: Array<{ key: RequestDepartment | "all"; ar: string; en: string }> = [
  { key: "all", ar: "الكل", en: "All" },
  { key: "kitchen", ar: "المطبخ والبوفيه / خدمة الغرف", en: "Kitchen, Buffet & Room Service" },
  { key: "housekeeping", ar: "التدبير المنزلي", en: "Housekeeping" },
  { key: "maintenance", ar: "الصيانة", en: "Maintenance" },
  { key: "reception", ar: "الاستقبال", en: "Reception" },
];

function roleToDefaultDept(role: StaffRole): RequestDepartment | "all" {
  if (role === "kitchen") return "kitchen";
  if (role === "housekeeping") return "housekeeping";
  if (role === "maintenance") return "maintenance";
  if (role === "reception") return "reception";
  return "all";
}

function formatElapsed(iso: string): { text: string; minutes: number } {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    text: `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`,
    minutes: mins,
  };
}

export function LiveCommandCenter({
  role,
  staffLang,
  soundEnabled,
}: LiveCommandCenterProps) {
  const { state, updateRequestStatus } = useHotelStore();
  const { loc, t } = useLanguage();
  const isStaffAr = staffLang === "ar";

  const [deptFilter, setDeptFilter] = useState<RequestDepartment | "all">(
    roleToDefaultDept(role)
  );
  const [statusFilter, setStatusFilter] = useState<"active" | "completed" | "all">("active");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [incomingBanner, setIncomingBanner] = useState<string | null>(null);
  const [, setTick] = useState(0);

  const prevCountRef = useRef<number>(state.requests.length);

  useEffect(() => {
    setDeptFilter(roleToDefaultDept(role));
  }, [role]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (state.requests.length > prevCountRef.current) {
      if (soundEnabled) playNotificationChime();
      const newest = state.requests[0];
      if (newest) {
        const deptMeta = DEPT_TABS.find((d) => d.key === newest.department);
        const deptText = deptMeta ? (isStaffAr ? deptMeta.ar : deptMeta.en) : newest.department;
        setIncomingBanner(
          isStaffAr
            ? `طلب جديد — غرفة #${newest.roomNumber} ← ${deptText}: ${loc(newest.title)}`
            : `New Request — Room #${newest.roomNumber} → ${deptText}: ${loc(newest.title)}`
        );
        window.setTimeout(() => setIncomingBanner(null), 4000);
      }
    }
    prevCountRef.current = state.requests.length;
  }, [state.requests.length, state.requests, soundEnabled, isStaffAr, loc]);

  const filteredRequests = useMemo(() => {
    return state.requests.filter((req) => {
      if (deptFilter !== "all" && req.department !== deptFilter) return false;
      const isDone =
        req.status === "completed" ||
        req.status === "approved" ||
        req.status === "declined";
      if (statusFilter === "active" && isDone) return false;
      if (statusFilter === "completed" && !isDone) return false;
      return true;
    });
  }, [state.requests, deptFilter, statusFilter]);

  const getStaffDisplayText = (req: GuestRequest): string => {
    if (req.originalLang === staffLang) return req.originalText;
    if (req.translatedLang === staffLang) return req.translatedText;
    return translateSynchronously(req.originalText, req.originalLang, staffLang).translatedText;
  };

  return (
    <div className="space-y-4">
      {incomingBanner && (
        <div className="surface-elevated flex items-center gap-2.5 rounded-[16px] border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <Bell className="h-4 w-4 shrink-0" />
          <span>{incomingBanner}</span>
        </div>
      )}

      {/* Department Filter + Active/Completed Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {DEPT_TABS.map((tab) => {
            const count = state.requests.filter(
              (r) =>
                (tab.key === "all" || r.department === tab.key) &&
                r.status !== "completed" &&
                r.status !== "approved" &&
                r.status !== "declined"
            ).length;
            const active = deptFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setDeptFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "btn-primary shadow-xs"
                    : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{isStaffAr ? tab.ar : tab.en}</span>
                {count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-current"
                        : "bg-[var(--accent-soft)] text-[var(--text-primary)]"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-full bg-[var(--bg-muted)] p-1">
          {(["active", "completed", "all"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStatusFilter(mode)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                statusFilter === mode
                  ? "btn-primary shadow-xs"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {mode === "active"
                ? isStaffAr
                  ? "النشطة"
                  : "Active"
                : mode === "completed"
                ? isStaffAr
                  ? "المكتملة"
                  : "History"
                : isStaffAr
                ? "الكل"
                : "All"}
            </button>
          ))}
        </div>
      </div>

      {/* Request Cards */}
      {filteredRequests.length === 0 ? (
        <div className="surface-card squircle-card p-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
          <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
            {isStaffAr ? "لا توجد طلبات في هذا القسم حالياً" : "Queue is clear in this department"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {filteredRequests.map((req) => {
            const elapsed = formatElapsed(req.createdAt);
            const isPendingSla =
              req.status === "received" &&
              elapsed.minutes >= state.settings.slaMinutesThreshold;
            const translatedStaffText = getStaffDisplayText(req);
            const isUpsellApproval =
              req.kind === "upsell" && req.status === "received";

            return (
              <article
                key={req.id}
                className={`surface-card squircle-card flex flex-col justify-between p-4 transition ${
                  isPendingSla
                    ? "border-red-500/60 bg-red-500/[0.04]"
                    : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="btn-primary rounded-[10px] px-2.5 py-1 text-xs font-bold">
                        {t("common.room")} #{req.roomNumber}
                      </span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                        {DEPT_TABS.find((d) => d.key === req.department)?.[
                          isStaffAr ? "ar" : "en"
                        ] ?? req.department}
                      </span>
                      {req.amount ? (
                        <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          {req.amount} {state.settings.currency}
                        </span>
                      ) : null}
                    </div>

                    <div
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold ${
                        isPendingSla
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {isPendingSla ? (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      <span>{elapsed.text}</span>
                    </div>
                  </div>

                  {isPendingSla && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-[10px] bg-red-500/12 px-3 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-400">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {t("admin.slaEscalated")} (&gt;{state.settings.slaMinutesThreshold}m)
                      </span>
                    </div>
                  )}

                  <h4 className="mt-3 text-sm font-bold text-[var(--text-primary)]">
                    {loc(req.title)}
                  </h4>

                  {/* Translated Content + Original Guest Text */}
                  <div className="mt-2 space-y-1.5 rounded-[14px] bg-[var(--bg-canvas)]/70 p-3 border border-[var(--border-hairline)]">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-gold)]">
                      <Languages className="h-3.5 w-3.5" />
                      <span>
                        {isStaffAr ? "الترجمة الفورية للموظفين" : "Auto-Translated for Staff"} ({staffLang.toUpperCase()})
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {translatedStaffText}
                    </p>
                    {req.originalText !== translatedStaffText && (
                      <p className="border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-[var(--text-muted)]">
                        {isStaffAr ? "النص الأصلي من النزيل" : "Original"} ({req.originalLang.toUpperCase()}):{" "}
                        {req.originalText}
                      </p>
                    )}
                  </div>

                  {req.photoDataUrl && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        onClick={() => setLightboxPhoto(req.photoDataUrl!)}
                        className="group relative inline-flex items-center gap-2 rounded-[12px] border border-[var(--border-strong)] p-1.5 pe-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                      >
                        <img
                          src={req.photoDataUrl}
                          alt="Maintenance attachment"
                          className="h-10 w-10 rounded-[8px] object-cover"
                        />
                        <span>{isStaffAr ? "عرض صورة البلاغ" : "Inspect Photo"}</span>
                        <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Action Controls */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t(`tracker.${req.status}`)}
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    {isUpsellApproval ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(req.id, "approved")}
                          className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>{isStaffAr ? "موافقة" : "Approve"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateRequestStatus(req.id, "declined")}
                          className="inline-flex items-center gap-1 rounded-[10px] bg-red-600/15 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-600/25 dark:text-red-400"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>{isStaffAr ? "رفض" : "Decline"}</span>
                        </button>
                      </>
                    ) : (
                      <>
                        {req.status === "received" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "in_progress")}
                            className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                          >
                            <CookingPot className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "قبول وتجهيز" : "Accept"}</span>
                          </button>
                        )}
                        {req.status === "in_progress" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "on_the_way")}
                            className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "في الطريق" : "On the Way"}</span>
                          </button>
                        )}
                        {(req.status === "received" ||
                          req.status === "in_progress" ||
                          req.status === "on_the_way") && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "completed")}
                            className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "إكمال" : "Complete"}</span>
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="surface-elevated squircle-lg max-w-lg overflow-hidden p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                <Wrench className="h-4 w-4" />
                <span>{isStaffAr ? "صورة بلاغ الصيانة" : "Maintenance Photo"}</span>
              </span>
              <button
                type="button"
                onClick={() => setLightboxPhoto(null)}
                className="rounded-full p-1.5 hover:bg-[var(--accent-soft)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxPhoto}
              alt="Full size maintenance attachment"
              className="max-h-[70vh] w-full rounded-[14px] object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
