import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BarChart3,
  BedDouble,
  Bell,
  ChefHat,
  ConciergeBell,
  Globe,
  Info,
  KeyRound,
  Languages,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  PackageX,
  QrCode,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from "lucide-react";
import {
  isAudioUnlocked,
  playNotificationChime,
  unlockNotificationAudio,
} from "../../utils/sound";
import { StaffAuthGate } from "../../components/StaffAuthGate";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
import {
  STAFF_ROLE_CONFIG,
  STAFF_ROLE_ORDER,
  isActiveRequestForRole,
  isRequestVisibleToRole,
  type AdminTab,
} from "../../config/staffRoles";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  checkAuthLockout,
  clearAuthFailures,
  clearTimedSession,
  createTimedSession,
  getRoleAuthScope,
  hasValidSession,
  recordAuthFailure,
  verifyPasscodeHash,
} from "../../services/securityService";
import {
  fetchActiveStaffMembership,
  getCurrentStaffAuthUser,
  signOutStaff,
  subscribeToStaffAuthChanges,
} from "../../services/supabaseAuthService";
import { subscribeToHotelRealtime } from "../../services/supabaseRealtime";
import {
  canRoleAccessPortal,
  type StaffMembership,
} from "../../services/supabaseStaffHelpers";
import { fetchStaffOperationalData } from "../../services/supabaseStaffService";
import type { RequestDepartment, StaffRole } from "../../types/hotel";
import { AnalyticsView } from "./AnalyticsView";
import { CmsManager } from "./CmsManager";
import { KitchenStockManager } from "./KitchenStockManager";
import { LiveCommandCenter } from "./LiveCommandCenter";
import { ManagerOverview } from "./ManagerOverview";
import { QrCodeStudio } from "./QrCodeStudio";
import { RoomStatusGrid } from "./RoomStatusGrid";
import { WebsiteModuleTab } from "./WebsiteModuleTab";

interface AdminDashboardPageProps {
  lockedRole?: StaffRole;
}

const ROLE_ICONS: Record<StaffRole, typeof ShieldCheck> = {
  manager: ShieldCheck,
  kitchen: ChefHat,
  room_service: ConciergeBell,
  reception: Bell,
  housekeeping: Sparkles,
  maintenance: Wrench,
};

export function AdminDashboardPage({ lockedRole }: AdminDashboardPageProps) {
  const {
    state,
    dataMode,
    isSandboxDemo,
    hotelId,
    catalogLoading,
    catalogError,
    retryCatalogLoad,
    realtimeStatus,
    setRealtimeStatus,
    setActiveStaffRole,
    staffMutationError,
    clearStaffMutationError,
    hydrateStaffOperationalState,
    clearStaffOperationalState,
    applyRealtimeRequestChange,
    applyRealtimeRoomChange,
    applyRealtimeStaySessionChange,
  } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { isEnabled } = useFeatureFlags();
  const { lang, setLang, t, loc } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const targetPortal: StaffRole = lockedRole ?? "manager";

  // Supabase Auth state (used strictly when dataMode === "supabase")
  const [authChecking, setAuthChecking] = useState<boolean>(isSupabaseMode);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authUserEmail, setAuthUserEmail] = useState<string | undefined>(undefined);
  const [membership, setMembership] = useState<StaffMembership | null>(null);
  const [opsHydrated, setOpsHydrated] = useState<boolean>(!isSupabaseMode);

  // Local Demo PIN state (used strictly when dataMode === "local")
  const authScope = getRoleAuthScope(targetPortal);
  const [selectedLoginRole, setSelectedLoginRole] = useState<StaffRole>(targetPortal);
  const [localAuthed, setLocalAuthed] = useState(() =>
    !isSupabaseMode && hasValidSession(authScope)
  );
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const activeRole: StaffRole = useMemo(() => {
    if (lockedRole) return lockedRole;
    if (isSupabaseMode && membership) {
      return membership.role === "super_admin" ? "manager" : membership.role;
    }
    return "manager";
  }, [lockedRole, isSupabaseMode, membership]);

  const roleConfig = STAFF_ROLE_CONFIG[activeRole];
  const RoleIcon = ROLE_ICONS[activeRole];

  const [activeTab, setActiveTab] = useState<AdminTab>(roleConfig.allowedTabs[0]);
  const [managerDeptFocus, setManagerDeptFocus] = useState<RequestDepartment | "all">("all");
  const [staffLang, setStaffLang] = useState<"ar" | "en">(isAr ? "ar" : "en");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [audioReady, setAudioReady] = useState(() => isAudioUnlocked());
  const [incomingAlert, setIncomingAlert] = useState<{
    id: string;
    message: string;
    roomNumber: string;
  } | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const prevReqIdsRef = useRef<Set<string>>(new Set());
  const alertSeededRef = useRef<boolean>(false);
  const alertTimerRef = useRef<number | null>(null);

  const resolveSupabaseUser = useCallback(
    async (userId: string | null, email?: string) => {
      if (!isSupabaseMode) return;
      if (!userId) {
        setAuthUserId(null);
        setAuthUserEmail(undefined);
        setMembership(null);
        setOpsHydrated(false);
        clearStaffOperationalState();
        setAuthChecking(false);
        return;
      }
      setAuthChecking(true);
      setAuthUserId(userId);
      setAuthUserEmail(email);
      try {
        const activeMembership = await fetchActiveStaffMembership(
          userId,
          hotelId,
          email
        );
        setMembership(activeMembership);
        setActiveStaffRole(activeMembership?.role ?? null);
      } catch {
        setMembership(null);
        setActiveStaffRole(null);
      } finally {
        setAuthChecking(false);
      }
    },
    [isSupabaseMode, hotelId, clearStaffOperationalState, setActiveStaffRole]
  );

  useEffect(() => {
    if (!isSupabaseMode) return;
    let active = true;

    void getCurrentStaffAuthUser().then((user) => {
      if (!active) return;
      void resolveSupabaseUser(user?.id ?? null, user?.email);
    });

    const unsub = subscribeToStaffAuthChanges((user) => {
      if (!active) return;
      void resolveSupabaseUser(user?.id ?? null, user?.email);
    });

    return () => {
      active = false;
      unsub();
    };
  }, [isSupabaseMode, resolveSupabaseUser]);

  const supabaseAuthorized = Boolean(
    isSupabaseMode &&
      authUserId &&
      membership &&
      canRoleAccessPortal(membership.role, targetPortal)
  );

  const authed = isSandboxDemo
    ? true
    : isSupabaseMode
    ? supabaseAuthorized
    : localAuthed;

  // Hydrate operational tables + open single hotel-scoped Realtime channel
  useEffect(() => {
    if (!isSupabaseMode || !supabaseAuthorized || !hotelId || !membership) {
      return;
    }

    let cancelled = false;
    setOpsHydrated(false);

    const loadOps = async () => {
      try {
        const data = await fetchStaffOperationalData(hotelId, membership.role);
        if (!cancelled) {
          hydrateStaffOperationalState(data);
          setOpsHydrated(true);
        }
      } catch (err) {
        if (!cancelled) {
          console.warn("Staff operational hydrate failed:", err);
          setOpsHydrated(true);
        }
      }
    };

    void loadOps();

    const unsubscribeRealtime = subscribeToHotelRealtime({
      hotelId,
      role: membership.role,
      onRequestChange: applyRealtimeRequestChange,
      onRoomChange: applyRealtimeRoomChange,
      onStaySessionChange: applyRealtimeStaySessionChange,
      onStatusChange: setRealtimeStatus,
      onResyncNeeded: () => {
        void loadOps();
      },
    });

    return () => {
      cancelled = true;
      unsubscribeRealtime();
    };
  }, [
    isSupabaseMode,
    supabaseAuthorized,
    hotelId,
    membership,
    hydrateStaffOperationalState,
    applyRealtimeRequestChange,
    applyRealtimeRoomChange,
    applyRealtimeStaySessionChange,
    setRealtimeStatus,
  ]);

  const visibleRequests = useMemo(
    () => state.requests.filter((r) => isRequestVisibleToRole(r, activeRole)),
    [state.requests, activeRole]
  );

  const pendingCount = useMemo(
    () => visibleRequests.filter((r) => isActiveRequestForRole(r, activeRole)).length,
    [visibleRequests, activeRole]
  );

  const readyCount = useMemo(
    () => visibleRequests.filter((r) => r.status === "ready_for_delivery").length,
    [visibleRequests]
  );

  const completedCount = useMemo(
    () =>
      visibleRequests.filter(
        (r) => r.status === "completed" || r.status === "approved"
      ).length,
    [visibleRequests]
  );

  // Portal-wide incoming-order alert + audio chime across ALL tabs (not only LiveCommandCenter)
  useEffect(() => {
    const currentIds = new Set(visibleRequests.map((r) => r.id));
    if (!authed || !opsHydrated) {
      alertSeededRef.current = false;
      prevReqIdsRef.current = currentIds;
      return;
    }
    if (!alertSeededRef.current) {
      alertSeededRef.current = true;
      prevReqIdsRef.current = currentIds;
      return;
    }

    const newlyArrived = visibleRequests.find((r) => !prevReqIdsRef.current.has(r.id));
    if (newlyArrived) {
      if (soundEnabled) {
        const played = playNotificationChime();
        if (played && !audioReady) setAudioReady(true);
      }
      const isReadyHandoff =
        activeRole === "room_service" && newlyArrived.status === "ready_for_delivery";
      const header = isReadyHandoff
        ? t("staff.readyDeliveryAlert").replace("{room}", newlyArrived.roomNumber)
        : t("staff.newOrderAlert").replace("{room}", newlyArrived.roomNumber);

      setIncomingAlert({
        id: newlyArrived.id,
        roomNumber: newlyArrived.roomNumber,
        message: `${header}: ${loc(newlyArrived.title)}`,
      });
      if (alertTimerRef.current !== null) {
        window.clearTimeout(alertTimerRef.current);
      }
      alertTimerRef.current = window.setTimeout(() => {
        alertTimerRef.current = null;
        setIncomingAlert(null);
      }, 6500);
    }

    prevReqIdsRef.current = currentIds;
  }, [visibleRequests, authed, opsHydrated, soundEnabled, audioReady, activeRole, loc, t]);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current !== null) {
        window.clearTimeout(alertTimerRef.current);
      }
    };
  }, []);

  const handleSoundButtonClick = async () => {
    if (!soundEnabled) {
      setSoundEnabled(true);
      const ok = await unlockNotificationAudio(true);
      setAudioReady(ok);
      return;
    }
    if (!audioReady) {
      const ok = await unlockNotificationAudio(true);
      setAudioReady(ok);
      return;
    }
    setSoundEnabled(false);
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRole: StaffRole = lockedRole ?? selectedLoginRole;
    const targetScope = getRoleAuthScope(targetRole);
    const targetConfig = STAFF_ROLE_CONFIG[targetRole];

    const lock = checkAuthLockout(targetScope);
    if (lock.locked) {
      setAuthError(
        t("security.lockedOut").replace("{s}", String(lock.remainingSeconds))
      );
      return;
    }

    const expectedHash =
      state.settings.rolePasscodeHashes?.[targetRole] ??
      state.settings.staffPasscodeHash;
    const ok = await verifyPasscodeHash(pinInput, expectedHash);

    if (ok) {
      clearAuthFailures(targetScope);
      createTimedSession(targetScope);
      setAuthError("");
      setPinInput("");

      if (!lockedRole && targetRole !== "manager") {
        navigate(targetConfig.route, { replace: true });
        return;
      }
      setLocalAuthed(true);
    } else {
      const fail = recordAuthFailure(targetScope);
      setAuthError(
        fail.locked
          ? t("security.lockedOut").replace("{s}", String(fail.remainingSeconds))
          : isAr
          ? `رمز غير صحيح (متبقي ${fail.remainingAttempts} محاولات)`
          : `Incorrect PIN (${fail.remainingAttempts} attempts left)`
      );
    }
  };

  const handleSignOut = () => {
    if (isSandboxDemo) {
      navigate("/demo");
      return;
    }
    if (isSupabaseMode) {
      void signOutStaff().finally(() => {
        setAuthUserId(null);
        setAuthUserEmail(undefined);
        setMembership(null);
        setOpsHydrated(false);
        clearStaffOperationalState();
      });
      return;
    }
    clearTimedSession(authScope);
    setLocalAuthed(false);
    setPinInput("");
    setAuthError("");
  };

  // Supabase Mode: Catalog loading/error guard + Email/Password Supabase Auth gate
  if (isSupabaseMode) {
    if (catalogLoading) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
          <div className="surface-card squircle-lg flex w-full max-w-sm flex-col items-center gap-3 p-8 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--accent-gold)]" />
            <p className="text-xs font-semibold text-[var(--text-secondary)]">
              {t("supabase.loadingCatalog")}
            </p>
          </div>
        </div>
      );
    }

    if (catalogError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
          <div className="surface-card squircle-lg w-full max-w-md space-y-4 p-6 text-center sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-red-500/15 text-red-500">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-bold text-[var(--text-primary)]">
              {t("supabase.catalogErrorTitle")}
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("supabase.catalogErrorDesc")}
            </p>
            <button
              type="button"
              onClick={retryCatalogLoad}
              className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] py-3 text-xs font-bold"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{t("supabase.retry")}</span>
            </button>
          </div>
        </div>
      );
    }

    if (!authed) {
      const targetConfig = STAFF_ROLE_CONFIG[targetPortal];
      return (
        <StaffAuthGate
          targetPortal={targetPortal}
          title={
            lockedRole
              ? isAr
                ? `بوابة ${targetConfig.ar}`
                : `${targetConfig.en} Portal`
              : isAr
              ? "تسجيل دخول الموظفين والإدارة"
              : "Staff & Management Sign In"
          }
          subtitle={isAr ? targetConfig.subtitleAr : targetConfig.subtitleEn}
          logoText={state.settings.logoText}
          hotelName={loc(state.settings.hotelName)}
          checking={authChecking}
          membership={membership}
          hasAuthUser={Boolean(authUserId)}
          onAuthenticated={() => {
            void getCurrentStaffAuthUser().then((user) => {
              void resolveSupabaseUser(user?.id ?? null, user?.email);
            });
          }}
          onSignedOut={() => {
            setAuthUserId(null);
            setAuthUserEmail(undefined);
            setMembership(null);
            clearStaffOperationalState();
          }}
        />
      );
    }
  }

  // Strict Local Demo Authentication Gate (only allowed in DEV when dataMode === "local")
  if (!isSandboxDemo && !isSupabaseMode && !import.meta.env?.DEV) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg w-full max-w-md space-y-3 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-red-500/15 text-red-500">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            {isAr ? "إعدادات الخادم غير مكتملة" : "Backend Configuration Required"}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {isAr
              ? "وضع التجربة المحلي معطّل في بيئة الإنتاج. يرجى ضبط متغيرات Supabase البيئية قبل تشغيل لوحة الإدارة."
              : "Local demo passcode mode is disabled in production builds. Configure Supabase environment variables to enable staff authentication."}
          </p>
        </div>
      </div>
    );
  }

  if (!isSupabaseMode && !authed) {
    const loginRole: StaffRole = lockedRole ?? selectedLoginRole;
    const loginConfig = STAFF_ROLE_CONFIG[loginRole];
    const LoginIcon = ROLE_ICONS[loginRole];
    const showDemoHint = isEnabled("enableDemoBar");

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4 pb-28">
        <div
          className={`surface-card squircle-lg w-full p-6 sm:p-8 ${
            lockedRole ? "max-w-md" : "max-w-xl"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[16px] ${loginConfig.badgeBgClass} ${loginConfig.accentTextClass}`}
              >
                <LoginIcon className="h-6 w-6" />
              </div>
              <div>
                <span className="font-editorial text-sm font-bold tracking-wider text-[var(--accent-gold)]">
                  {state.settings.logoText}
                </span>
                <p className="text-[11px] font-medium text-[var(--text-muted)]">
                  {loc(state.settings.hotelName)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggleButton compact />
              <button
                type="button"
                onClick={() => setLang(isAr ? "en" : "ar")}
                className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-bold"
              >
                {isAr ? "EN" : "AR"}
              </button>
            </div>
          </div>

          <h1 className="mt-5 text-xl font-bold text-[var(--text-primary)]">
            {lockedRole
              ? isAr
                ? `بوابة ${loginConfig.ar}`
                : `${loginConfig.en} Portal`
              : isAr
              ? "تسجيل دخول الموظفين والإدارة"
              : "Staff & Management Sign In"}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
            {isAr ? loginConfig.subtitleAr : loginConfig.subtitleEn}
          </p>

          {lockedRole && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-muted)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)]">
              <Lock className="h-3 w-3 text-[var(--accent-gold)]" />
              <span>
                {isAr
                  ? "وصول مستقل ومعزول لهذا القسم فقط"
                  : "Standalone isolated department portal"}
              </span>
            </div>
          )}

          {!lockedRole && (
            <div className="mt-5">
              <p className="mb-2 text-[11px] font-bold text-[var(--text-secondary)]">
                {isAr ? "اختر القسم ثم أدخل الرمز الخاص به" : "Select your department & enter its PIN"}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {STAFF_ROLE_ORDER.map((roleKey) => {
                  const cfg = STAFF_ROLE_CONFIG[roleKey];
                  const Icon = ROLE_ICONS[roleKey];
                  const selected = selectedLoginRole === roleKey;
                  return (
                    <button
                      key={roleKey}
                      type="button"
                      onClick={() => {
                        setSelectedLoginRole(roleKey);
                        setAuthError("");
                      }}
                      className={`btn-tactile flex flex-col items-start gap-2 rounded-[14px] border p-3 text-start transition ${
                        selected
                          ? "border-[var(--accent-primary)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent-primary)]"
                          : "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/60 hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div
                        className={`flex h-8 w-8 items-center justify-center rounded-[10px] ${cfg.badgeBgClass} ${cfg.accentTextClass}`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="text-xs font-bold leading-snug text-[var(--text-primary)]">
                        {isAr ? cfg.ar : cfg.en}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleStaffLogin} className="mt-5 space-y-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? `رمز الدخول الخاص بـ ${loginConfig.ar}`
                    : `${loginConfig.en} Passcode`}
                </span>
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                autoFocus
                className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-center font-mono text-xl tracking-[0.4em] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {showDemoHint && (
              <p className="text-center text-[11px] text-[var(--text-muted)]">
                {isAr
                  ? `رمز التجربة لهذا القسم: ${loginConfig.demoPin}`
                  : `Demo PIN for this department: ${loginConfig.demoPin}`}
              </p>
            )}

            {authError && (
              <p className="rounded-[12px] bg-red-500/12 px-3 py-2 text-center text-xs font-semibold text-red-500">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="btn-primary w-full rounded-[14px] py-3 text-sm font-bold"
            >
              {isAr ? `دخول بوابة ${loginConfig.ar}` : `Enter ${loginConfig.en}`}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const outOfStockCount = state.menu.filter((m) => !m.available).length;
  const websiteUnlocked = isEnabled("enablePublicBookingWebsite");

  const requestsTabLabel =
    activeRole === "kitchen"
      ? isAr
        ? "طلبات المطبخ الحية"
        : "Kitchen Queue"
      : activeRole === "room_service"
      ? isAr
        ? "طلبات خدمة الغرف والتوصيل"
        : "Room Service Queue"
      : activeRole === "housekeeping"
      ? isAr
        ? "طلبات التدبير المنزلي"
        : "Housekeeping Queue"
      : activeRole === "maintenance"
      ? isAr
        ? "بلاغات الصيانة"
        : "Maintenance Tickets"
      : activeRole === "reception"
      ? isAr
        ? "طلبات الاستقبال"
        : "Reception Queue"
      : t("admin.tabRequests");

  const stockTabLabel =
    activeRole === "kitchen"
      ? isAr
        ? "مخزون المطبخ والبوفيه"
        : "Kitchen & Buffet Stock"
      : t("admin.tabKitchenStock");

  const allNavItems: Array<{
    id: AdminTab;
    icon: typeof Bell;
    label: string;
    badge?: number | "locked";
  }> = [
    {
      id: "overview",
      icon: LayoutDashboard,
      label: t("admin.tabOverview"),
    },
    {
      id: "requests",
      icon: activeRole === "kitchen" ? ChefHat : activeRole === "room_service" ? ConciergeBell : Bell,
      label: requestsTabLabel,
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: "qr_studio",
      icon: QrCode,
      label: t("admin.tabQrStudio"),
    },
    {
      id: "kitchen_stock",
      icon: PackageX,
      label: stockTabLabel,
      badge: outOfStockCount > 0 ? outOfStockCount : undefined,
    },
    { id: "rooms", icon: BedDouble, label: t("admin.tabRooms") },
    { id: "cms", icon: Settings2, label: t("admin.tabCms") },
    { id: "analytics", icon: BarChart3, label: t("admin.tabAnalytics") },
    {
      id: "website",
      icon: Globe,
      label: t("admin.tabWebsite"),
      badge: websiteUnlocked ? undefined : "locked",
    },
  ];

  // Strictly filter sidebar navigation by role permissions
  const navItems = allNavItems.filter((item) =>
    roleConfig.allowedTabs.includes(item.id)
  );

  const safeActiveTab: AdminTab = roleConfig.allowedTabs.includes(activeTab)
    ? activeTab
    : roleConfig.allowedTabs[0];

  const handleSelectTab = (tab: AdminTab) => {
    if (!roleConfig.allowedTabs.includes(tab)) return;
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-24">
      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="print-hidden hidden w-64 shrink-0 border-e border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 pb-16 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between">
          <div>
            <div className="px-2 pb-5">
              <span className="font-editorial text-xl font-bold tracking-wider text-[var(--accent-gold)]">
                {state.settings.logoText}
              </span>
              <h1 className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                {loc(state.settings.hotelName)}
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                {isAr ? roleConfig.ar : roleConfig.en}
              </p>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = safeActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`btn-tactile flex w-full items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-xs font-semibold ${
                      active
                        ? "btn-primary shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge === "locked" ? (
                      <Lock className="h-3.5 w-3.5 text-amber-500" />
                    ) : typeof item.badge === "number" ? (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-white/20 text-current"
                            : "bg-red-500 text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {/* Compact Live Department Summary for single-tab portals */}
            {navItems.length === 1 && (
              <div className="mt-5 rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-2.5">
                <p className="text-[11px] font-bold text-[var(--text-muted)]">
                  {isAr ? "ملخص القسم المباشر" : "Live Department Summary"}
                </p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    {isAr ? "الطلبات النشطة" : "Active"}
                  </span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[11px] font-bold text-[var(--text-primary)]">
                    {pendingCount}
                  </span>
                </div>
                {activeRole === "room_service" && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {isAr ? "جاهز من المطبخ" : "Ready at Pass"}
                    </span>
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      {readyCount}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">
                    {isAr ? "المكتملة" : "Completed"}
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {completedCount}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Locked Role Identity Card (No Role Switcher) */}
          <div className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] ${roleConfig.badgeBgClass} ${roleConfig.accentTextClass}`}
              >
                <RoleIcon className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? roleConfig.ar : roleConfig.en}
                </p>
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--text-muted)]">
                  <Lock className="h-2.5 w-2.5" />
                  <span>
                    {activeRole === "manager"
                      ? isAr
                        ? "صلاحية إدارية كاملة"
                        : "Full Management Access"
                      : isAr
                      ? "وصول مقيد بالقسم"
                      : "Scoped Department Access"}
                  </span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="btn-tactile flex w-full items-center justify-center gap-1.5 rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-red-500"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{isAr ? "تسجيل الخروج" : "Sign Out"}</span>
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1">
          <header className="print-hidden surface-glass sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              {navItems.length > 1 && (
                <button
                  type="button"
                  onClick={() => setMobileNavOpen((v) => !v)}
                  className="rounded-[12px] border border-[var(--border-strong)] p-2 lg:hidden"
                  aria-label="Toggle Menu"
                >
                  {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              )}
              <div
                className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-[12px] sm:flex ${roleConfig.badgeBgClass} ${roleConfig.accentTextClass}`}
              >
                <RoleIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {navItems.find((n) => n.id === safeActiveTab)?.label}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isAr ? roleConfig.ar : roleConfig.en}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSupabaseMode && realtimeStatus !== "idle" && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    realtimeStatus === "live"
                      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  }`}
                >
                  {realtimeStatus === "live" ? (
                    <Wifi className="h-3 w-3" />
                  ) : (
                    <WifiOff className="h-3 w-3" />
                  )}
                  <span>{t(`realtime.${realtimeStatus}`)}</span>
                </span>
              )}

              {isSupabaseMode && membership && (
                <span className="hidden max-w-[160px] truncate rounded-full bg-[var(--bg-muted)] px-3 py-1 text-[11px] font-semibold text-[var(--text-secondary)] xl:inline-block">
                  {membership.displayName || authUserEmail}
                </span>
              )}

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold lg:hidden ${roleConfig.badgeBgClass} ${roleConfig.accentTextClass}`}
              >
                <Lock className="h-3 w-3" />
                <span>{isAr ? roleConfig.ar : roleConfig.en}</span>
              </span>

              <button
                type="button"
                onClick={() => setStaffLang((prev) => (prev === "ar" ? "en" : "ar"))}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold"
              >
                <Languages className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                <span>{staffLang.toUpperCase()}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleSoundButtonClick()}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  !soundEnabled
                    ? "border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]"
                    : audioReady
                    ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                    : "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-200"
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {!soundEnabled
                    ? t("staff.soundMuted")
                    : audioReady
                    ? t("staff.soundEnabled")
                    : t("staff.enableSound")}
                </span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isAr ? "خروج" : "Sign Out"}</span>
              </button>

              <ThemeToggleButton compact />

              <button
                type="button"
                onClick={() => setLang(isAr ? "en" : "ar")}
                className="btn-primary rounded-full px-3 py-1.5 text-xs font-bold"
              >
                {isAr ? "EN" : "AR"}
              </button>
            </div>
          </header>

          {mobileNavOpen && navItems.length > 1 && (
            <div className="print-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 lg:hidden">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = safeActiveTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`flex items-center justify-between gap-2 rounded-[12px] px-3 py-2.5 text-xs font-semibold ${
                        active
                          ? "btn-primary"
                          : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge === "locked" && (
                        <Lock className="h-3 w-3 text-amber-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <main className="p-4 sm:p-6">
            {!isSupabaseMode && (
              <div className="print-hidden mb-4 flex items-center gap-2 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-[11px] font-medium text-[var(--text-secondary)]">
                <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
                <span>{t("staff.localSyncHint")}</span>
              </div>
            )}

            {incomingAlert && (
              <div className="print-hidden surface-elevated mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border-emerald-500/40 bg-emerald-500/12 px-4 py-3 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                <div className="flex min-w-0 items-center gap-2">
                  <Bell className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="truncate">{incomingAlert.message}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {safeActiveTab !== "requests" &&
                    roleConfig.allowedTabs.includes("requests") && (
                      <button
                        type="button"
                        onClick={() => {
                          handleSelectTab("requests");
                          setIncomingAlert(null);
                        }}
                        className="btn-primary rounded-full px-3 py-1 text-[11px] font-bold"
                      >
                        {t("staff.viewIncomingQueue")}
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => setIncomingAlert(null)}
                    className="rounded-full p-1 hover:bg-emerald-500/20"
                    aria-label={t("common.close")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {isSupabaseMode && staffMutationError && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-[14px] border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-700 dark:text-red-300">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>{t("staff.saveError")}</span>
                </div>
                <button
                  type="button"
                  onClick={clearStaffMutationError}
                  className="rounded-full p-1 hover:bg-red-500/15"
                  aria-label={t("common.close")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {safeActiveTab === "overview" &&
              roleConfig.allowedTabs.includes("overview") && (
                <ManagerOverview
                  onNavigateTab={(tab, deptFilter) => {
                    if (deptFilter) setManagerDeptFocus(deptFilter);
                    handleSelectTab(tab);
                  }}
                />
              )}
            {safeActiveTab === "requests" &&
              roleConfig.allowedTabs.includes("requests") && (
                <LiveCommandCenter
                  role={activeRole}
                  staffLang={staffLang}
                  initialDeptFilter={activeRole === "manager" ? managerDeptFocus : "all"}
                />
              )}
            {safeActiveTab === "qr_studio" &&
              roleConfig.allowedTabs.includes("qr_studio") && (
                <QrCodeStudio role={activeRole} />
              )}
            {safeActiveTab === "kitchen_stock" &&
              roleConfig.allowedTabs.includes("kitchen_stock") && (
                <KitchenStockManager
                  canEditBuffet={
                    !isSupabaseMode ||
                    membership?.role === "manager" ||
                    membership?.role === "super_admin"
                  }
                />
              )}
            {safeActiveTab === "rooms" &&
              roleConfig.allowedTabs.includes("rooms") && (
                <RoomStatusGrid
                  role={activeRole}
                  authRole={isSupabaseMode ? membership?.role : undefined}
                />
              )}
            {safeActiveTab === "cms" &&
              roleConfig.allowedTabs.includes("cms") && <CmsManager />}
            {safeActiveTab === "analytics" &&
              roleConfig.allowedTabs.includes("analytics") && <AnalyticsView />}
            {safeActiveTab === "website" &&
              roleConfig.allowedTabs.includes("website") && (
                <WebsiteModuleTab
                  canManageBookings={
                    !isSupabaseMode ||
                    membership?.role === "manager" ||
                    membership?.role === "super_admin" ||
                    membership?.role === "reception"
                  }
                />
              )}
          </main>
        </div>
      </div>
    </div>
  );
}
