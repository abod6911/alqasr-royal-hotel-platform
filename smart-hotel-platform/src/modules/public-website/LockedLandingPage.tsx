import { Link } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  LayoutDashboard,
  Lock,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";

export function LockedLandingPage() {
  const { state } = useHotelStore();
  const { lang, setLang, loc } = useLanguage();
  const isAr = lang === "ar";

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-8 pb-28">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="font-editorial text-2xl font-bold tracking-wider text-[var(--accent-gold)]">
              {state.settings.logoText}
            </span>
            <span className="text-sm font-semibold text-[var(--text-secondary)]">
              {loc(state.settings.hotelName)}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setLang(isAr ? "en" : "ar")}
            className="surface-card rounded-full px-3.5 py-1.5 text-xs font-bold"
          >
            {isAr ? "English" : "العربية"}
          </button>
        </div>

        {/* Branded Hero Card */}
        <section className="surface-card squircle-lg overflow-hidden">
          <div className="relative h-52 sm:h-64">
            <img
              src={state.settings.heroImageUrl}
              alt={loc(state.settings.hotelName)}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-6 text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
                <QrCode className="h-3.5 w-3.5" />
                <span>
                  {isAr
                    ? "منصة تجربة النزلاء والعمليات الذكية"
                    : "Smart Hotel Guest Experience & Operations Platform"}
                </span>
              </span>
              <h1 className="mt-2 text-2xl font-bold sm:text-3xl">
                {loc(state.settings.hotelName)}
              </h1>
              <p className="mt-1 text-xs text-white/80 sm:text-sm">
                {loc(state.settings.tagline)}
              </p>
            </div>
          </div>

          {/* Module Status Notice */}
          <div className="space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-amber-500/25 bg-amber-500/10 p-4">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                <div>
                  <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                    {isAr ? "الموقع العام مقفل افتراضياً" : "Public Website Locked by Default"}
                  </p>
                </div>
              </div>
              <Link
                to="/super-admin"
                className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{isAr ? "تفعيل من السوبر أدمن" : "Unlock in Super Admin"}</span>
              </Link>
            </div>

            {/* Quick Launchers */}
            <div className="grid gap-3 sm:grid-cols-3">
              <Link
                to="/room/204"
                className="surface-elevated squircle-card group flex flex-col justify-between p-4 transition hover:border-[var(--border-strong)]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-sky-500/15 text-sky-600 dark:text-sky-400">
                  <BedDouble className="h-5 w-5" />
                </div>
                <div className="mt-4">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? "بوابة النزيل (204)" : "Guest Portal (204)"}
                  </h2>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-gold)]">
                  <span>{isAr ? "دخول البوابة" : "Launch Portal"}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </span>
              </Link>

              <Link
                to="/admin"
                className="surface-elevated squircle-card group flex flex-col justify-between p-4 transition hover:border-[var(--border-strong)]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <LayoutDashboard className="h-5 w-5" />
                </div>
                <div className="mt-4">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? "لوحة الإدارة" : "Admin Dashboard"}
                  </h2>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-gold)]">
                  <span>{isAr ? "فتح الإدارة" : "Open Admin"}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </span>
              </Link>

              <Link
                to="/super-admin"
                className="surface-elevated squircle-card group flex flex-col justify-between p-4 transition hover:border-[var(--border-strong)]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div className="mt-4">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">
                    {isAr ? "السوبر أدمن" : "Super Admin"}
                  </h2>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-gold)]">
                  <span>{isAr ? "فتح التحكم" : "Open Console"}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
