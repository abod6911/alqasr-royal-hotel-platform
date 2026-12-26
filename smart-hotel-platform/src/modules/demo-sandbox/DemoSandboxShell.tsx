import { Outlet, Link, useLocation, useSearchParams } from "react-router-dom";
import {
  BedDouble,
  ChefHat,
  Columns2,
  ConciergeBell,
  Globe,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
import { FeatureFlagsProvider } from "../../contexts/FeatureFlagsContext";
import { HotelStoreProvider, useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { ThemeProvider } from "../../contexts/ThemeContext";
import { SUPPORTED_LANGUAGES } from "../../i18n/translations";

const NAV_ITEMS = [
  { to: "/demo", exact: true, icon: Sparkles, ar: "الرئيسية", en: "Hub" },
  { to: "/demo/split", exact: false, icon: Columns2, ar: "عرض مزدوج", en: "Split View" },
  { to: "/demo/room/204", exact: false, icon: BedDouble, ar: "غرفة #204", en: "Room #204" },
  { to: "/demo/admin", exact: false, icon: LayoutDashboard, ar: "المدير", en: "Admin" },
  { to: "/demo/kitchen", exact: false, icon: ChefHat, ar: "المطبخ", en: "Kitchen" },
  { to: "/demo/room-service", exact: false, icon: ConciergeBell, ar: "خدمة الغرف", en: "Room Svc" },
  { to: "/demo/website", exact: false, icon: Globe, ar: "الموقع 360°", en: "Website 360°" },
  { to: "/demo/super-admin", exact: false, icon: ShieldCheck, ar: "السوبر أدمن", en: "Super Admin" },
];

function DemoSandboxChrome() {
  const [searchParams] = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";
  const location = useLocation();
  const { resetDemoData } = useHotelStore();
  const { lang, setLang } = useLanguage();
  const isAr = lang === "ar";

  const isSplitRoute = location.pathname.startsWith("/demo/split");

  if (isEmbed) {
    return (
      <div className="min-h-dvh bg-[var(--bg-canvas)]">
        <Outlet />
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)]">
      <div className="print-hidden sticky top-0 z-50 border-b border-[var(--accent-gold)]/25 bg-[var(--bg-surface)]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to="/demo"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-gold)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isAr ? "ديمو تفاعلي" : "Interactive Demo"}</span>
            </Link>

            <nav className="hidden items-center gap-1 overflow-x-auto lg:flex">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = item.exact
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      active
                        ? "btn-primary shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{isAr ? item.ar : item.en}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={resetDemoData}
              title={isAr ? "إعادة ضبط بيانات الديمو" : "Reset demo data"}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? "إعادة ضبط" : "Reset"}</span>
            </button>

            <select
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              aria-label="Demo language"
              className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-bold uppercase text-[var(--text-primary)] outline-none"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.code.toUpperCase()}
                </option>
              ))}
            </select>

            <ThemeToggleButton compact />

            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-red-500"
            >
              <LogOut className="h-3 w-3" />
              <span className="hidden sm:inline">{isAr ? "خروج" : "Exit"}</span>
            </Link>
          </div>
        </div>

        {/* Compact mobile/tablet switcher */}
        <div className="flex gap-1 overflow-x-auto border-t border-[var(--border-hairline)] px-3 py-1.5 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  active
                    ? "btn-primary"
                    : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{isAr ? item.ar : item.en}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className={isSplitRoute ? "flex-1" : "flex-1 pb-8"}>
        <Outlet />
      </div>
    </div>
  );
}

export function DemoSandboxShell() {
  return (
    <HotelStoreProvider sandboxDemo>
      <ThemeProvider>
        <FeatureFlagsProvider>
          <DemoSandboxChrome />
        </FeatureFlagsProvider>
      </ThemeProvider>
    </HotelStoreProvider>
  );
}
