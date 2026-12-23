import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  BedDouble,
  Bell,
  ChefHat,
  ConciergeBell,
  Globe,
  KeyRound,
  Languages,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PackageX,
  QrCode,
  Settings2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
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
  const { state } = useHotelStore();
  const { isEnabled } = useFeatureFlags();
  const { lang, setLang, t, loc } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === "ar";

  const activeRole: StaffRole = lockedRole ?? "manager";
  const authScope = getRoleAuthScope(activeRole);
  const roleConfig = STAFF_ROLE_CONFIG[activeRole];
  const RoleIcon = ROLE_ICONS[activeRole];

  const [selectedLoginRole, setSelectedLoginRole] = useState<StaffRole>(
    lockedRole ?? "manager"
  );
  const [authed, setAuthed] = useState(() => hasValidSession(authScope));
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<AdminTab>(roleConfig.allowedTabs[0]);
  const [managerDeptFocus, setManagerDeptFocus] = useState<RequestDepartment | "all">("all");
  const [staffLang, setStaffLang] = useState<"ar" | "en">(isAr ? "ar" : "en");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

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
      setAuthed(true);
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
    clearTimedSession(authScope);
    setAuthed(false);
    setPinInput("");
    setAuthError("");
  };

  // Strict Authentication Gate
  if (!authed) {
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
                onClick={() => setSoundEnabled((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold"
              >
                {soundEnabled ? (
                  <Volume2 className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                )}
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
                  soundEnabled={soundEnabled}
                  initialDeptFilter={activeRole === "manager" ? managerDeptFocus : "all"}
                />
              )}
            {safeActiveTab === "qr_studio" &&
              roleConfig.allowedTabs.includes("qr_studio") && (
                <QrCodeStudio role={activeRole} />
              )}
            {safeActiveTab === "kitchen_stock" &&
              roleConfig.allowedTabs.includes("kitchen_stock") && (
                <KitchenStockManager />
              )}
            {safeActiveTab === "rooms" &&
              roleConfig.allowedTabs.includes("rooms") && (
                <RoomStatusGrid role={activeRole} />
              )}
            {safeActiveTab === "cms" &&
              roleConfig.allowedTabs.includes("cms") && <CmsManager />}
            {safeActiveTab === "analytics" &&
              roleConfig.allowedTabs.includes("analytics") && <AnalyticsView />}
            {safeActiveTab === "website" &&
              roleConfig.allowedTabs.includes("website") && <WebsiteModuleTab />}
          </main>
        </div>
      </div>
    </div>
  );
}
