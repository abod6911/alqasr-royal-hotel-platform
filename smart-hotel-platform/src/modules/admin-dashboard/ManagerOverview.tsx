import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BedDouble,
  Bell,
  Check,
  ChefHat,
  Coffee,
  ConciergeBell,
  Copy,
  DollarSign,
  ExternalLink,
  KeyRound,
  QrCode,
  Sparkles,
  Wrench,
} from "lucide-react";
import { STAFF_ROLE_CONFIG, type AdminTab } from "../../config/staffRoles";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import type { RequestDepartment, StaffRole } from "../../types/hotel";

interface ManagerOverviewProps {
  onNavigateTab: (tab: AdminTab, deptFilter?: RequestDepartment | "all") => void;
}

const DEPT_LIST: Array<{
  role: StaffRole;
  dept: RequestDepartment;
  icon: typeof ChefHat;
}> = [
  { role: "kitchen", dept: "kitchen", icon: ChefHat },
  { role: "room_service", dept: "room_service", icon: ConciergeBell },
  { role: "reception", dept: "reception", icon: Bell },
  { role: "housekeeping", dept: "housekeeping", icon: Sparkles },
  { role: "maintenance", dept: "maintenance", icon: Wrench },
];

export function ManagerOverview({ onNavigateTab }: ManagerOverviewProps) {
  const { state } = useHotelStore();
  const { lang, loc } = useLanguage();
  const isAr = lang === "ar";
  const [copiedRole, setCopiedRole] = useState<StaffRole | null>(null);

  const metrics = useMemo(() => {
    const totalRooms = state.rooms.length;
    const occupiedRooms = state.rooms.filter((r) => r.status === "occupied").length;
    const occupancyPct = totalRooms ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const activeRequests = state.requests.filter(
      (r) =>
        r.status !== "completed" &&
        r.status !== "approved" &&
        r.status !== "declined"
    );

    const slaBreached = activeRequests.filter((r) => {
      const mins = Math.floor((Date.now() - new Date(r.createdAt).getTime()) / 60_000);
      return r.status === "received" && mins >= state.settings.slaMinutesThreshold;
    }).length;

    const revenue = state.requests
      .filter(
        (r) =>
          (r.kind === "room_service" || r.kind === "upsell") &&
          r.status !== "declined"
      )
      .reduce((sum, r) => sum + (r.amount ?? 0), 0);

    const inStockCount = state.menu.filter((m) => m.available).length;
    const needsCleaning = state.rooms.filter((r) => r.status === "needs_cleaning").length;
    const underMaint = state.rooms.filter((r) => r.status === "under_maintenance").length;
    const pendingPay = state.rooms.filter((r) => r.status === "pending_payment").length;

    return {
      totalRooms,
      occupiedRooms,
      occupancyPct,
      activeRequests,
      slaBreached,
      revenue,
      inStockCount,
      totalMenu: state.menu.length,
      needsCleaning,
      underMaint,
      pendingPay,
    };
  }, [state]);

  const handleCopyPortal = async (role: StaffRole) => {
    const route = STAFF_ROLE_CONFIG[role].route;
    const url = typeof window !== "undefined" ? `${window.location.origin}${route}` : route;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Ignore fallback
    }
    setCopiedRole(role);
    window.setTimeout(() => setCopiedRole((curr) => (curr === role ? null : curr)), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Executive Welcome Banner */}
      <section className="surface-card squircle-lg flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>{isAr ? "النظام يعمل مباشرة" : "Live Operations"}</span>
            </span>
            <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
              {metrics.totalRooms} {isAr ? "غرفة" : "Rooms"}
            </span>
          </div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {loc(state.settings.hotelName)}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {isAr
              ? "نظرة تنفيذية سريعة على الغرف والأقسام المستقلة ورموز QR"
              : "Executive snapshot of rooms, isolated departments & QR print tools"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab("qr_studio")}
            className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold"
          >
            <QrCode className="h-4 w-4" />
            <span>{isAr ? "مركز QR والطباعة" : "QR Print Studio"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("requests", "all")}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            <Bell className="h-4 w-4" />
            <span>{isAr ? "كل الطلبات" : "All Requests"}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab("cms")}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            <KeyRound className="h-4 w-4" />
            <span>{isAr ? "رموز الأقسام" : "Staff PINs"}</span>
          </button>
        </div>
      </section>

      {/* 4 Executive KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "الإشغال الحالي" : "Occupancy"}
            </span>
            <BedDouble className="h-4 w-4 text-sky-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.occupancyPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {metrics.occupiedRooms} / {metrics.totalRooms} {isAr ? "غرفة مشغولة" : "occupied"}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "الطلبات النشطة" : "Active Requests"}
            </span>
            {metrics.slaBreached > 0 ? (
              <AlertTriangle className="h-4 w-4 text-red-500" />
            ) : (
              <Bell className="h-4 w-4 text-emerald-500" />
            )}
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.activeRequests.length}
          </p>
          <p
            className={`mt-0.5 text-[11px] font-semibold ${
              metrics.slaBreached > 0 ? "text-red-500" : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {metrics.slaBreached > 0
              ? isAr
                ? `${metrics.slaBreached} تجاوزت SLA`
                : `${metrics.slaBreached} SLA escalated`
              : isAr
              ? "ضمن الوقت المحدد"
              : "All within SLA"}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "إيرادات الخدمات" : "Service Revenue"}
            </span>
            <DollarSign className="h-4 w-4 text-[var(--accent-gold)]" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.revenue.toLocaleString()} {state.settings.currency}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {isAr ? "خدمة الغرف والترقيات" : "Dining & upsells"}
          </p>
        </div>

        <div className="surface-card squircle-card p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              {isAr ? "المطبخ والبوفيه" : "Kitchen & Buffet"}
            </span>
            <Coffee className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
            {metrics.inStockCount}/{metrics.totalMenu}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {state.settings.buffetAvailable
              ? isAr
                ? "البوفيه مفتوح"
                : "Buffet open"
              : isAr
              ? "البوفيه موقوف"
              : "Buffet paused"}
          </p>
        </div>
      </div>

      {/* Isolated Department Portals Health Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {isAr ? "حالة الأقسام المستقلة وروابطها" : "Isolated Department Portals"}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab("cms")}
            className="text-xs font-bold text-[var(--accent-gold)] hover:underline"
          >
            {isAr ? "تعديل الرموز السرية ←" : "Manage PINs →"}
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {DEPT_LIST.map(({ role, dept, icon: Icon }) => {
            const cfg = STAFF_ROLE_CONFIG[role];
            const activeCount = state.requests.filter((r) => {
              if (role === "kitchen") {
                return r.department === "kitchen" && (r.status === "received" || r.status === "in_progress");
              }
              if (role === "room_service") {
                const isReadyKitchen = r.department === "kitchen" && r.status === "ready_for_delivery";
                const isDirect =
                  r.department === "room_service" &&
                  r.status !== "completed" &&
                  r.status !== "approved" &&
                  r.status !== "declined";
                return isReadyKitchen || isDirect;
              }
              return (
                r.department === dept &&
                r.status !== "completed" &&
                r.status !== "approved" &&
                r.status !== "declined"
              );
            }).length;

            const isCopied = copiedRole === role;

            return (
              <div
                key={role}
                className="surface-card squircle-card flex flex-col justify-between gap-3 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-[12px] ${cfg.badgeBgClass} ${cfg.accentTextClass}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-bold ${
                      activeCount > 0
                        ? "bg-red-500/12 text-red-600 dark:text-red-400"
                        : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {activeCount}
                  </span>
                </div>

                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? cfg.ar : cfg.en}
                  </h4>
                  <p className="font-mono text-[11px] text-[var(--text-muted)]" dir="ltr">
                    {cfg.route}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateTab("requests", dept)}
                    className="btn-primary inline-flex flex-1 items-center justify-center gap-1 rounded-[10px] py-1.5 text-[11px] font-bold"
                  >
                    <span>{isAr ? "الطلبات" : "Queue"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyPortal(role)}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                    title={isAr ? "نسخ الرابط" : "Copy link"}
                  >
                    {isCopied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  </button>
                  <a
                    href={cfg.route}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-surface)]"
                    title={isAr ? "فتح البوابة" : "Open portal"}
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-Column Attention Strip */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card squircle-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "أحدث الطلبات النشطة" : "Latest Active Requests"}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("requests", "all")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-gold)]"
            >
              <span>{isAr ? "عرض الكل" : "View all"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {metrics.activeRequests.length === 0 ? (
            <p className="rounded-[12px] bg-[var(--bg-muted)] p-4 text-center text-xs text-[var(--text-muted)]">
              {isAr ? "لا توجد طلبات نشطة حالياً" : "No active requests right now"}
            </p>
          ) : (
            <div className="space-y-2">
              {metrics.activeRequests.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between gap-2 rounded-[12px] bg-[var(--bg-canvas)]/80 px-3 py-2.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="shrink-0 rounded-[8px] bg-[var(--accent-soft)] px-2 py-0.5 font-mono font-bold text-[var(--text-primary)]">
                      #{req.roomNumber}
                    </span>
                    <span className="truncate font-semibold text-[var(--text-primary)]">
                      {loc(req.title)}
                    </span>
                  </div>
                  <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
                    {isAr
                      ? STAFF_ROLE_CONFIG[req.department].ar
                      : STAFF_ROLE_CONFIG[req.department].en}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card squircle-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "حالة الغرف السريعة" : "Room Readiness Snapshot"}
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab("rooms")}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-gold)]"
            >
              <span>{isAr ? "إدارة الغرف" : "Room grid"}</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-[14px] bg-orange-500/10 p-3 text-center">
              <p className="text-xl font-bold tabular-nums text-orange-600 dark:text-orange-400">
                {metrics.needsCleaning}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                {isAr ? "تحتاج تنظيف" : "Cleaning"}
              </p>
            </div>
            <div className="rounded-[14px] bg-zinc-500/12 p-3 text-center">
              <p className="text-xl font-bold tabular-nums text-[var(--text-primary)]">
                {metrics.underMaint}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                {isAr ? "تحت الصيانة" : "Maint."}
              </p>
            </div>
            <div className="rounded-[14px] bg-amber-500/12 p-3 text-center">
              <p className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
                {metrics.pendingPay}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                {isAr ? "بانتظار دفع" : "Pending"}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
