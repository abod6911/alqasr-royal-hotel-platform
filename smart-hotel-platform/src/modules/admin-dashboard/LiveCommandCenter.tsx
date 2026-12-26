import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  Camera,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  ConciergeBell,
  CookingPot,
  ExternalLink,
  Languages,
  Loader2,
  PackageCheck,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import {
  STAFF_ROLE_CONFIG,
  isActiveRequestForRole,
  isDineInBuffetRequest,
  isRequestVisibleToRole,
} from "../../config/staffRoles";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { isRenderablePhotoDataUrl } from "../../services/supabaseStaffHelpers";
import { createSignedMaintenancePhotoUrl } from "../../services/supabaseStaffService";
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
  initialDeptFilter?: RequestDepartment | "all";
  hydrated?: boolean;
}

const DEPT_TABS: Array<{ key: RequestDepartment | "all"; ar: string; en: string }> = [
  { key: "all", ar: "الكل", en: "All" },
  { key: "kitchen", ar: "المطبخ والبوفيه", en: "Kitchen & Buffet" },
  { key: "room_service", ar: "خدمة الغرف", en: "Room Service" },
  { key: "housekeeping", ar: "التدبير المنزلي", en: "Housekeeping" },
  { key: "maintenance", ar: "الصيانة", en: "Maintenance" },
  { key: "reception", ar: "الاستقبال", en: "Reception" },
];

type KitchenFilter = "active" | "handed_off" | "all";
type RoomServiceFilter = "active" | "from_kitchen" | "direct" | "on_the_way" | "completed";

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
  initialDeptFilter = "all",
  hydrated = true,
}: LiveCommandCenterProps) {
  const { state, updateRequestStatus } = useHotelStore();
  const { loc, t } = useLanguage();
  const isStaffAr = staffLang === "ar";
  const roleConfig = STAFF_ROLE_CONFIG[role];
  const isManager = roleConfig.canViewAllDepartments;

  const [deptFilter, setDeptFilter] = useState<RequestDepartment | "all">(initialDeptFilter);
  const [statusFilter, setStatusFilter] = useState<"active" | "completed" | "all">("active");
  const [kitchenFilter, setKitchenFilter] = useState<KitchenFilter>("active");
  const [roomServiceFilter, setRoomServiceFilter] = useState<RoomServiceFilter>("active");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [loadingPhotoId, setLoadingPhotoId] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [incomingBanner, setIncomingBanner] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Strictly scope all requests to the logged-in role
  const roleRequests = useMemo(
    () => state.requests.filter((r) => isRequestVisibleToRole(r, role)),
    [state.requests, role]
  );

  const prevIdsRef = useRef<Set<string>>(new Set(roleRequests.map((r) => r.id)));
  const seededAfterHydrateRef = useRef<boolean>(hydrated);
  const bannerTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isManager && initialDeptFilter) {
      setDeptFilter(initialDeptFilter);
    }
  }, [isManager, initialDeptFilter]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Only chime & notify for NEW requests visible to THIS role (skip initial Supabase hydrate)
  useEffect(() => {
    const currentIds = new Set(roleRequests.map((r) => r.id));
    if (!hydrated) {
      seededAfterHydrateRef.current = false;
      prevIdsRef.current = currentIds;
      return;
    }
    if (!seededAfterHydrateRef.current) {
      seededAfterHydrateRef.current = true;
      prevIdsRef.current = currentIds;
      return;
    }
    let newlyArrived: GuestRequest | undefined;
    for (const req of roleRequests) {
      if (!prevIdsRef.current.has(req.id)) {
        newlyArrived = req;
        break;
      }
    }
    if (newlyArrived) {
      if (soundEnabled) playNotificationChime();
      const deptMeta = DEPT_TABS.find((d) => d.key === newlyArrived!.department);
      const deptText = deptMeta
        ? isStaffAr
          ? deptMeta.ar
          : deptMeta.en
        : newlyArrived.department;
      setIncomingBanner(
        role === "room_service" && newlyArrived.status === "ready_for_delivery"
          ? isStaffAr
            ? `طلب جاهز من المطبخ — غرفة #${newlyArrived.roomNumber}: ${loc(newlyArrived.title)}`
            : `Order Ready at Kitchen — Room #${newlyArrived.roomNumber}: ${loc(newlyArrived.title)}`
          : isStaffAr
          ? `طلب جديد — غرفة #${newlyArrived.roomNumber} ← ${deptText}: ${loc(newlyArrived.title)}`
          : `New Request — Room #${newlyArrived.roomNumber} → ${deptText}: ${loc(newlyArrived.title)}`
      );
      if (bannerTimerRef.current !== null) {
        window.clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = window.setTimeout(() => {
        bannerTimerRef.current = null;
        setIncomingBanner(null);
      }, 4500);
    }
    prevIdsRef.current = currentIds;
  }, [roleRequests, hydrated, soundEnabled, isStaffAr, loc, role]);

  const handleInspectPhoto = async (req: GuestRequest) => {
    setPhotoError(null);
    if (isRenderablePhotoDataUrl(req.photoDataUrl)) {
      setLightboxPhoto(req.photoDataUrl!);
      return;
    }
    if (!req.photoPath) return;
    setLoadingPhotoId(req.id);
    try {
      const signedUrl = await createSignedMaintenancePhotoUrl(req.photoPath);
      setLightboxPhoto(signedUrl);
    } catch {
      setPhotoError(t("staff.photoLoadError"));
    } finally {
      setLoadingPhotoId(null);
    }
  };

  const dndRoomNumbers = useMemo(() => {
    return new Set(
      state.rooms
        .filter((rm) => rm.status === "do_not_disturb")
        .map((rm) => rm.roomNumber)
    );
  }, [state.rooms]);

  const filteredRequests = useMemo(() => {
    return roleRequests.filter((req) => {
      if (role === "kitchen") {
        const isCooking = req.status === "received" || req.status === "in_progress";
        if (kitchenFilter === "active") return isCooking;
        if (kitchenFilter === "handed_off") return !isCooking;
        return true;
      }

      if (role === "room_service") {
        const isDone =
          req.status === "completed" ||
          req.status === "approved" ||
          req.status === "declined";
        if (roomServiceFilter === "active") return !isDone;
        if (roomServiceFilter === "from_kitchen") {
          return req.department === "kitchen" && req.status === "ready_for_delivery";
        }
        if (roomServiceFilter === "direct") {
          return req.department === "room_service" && !isDone;
        }
        if (roomServiceFilter === "on_the_way") {
          return req.status === "on_the_way";
        }
        if (roomServiceFilter === "completed") return isDone;
        return true;
      }

      if (isManager && deptFilter !== "all" && req.department !== deptFilter) {
        return false;
      }
      const isDone =
        req.status === "completed" ||
        req.status === "approved" ||
        req.status === "declined";
      if (statusFilter === "active" && isDone) return false;
      if (statusFilter === "completed" && !isDone) return false;
      return true;
    });
  }, [
    roleRequests,
    role,
    kitchenFilter,
    roomServiceFilter,
    isManager,
    deptFilter,
    statusFilter,
  ]);

  const getStaffDisplayText = (req: GuestRequest): string => {
    if (req.originalLang === staffLang) return req.originalText;
    if (req.translatedLang === staffLang) return req.translatedText;
    return translateSynchronously(req.originalText, req.originalLang, staffLang).translatedText;
  };

  // Role-scoped KPI metrics
  const kitchenStats = useMemo(() => {
    if (role !== "kitchen") return null;
    return {
      newCount: roleRequests.filter((r) => r.status === "received").length,
      preparingCount: roleRequests.filter((r) => r.status === "in_progress").length,
      handedOffCount: roleRequests.filter((r) => r.status === "ready_for_delivery").length,
      outOfStockCount: state.menu.filter((m) => !m.available).length,
    };
  }, [role, roleRequests, state.menu]);

  const roomServiceStats = useMemo(() => {
    if (role !== "room_service") return null;
    return {
      readyCount: roleRequests.filter(
        (r) => r.department === "kitchen" && r.status === "ready_for_delivery"
      ).length,
      directCount: roleRequests.filter(
        (r) =>
          r.department === "room_service" &&
          r.status !== "completed" &&
          r.status !== "approved" &&
          r.status !== "declined"
      ).length,
      onTheWayCount: roleRequests.filter((r) => r.status === "on_the_way").length,
      deliveredCount: roleRequests.filter((r) => r.status === "completed").length,
    };
  }, [role, roleRequests]);

  return (
    <div className="space-y-4">
      {incomingBanner && (
        <div className="surface-elevated flex items-center gap-2.5 rounded-[16px] border-emerald-500/35 bg-emerald-500/12 px-4 py-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <Bell className="h-4 w-4 shrink-0" />
          <span>{incomingBanner}</span>
        </div>
      )}

      {photoError && (
        <div className="surface-elevated flex items-center justify-between gap-2.5 rounded-[16px] border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300">
          <span>{photoError}</span>
          <button
            type="button"
            onClick={() => setPhotoError(null)}
            className="rounded-full p-1 hover:bg-red-500/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Kitchen KPI Strip */}
      {kitchenStats && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "طلبات جديدة" : "New Orders"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {kitchenStats.newCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "قيد التحضير" : "Preparing"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {kitchenStats.preparingCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "محوّل للتوصيل" : "Handed Off"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {kitchenStats.handedOffCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "أصناف نفدت" : "Out of Stock"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
              {kitchenStats.outOfStockCount}
            </p>
          </div>
        </div>
      )}

      {/* Room Service KPI Strip */}
      {roomServiceStats && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "جاهز من المطبخ" : "Ready at Kitchen"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
              {roomServiceStats.readyCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "طلبات مباشرة" : "Direct Requests"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-sky-600 dark:text-sky-400">
              {roomServiceStats.directCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "في الطريق للغرف" : "On the Way"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {roomServiceStats.onTheWayCount}
            </p>
          </div>
          <div className="surface-card squircle-card p-3.5">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">
              {isStaffAr ? "تم التسليم" : "Delivered"}
            </span>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {roomServiceStats.deliveredCount}
            </p>
          </div>
        </div>
      )}

      {/* Filter Bar — Strictly scoped per role */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isManager ? (
          <div className="flex flex-wrap gap-1.5">
            {DEPT_TABS.map((tab) => {
              const count = roleRequests.filter(
                (r) =>
                  (tab.key === "all" || r.department === tab.key) &&
                  isActiveRequestForRole(r, role)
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
        ) : role === "kitchen" ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  key: "active",
                  ar: "جديد وقيد التحضير",
                  en: "Active Cooking",
                },
                {
                  key: "handed_off",
                  ar: "تم التحويل للتوصيل",
                  en: "Handed Off / Done",
                },
                { key: "all", ar: "الكل", en: "All" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setKitchenFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  kitchenFilter === tab.key
                    ? "btn-primary shadow-xs"
                    : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{isStaffAr ? tab.ar : tab.en}</span>
              </button>
            ))}
          </div>
        ) : role === "room_service" ? (
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "active", ar: "الكل النشط", en: "All Active" },
                { key: "from_kitchen", ar: "جاهز من المطبخ", en: "Ready from Kitchen" },
                { key: "direct", ar: "طلبات مباشرة", en: "Direct Requests" },
                { key: "on_the_way", ar: "في الطريق", en: "On the Way" },
                { key: "completed", ar: "المكتملة", en: "Completed" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setRoomServiceFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  roomServiceFilter === tab.key
                    ? "btn-primary shadow-xs"
                    : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{isStaffAr ? tab.ar : tab.en}</span>
              </button>
            ))}
          </div>
        ) : (
          <div />
        )}

        {role !== "kitchen" && role !== "room_service" && (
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
        )}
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
            const isDineIn = isDineInBuffetRequest(req);
            const isFromKitchen =
              role === "room_service" && req.department === "kitchen";
            const isRoomDnd =
              role === "room_service" && dndRoomNumbers.has(req.roomNumber);

            return (
              <article
                key={req.id}
                className={`surface-card squircle-card flex flex-col justify-between p-4 transition ${
                  isPendingSla
                    ? "border-red-500/60 bg-red-500/[0.04]"
                    : req.status === "ready_for_delivery" && role === "room_service"
                    ? "border-amber-500/45 bg-amber-500/[0.04]"
                    : ""
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="btn-primary rounded-[10px] px-2.5 py-1 text-xs font-bold">
                        {t("common.room")} #{req.roomNumber}
                      </span>

                      {role === "room_service" ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isFromKitchen
                              ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                              : "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          }`}
                        >
                          {isFromKitchen ? (
                            <>
                              <ChefHat className="h-3 w-3" />
                              <span>{isStaffAr ? "جاهز من المطبخ" : "From Kitchen Pass"}</span>
                            </>
                          ) : (
                            <>
                              <ConciergeBell className="h-3 w-3" />
                              <span>{isStaffAr ? "طلب خدمة غرف مباشر" : "Direct Room Service"}</span>
                            </>
                          )}
                        </span>
                      ) : (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                          {DEPT_TABS.find((d) => d.key === req.department)?.[
                            isStaffAr ? "ar" : "en"
                          ] ?? req.department}
                        </span>
                      )}

                      {req.amount && roleConfig.showFinancialAmounts ? (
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

                  {isRoomDnd && (
                    <div className="mt-2.5 flex items-center gap-1.5 rounded-[10px] bg-rose-500/12 px-3 py-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                      <BellOff className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {isStaffAr
                          ? "تنبيه: الغرفة مفعّل بها وضع عدم الإزعاج (DND)"
                          : "Notice: Guest has Do Not Disturb (DND) active"}
                      </span>
                    </div>
                  )}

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

                  {/* Structured Order Checklist for Kitchen & Room Service */}
                  {req.items && req.items.length > 0 && (
                    <ul className="mt-2 space-y-1.5 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-muted)]/60 p-3">
                      {req.items.map((line, idx) => (
                        <li
                          key={`${line.itemId}-${idx}`}
                          className="flex flex-col gap-0.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {loc(line.name)}
                            </span>
                            <span className="shrink-0 rounded-full bg-[var(--bg-surface)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-primary)]">
                              ×{line.quantity}
                            </span>
                          </div>
                          {line.notes && (
                            <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                              {isStaffAr ? "ملاحظة:" : "Note:"} {line.notes}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}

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

                  {(isRenderablePhotoDataUrl(req.photoDataUrl) || Boolean(req.photoPath)) && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        disabled={loadingPhotoId === req.id}
                        onClick={() => void handleInspectPhoto(req)}
                        className="group relative inline-flex items-center gap-2 rounded-[12px] border border-[var(--border-strong)] p-1.5 pe-3 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--accent-soft)] disabled:opacity-60"
                      >
                        {isRenderablePhotoDataUrl(req.photoDataUrl) ? (
                          <img
                            src={req.photoDataUrl}
                            alt="Maintenance attachment"
                            className="h-10 w-10 rounded-[8px] object-cover"
                          />
                        ) : (
                          <span className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                            {loadingPhotoId === req.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Camera className="h-4 w-4" />
                            )}
                          </span>
                        )}
                        <span>
                          {loadingPhotoId === req.id
                            ? t("staff.loadingPhoto")
                            : t("staff.inspectPhoto")}
                        </span>
                        <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Role-Specific Workflow Controls */}
                <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                  <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                    {t(`tracker.${req.status}`)}
                  </span>

                  <div className="flex flex-wrap gap-1.5">
                    {role === "kitchen" ? (
                      <>
                        {req.status === "received" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "in_progress")}
                            className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                          >
                            <CookingPot className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "بدء التحضير" : "Start Preparing"}</span>
                          </button>
                        )}
                        {req.status === "in_progress" && (
                          isDineIn ? (
                            <button
                              type="button"
                              onClick={() => updateRequestStatus(req.id, "completed")}
                              className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>{isStaffAr ? "تأكيد وإكمال" : "Confirm & Complete"}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                updateRequestStatus(req.id, "ready_for_delivery")
                              }
                              className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                            >
                              <PackageCheck className="h-3.5 w-3.5" />
                              <span>
                                {isStaffAr
                                  ? "جاهز — تحويل لخدمة الغرف"
                                  : "Ready — Send to Room Service"}
                              </span>
                            </button>
                          )
                        )}
                        {req.status === "ready_for_delivery" && (
                          <span className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            <span>
                              {isStaffAr
                                ? "تم التحويل لخدمة الغرف ✓"
                                : "Handed to Room Service ✓"}
                            </span>
                          </span>
                        )}
                      </>
                    ) : role === "room_service" ? (
                      <>
                        {req.status === "ready_for_delivery" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "on_the_way")}
                            className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>
                              {isStaffAr
                                ? "استلام والانطلاق للغرفة"
                                : "Pick Up & Deliver"}
                            </span>
                          </button>
                        )}
                        {req.status === "received" && (
                          <>
                            <button
                              type="button"
                              onClick={() => updateRequestStatus(req.id, "in_progress")}
                              className="rounded-[10px] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:opacity-80"
                            >
                              <span>{isStaffAr ? "قبول الطلب" : "Accept"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => updateRequestStatus(req.id, "on_the_way")}
                              className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              <span>{isStaffAr ? "انطلاق للتوصيل" : "On the Way"}</span>
                            </button>
                          </>
                        )}
                        {req.status === "in_progress" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "on_the_way")}
                            className="btn-primary inline-flex items-center gap-1 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "في الطريق للغرفة" : "On the Way"}</span>
                          </button>
                        )}
                        {req.status === "on_the_way" && (
                          <button
                            type="button"
                            onClick={() => updateRequestStatus(req.id, "completed")}
                            className="inline-flex items-center gap-1 rounded-[10px] bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>{isStaffAr ? "تم التسليم للغرفة" : "Delivered"}</span>
                          </button>
                        )}
                      </>
                    ) : isUpsellApproval ? (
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
                        {(req.status === "in_progress" ||
                          req.status === "ready_for_delivery") && (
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
                          req.status === "ready_for_delivery" ||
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
