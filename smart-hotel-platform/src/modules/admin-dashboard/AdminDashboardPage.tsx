import React, { useState } from "react";
import {
  BarChart3,
  BedDouble,
  Bell,
  Globe,
  KeyRound,
  Languages,
  Lock,
  Menu,
  PackageX,
  Settings2,
  ShieldCheck,
  UserCog,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useFeatureFlags } from "../../contexts/FeatureFlagsContext";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  checkAuthLockout,
  clearAuthFailures,
  clearTimedSession,
  createTimedSession,
  hasValidSession,
  recordAuthFailure,
  verifyPasscodeHash,
} from "../../services/securityService";
import type { StaffRole } from "../../types/hotel";
import { AnalyticsView } from "./AnalyticsView";
import { CmsManager } from "./CmsManager";
import { KitchenStockManager } from "./KitchenStockManager";
import { LiveCommandCenter } from "./LiveCommandCenter";
import { RoomStatusGrid } from "./RoomStatusGrid";
import { WebsiteModuleTab } from "./WebsiteModuleTab";

type AdminTab = "requests" | "kitchen_stock" | "rooms" | "cms" | "analytics" | "website";

const ROLES: Array<{ key: StaffRole; ar: string; en: string }> = [
  { key: "manager", ar: "مدير الفندق", en: "Hotel Manager" },
  { key: "reception", ar: "الاستقبال", en: "Reception" },
  { key: "kitchen", ar: "المطبخ والبوفيه / خدمة الغرف", en: "Kitchen, Buffet & Room Service" },
  { key: "housekeeping", ar: "التدبير المنزلي", en: "Housekeeping" },
  { key: "maintenance", ar: "الصيانة", en: "Maintenance" },
];

export function AdminDashboardPage() {
  const { state } = useHotelStore();
  const { isEnabled } = useFeatureFlags();
  const { lang, setLang, t, loc } = useLanguage();
  const isAr = lang === "ar";

  const [authed, setAuthed] = useState(() => hasValidSession("admin"));
  const [pinInput, setPinInput] = useState("");
  const [authError, setAuthError] = useState("");

  const [activeTab, setActiveTab] = useState<AdminTab>("requests");
  const [role, setRole] = useState<StaffRole>("manager");
  const [staffLang, setStaffLang] = useState<"ar" | "en">(isAr ? "ar" : "en");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const lock = checkAuthLockout("admin");
    if (lock.locked) {
      setAuthError(
        t("security.lockedOut").replace("{s}", String(lock.remainingSeconds))
      );
      return;
    }

    const ok = await verifyPasscodeHash(pinInput, state.settings.staffPasscodeHash);
    if (ok) {
      clearAuthFailures("admin");
      createTimedSession("admin");
      setAuthError("");
      setPinInput("");
      setAuthed(true);
    } else {
      const fail = recordAuthFailure("admin");
      setAuthError(
        fail.locked
          ? t("security.lockedOut").replace("{s}", String(fail.remainingSeconds))
          : isAr
          ? `رمز غير صحيح (متبقي ${fail.remainingAttempts} محاولات)`
          : `Incorrect PIN (${fail.remainingAttempts} attempts left)`
      );
    }
  };

  const handleLock = () => {
    clearTimedSession("admin");
    setAuthed(false);
  };

  if (!authed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4 pb-24">
        <div className="surface-card squircle-lg w-full max-w-md p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-bold"
            >
              {isAr ? "EN" : "AR"}
            </button>
          </div>

          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {isAr ? "بوابة الإدارة والموظفين" : "Hotel Admin & Staff Gate"}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {isAr
              ? "محمية بتشفير SHA-256 وقفل تلقائي ضد المحاولات المتكررة."
              : "Protected with SHA-256 verification and brute-force lockout."}
          </p>

          <form onSubmit={handleStaffLogin} className="mt-5 space-y-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>{isAr ? "رمز الدخول للإدارة" : "Staff Passcode"}</span>
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="1234"
                autoFocus
                className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-center font-mono text-xl tracking-[0.4em] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <p className="text-center text-[11px] text-[var(--text-muted)]">
              {isAr ? "رمز التجربة: 1234" : "Demo Staff PIN: 1234"}
            </p>

            {authError && (
              <p className="rounded-[12px] bg-red-500/12 px-3 py-2 text-center text-xs font-semibold text-red-500">
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="btn-primary w-full rounded-[14px] py-3 text-sm font-bold"
            >
              {isAr ? "دخول لوحة الإدارة" : "Unlock Admin Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const pendingCount = state.requests.filter(
    (r) =>
      r.status !== "completed" &&
      r.status !== "approved" &&
      r.status !== "declined"
  ).length;

  const outOfStockCount = state.menu.filter((m) => !m.available).length;
  const websiteUnlocked = isEnabled("enablePublicBookingWebsite");

  const navItems: Array<{
    id: AdminTab;
    icon: typeof Bell;
    label: string;
    badge?: number | "locked";
  }> = [
    {
      id: "requests",
      icon: Bell,
      label: t("admin.tabRequests"),
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      id: "kitchen_stock",
      icon: PackageX,
      label: t("admin.tabKitchenStock"),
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

  const handleSelectTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-24">
      <div className="mx-auto flex max-w-[1440px]">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-e border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 pb-16 lg:flex lg:min-h-dvh lg:flex-col lg:justify-between">
          <div>
            <div className="px-2 pb-5">
              <span className="font-editorial text-xl font-bold tracking-wider text-[var(--accent-gold)]">
                {state.settings.logoText}
              </span>
              <h1 className="mt-1 text-sm font-bold text-[var(--text-primary)]">
                {loc(state.settings.hotelName)}
              </h1>
              <p className="text-[11px] text-[var(--text-muted)]">
                {t("admin.title")}
              </p>
            </div>

            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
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
          </div>

          {/* Staff Role Switcher */}
          <div className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3">
            <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-[var(--text-muted)]">
              <UserCog className="h-3.5 w-3.5" />
              <span>{isAr ? "الدور الوظيفي" : "Active Staff Role"}</span>
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-semibold outline-none"
            >
              {ROLES.map((r) => (
                <option key={r.key} value={r.key}>
                  {isAr ? r.ar : r.en}
                </option>
              ))}
            </select>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1">
          <header className="surface-glass sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                className="rounded-[12px] border border-[var(--border-strong)] p-2 lg:hidden"
                aria-label="Toggle Menu"
              >
                {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h2>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {isAr
                    ? ROLES.find((r) => r.key === role)?.ar
                    : ROLES.find((r) => r.key === role)?.en}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold outline-none lg:hidden"
              >
                {ROLES.map((r) => (
                  <option key={r.key} value={r.key}>
                    {isAr ? r.ar : r.en}
                  </option>
                ))}
              </select>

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
                onClick={handleLock}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold"
              >
                <Lock className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isAr ? "قفل" : "Lock"}</span>
              </button>

              <button
                type="button"
                onClick={() => setLang(isAr ? "en" : "ar")}
                className="btn-primary rounded-full px-3 py-1.5 text-xs font-bold"
              >
                {isAr ? "EN" : "AR"}
              </button>
            </div>
          </header>

          {mobileNavOpen && (
            <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 lg:hidden">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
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
            {activeTab === "requests" && (
              <LiveCommandCenter
                role={role}
                staffLang={staffLang}
                soundEnabled={soundEnabled}
              />
            )}
            {activeTab === "kitchen_stock" && <KitchenStockManager />}
            {activeTab === "rooms" && <RoomStatusGrid />}
            {activeTab === "cms" && <CmsManager />}
            {activeTab === "analytics" && <AnalyticsView />}
            {activeTab === "website" && <WebsiteModuleTab />}
          </main>
        </div>
      </div>
    </div>
  );
}
