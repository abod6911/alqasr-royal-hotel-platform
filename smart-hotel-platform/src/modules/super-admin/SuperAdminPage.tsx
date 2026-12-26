import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BedDouble,
  ChefHat,
  ConciergeBell,
  ExternalLink,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Unlock,
} from "lucide-react";
import { StaffAuthGate } from "../../components/StaffAuthGate";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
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
import {
  fetchActiveStaffMembership,
  getCurrentStaffAuthUser,
  signOutStaff,
  subscribeToStaffAuthChanges,
} from "../../services/supabaseAuthService";
import {
  canRoleAccessPortal,
  type StaffMembership,
} from "../../services/supabaseStaffHelpers";
import type { FeatureFlagKey } from "../../types/hotel";

const FLAG_DEFINITIONS: Array<{
  key: FeatureFlagKey;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  tier: string;
  critical?: boolean;
}> = [
  {
    key: "enablePublicBookingWebsite",
    titleAr: "الموقع العام والحجز المباشر 360°",
    titleEn: "Public Website & 360° Booking",
    descAr: "تفعيل أو قفل صفحة / وتبويب الموقع في الإدارة.",
    descEn: "Toggle Module 3 on `/` and in Admin.",
    tier: "Add-On",
    critical: true,
  },
  {
    key: "enableUpsellsModule",
    titleAr: "التمديد والترقيات والخدمات الإضافية",
    titleEn: "Upsells & Paid Services",
    descAr: "المغادرة المتأخرة، الترقية، والباقات داخل بوابة الغرفة.",
    descEn: "Late checkout, upgrades & add-on packages.",
    tier: "Monetization",
  },
  {
    key: "enableAutoTranslation",
    titleAr: "الترجمة التلقائية للطلبات",
    titleEn: "Auto Translation Bridge",
    descAr: "ترجمة طلبات النزلاء تلقائياً للغة الموظفين.",
    descEn: "Translate guest notes into staff language.",
    tier: "i18n",
  },
  {
    key: "enableRoomPinSecurity",
    titleAr: "الحماية برمز PIN للطلبات المدفوعة",
    titleEn: "Room PIN Verification",
    descAr: "يطلب رمز الغرفة قبل تأكيد الطلبات المدفوعة.",
    descEn: "Require 4-digit PIN before paid charges.",
    tier: "Security",
  },
  {
    key: "enableDemoBar",
    titleAr: "شريط التجربة السريع أسفل الشاشة",
    titleEn: "Demo Switcher Bar",
    descAr: "إظهار أو إخفاء شريط التنقل التجريبي.",
    descEn: "Show or hide bottom demo switcher.",
    tier: "Demo",
  },
];

export function SuperAdminPage() {
  const { flags, toggleFlag } = useFeatureFlags();
  const {
    state,
    dataMode,
    isSandboxDemo,
    routePrefix,
    hotelId,
    retryCatalogLoad,
    resetDemoData,
    setActiveStaffRole,
    clearStaffOperationalState,
  } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { lang, setLang, loc, t } = useLanguage();
  const isAr = lang === "ar";

  // Supabase Auth state (used strictly when dataMode === "supabase")
  const [authChecking, setAuthChecking] = useState<boolean>(isSupabaseMode);
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [membership, setMembership] = useState<StaffMembership | null>(null);

  // Local Demo Passcode state (used strictly when dataMode === "local")
  const [localUnlocked, setLocalUnlocked] = useState(
    () => !isSupabaseMode && hasValidSession("super_admin")
  );
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState("");

  const resolveSupabaseUser = useCallback(
    async (userId: string | null, email?: string) => {
      if (!isSupabaseMode) return;
      if (!userId) {
        setAuthUserId(null);
        setMembership(null);
        clearStaffOperationalState();
        setAuthChecking(false);
        return;
      }
      setAuthChecking(true);
      setAuthUserId(userId);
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

  const unlocked = isSandboxDemo
    ? true
    : isSupabaseMode
    ? Boolean(
        authUserId &&
          membership &&
          canRoleAccessPortal(membership.role, "super_admin")
      )
    : localUnlocked;

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const lock = checkAuthLockout("super_admin");
    if (lock.locked) {
      setError(
        isAr
          ? `تم القفل مؤقتاً. حاول بعد ${lock.remainingSeconds} ثانية.`
          : `Locked out. Retry in ${lock.remainingSeconds}s.`
      );
      return;
    }

    const ok = await verifyPasscodeHash(
      passcode,
      state.settings.superAdminPasscodeHash
    );
    if (ok) {
      clearAuthFailures("super_admin");
      createTimedSession("super_admin");
      setLocalUnlocked(true);
      setPasscode("");
      setError("");
    } else {
      const fail = recordAuthFailure("super_admin");
      setError(
        fail.locked
          ? isAr
            ? `تم القفل مؤقتاً. حاول بعد ${fail.remainingSeconds} ثانية.`
            : `Locked out. Retry in ${fail.remainingSeconds}s.`
          : isAr
          ? `رمز غير صحيح (متبقي ${fail.remainingAttempts} محاولات)`
          : `Invalid passcode (${fail.remainingAttempts} attempts left)`
      );
    }
  };

  if (isSupabaseMode && !unlocked) {
    return (
      <StaffAuthGate
        targetPortal="super_admin"
        title={isAr ? "لوحة مالك المنصة (Super Admin)" : "Platform Super Admin"}
        subtitle={
          isAr
            ? "تسجيل دخول مالك المنصة لإدارة الوحدات والميزات المركزية عبر Supabase Auth."
            : "Platform owner sign-in for central Feature Flags managed via Supabase Auth."
        }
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
          setMembership(null);
          clearStaffOperationalState();
        }}
      />
    );
  }

  if (!isSandboxDemo && !isSupabaseMode && !import.meta.env?.DEV) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4">
        <div className="surface-card squircle-lg w-full max-w-md space-y-3 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[16px] bg-red-500/15 text-red-500">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">
            {isAr ? "إعدادات الخادم غير مكتملة" : "Backend Configuration Required"}
          </h1>
          <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
            {isAr
              ? "وضع التجربة المحلي معطّل في بيئة الإنتاج. يرجى ضبط متغيرات Supabase البيئية قبل تشغيل لوحة مالك المنصة."
              : "Local demo passcode mode is disabled in production builds. Configure Supabase environment variables to enable Super Admin authentication."}
          </p>
        </div>
      </div>
    );
  }

  if (!isSupabaseMode && !unlocked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-4 pb-24">
        <div className="surface-card squircle-lg w-full max-w-md p-6 sm:p-8">
          <div className="flex items-center justify-between">
            <div className="flex h-12 w-12 items-center justify-center rounded-[16px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
              <ShieldCheck className="h-6 w-6" />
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

          <h1 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
            {isAr ? "لوحة مالك المنصة (Super Admin)" : "Platform Super Admin"}
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {isAr
              ? "تحكم مركزي في تفعيل وقفل وحدات المنصة (Feature Flags) وإعدادات الفندق."
              : "Protected control center for central Feature Flags & modular SaaS add-on activation."}
          </p>

          <form onSubmit={handleUnlock} className="mt-5 space-y-3">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>{isAr ? "رمز الدخول السري" : "Super Admin Passcode"}</span>
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="••••"
                autoFocus
                className="w-full rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-3 text-center font-mono text-xl tracking-[0.4em] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            {flags.enableDemoBar && (
              <p className="text-center text-[11px] text-[var(--text-muted)]">
                {isAr
                  ? `رمز التجربة الافتراضي: ${state.settings.superAdminPasscode}`
                  : `Demo Passcode: ${state.settings.superAdminPasscode}`}
              </p>
            )}

            {error && (
              <p className="rounded-[12px] bg-red-500/12 px-3 py-2 text-center text-xs font-semibold text-red-500">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="btn-primary w-full rounded-[14px] py-3 text-sm font-bold"
            >
              {isAr ? "فتح لوحة التحكم" : "Unlock Super Admin"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-28">
      <header className="surface-glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[var(--text-primary)]">
                {isAr ? "إدارة الميزات المركزية — Super Admin" : "Super Admin • Feature Flags"}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                {loc(state.settings.hotelName)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSupabaseMode ? (
              <>
                <button
                  type="button"
                  onClick={retryCatalogLoad}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--accent-soft)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{isAr ? "تحديث الكتالوج" : "Refresh"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void signOutStaff().finally(() => {
                      setAuthUserId(null);
                      setMembership(null);
                      clearStaffOperationalState();
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t("staffAuth.signOut")}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={resetDemoData}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--accent-soft)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{isAr ? "إعادة ضبط البيانات" : "Reset Demo"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearTimedSession("super_admin");
                    setLocalUnlocked(false);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold"
                >
                  <Lock className="h-3.5 w-3.5" />
                  <span>{isAr ? "قفل" : "Lock"}</span>
                </button>
              </>
            )}
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="btn-primary rounded-full px-3 py-1.5 text-xs font-bold"
            >
              {isAr ? "EN" : "AR"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-6 sm:px-6">
        {/* Quick Navigation Cards */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            to={isSandboxDemo ? "/demo/website" : "/"}
            className="surface-card squircle-card flex items-center justify-between p-4 transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3">
              <Globe className="h-5 w-5 text-[var(--accent-gold)]" />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? "معاينة المسار /" : "Inspect Root Route /"}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {flags.enablePublicBookingWebsite
                    ? isAr
                      ? "الموقع العام مفعّل"
                      : "Public Website Active"
                    : isAr
                    ? "مقفل حالياً"
                    : "Currently Locked"}
                </p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>

          <Link
            to={`${routePrefix}/room/204`}
            className="surface-card squircle-card flex items-center justify-between p-4 transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3">
              <BedDouble className="h-5 w-5 text-sky-500" />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? "بوابة النزيل (204)" : "Guest Portal (/room/204)"}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Mobile-First</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>

          <Link
            to={`${routePrefix}/admin`}
            className="surface-card squircle-card flex items-center justify-between p-4 transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3">
              <LayoutDashboard className="h-5 w-5 text-emerald-500" />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? "لوحة مدير الفندق" : "Hotel Manager (/admin)"}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Full Oversight</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>

          <Link
            to={`${routePrefix}/kitchen`}
            className="surface-card squircle-card flex items-center justify-between p-4 transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3">
              <ChefHat className="h-5 w-5 text-amber-500" />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? "بوابة المطبخ والبوفيه" : "Kitchen Portal (/kitchen)"}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Isolated Prep & Stock</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>

          <Link
            to={`${routePrefix}/room-service`}
            className="surface-card squircle-card flex items-center justify-between p-4 transition hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3">
              <ConciergeBell className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-xs font-bold text-[var(--text-primary)]">
                  {isAr ? "بوابة خدمة الغرف" : "Room Service (/room-service)"}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">Isolated Delivery Only</p>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
          </Link>
        </div>

        {/* Central Feature Flags Manager */}
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-[var(--accent-gold)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "مدير الوحدات والميزات (Feature Flags)" : "Central Feature Flags & Module Manager"}
            </h2>
          </div>

          <div className="space-y-3">
            {FLAG_DEFINITIONS.map((def) => {
              const active = flags[def.key];
              return (
                <div
                  key={def.key}
                  className={`surface-card squircle-card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
                    def.critical ? "border-[var(--border-strong)]" : ""
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent-gold)]">
                        {def.tier}
                      </span>
                      <code className="rounded bg-[var(--bg-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                        {def.key}
                      </code>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          active
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {active ? (
                          <>
                            <Unlock className="h-3 w-3" />
                            <span>{isAr ? "مفعّل" : "UNLOCKED"}</span>
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" />
                            <span>{isAr ? "مقفل" : "LOCKED"}</span>
                          </>
                        )}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {isAr ? def.titleAr : def.titleEn}
                    </h3>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      {isAr ? def.descAr : def.descEn}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={active}
                    onClick={() => toggleFlag(def.key)}
                    className={`relative inline-flex h-9 w-16 shrink-0 items-center rounded-full p-1 transition ${
                      active ? "bg-emerald-500" : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`h-7 w-7 rounded-full bg-white shadow-sm transition-transform ${
                        active
                          ? "translate-x-7 rtl:-translate-x-7"
                          : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
