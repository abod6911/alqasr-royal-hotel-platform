import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BedDouble,
  Bell,
  ChefHat,
  Columns2,
  ConciergeBell,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
import { BrandLogo } from "../../components/common/BrandLogo";
import { STAFF_ROLE_CONFIG } from "../../config/staffRoles";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";

export function LockedLandingPage() {
  const { state } = useHotelStore();
  const { lang, setLang, loc } = useLanguage();
  const navigate = useNavigate();
  const isAr = lang === "ar";
  const [roomInput, setRoomInput] = useState("204");

  const handleOpenRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.replace(/[^a-zA-Z0-9]/g, "") || "204";
    navigate(`/room/${cleaned}`);
  };

  const departmentLinks = [
    { key: "kitchen" as const, icon: ChefHat },
    { key: "room_service" as const, icon: ConciergeBell },
    { key: "reception" as const, icon: Bell },
    { key: "housekeeping" as const, icon: Sparkles },
    { key: "maintenance" as const, icon: Wrench },
  ];

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] px-4 py-8 pb-20">
      <div className="mx-auto max-w-4xl space-y-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {state.settings.logoImageUrl ? (
              <img
                src={state.settings.logoImageUrl}
                alt={loc(state.settings.hotelName)}
                data-intro-logo-target="site-header"
                className="h-9 w-9 rounded-[12px] object-cover"
              />
            ) : (
              <BrandLogo size={36} introTarget="site-header" />
            )}
            <div>
              <span className="font-editorial text-2xl font-bold tracking-wider text-[var(--accent-gold)]">
                {state.settings.logoText}
              </span>
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                {loc(state.settings.hotelName)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggleButton />
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="surface-card rounded-full px-4 py-2 text-xs font-bold"
            >
              {isAr ? "English" : "العربية"}
            </button>
          </div>
        </header>

        {/* Luxury Hero */}
        <section className="squircle-lg relative overflow-hidden shadow-[var(--shadow-card)]">
          {state.settings.heroImageUrl ? (
            <img
              src={state.settings.heroImageUrl}
              alt={loc(state.settings.hotelName)}
              className="h-56 w-full object-cover sm:h-72"
            />
          ) : (
            <div className="h-56 w-full bg-zinc-900 sm:h-72" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
              <QrCode className="h-3.5 w-3.5" />
              <span>
                {isAr ? "المنصة الفندقية الذكية" : "Smart Hospitality Hub"}
              </span>
            </span>
            <h1 className="mt-2.5 text-2xl font-bold sm:text-3xl">
              {loc(state.settings.hotelName)}
            </h1>
            <p className="mt-1 text-xs text-white/80 sm:text-sm">
              {loc(state.settings.tagline)}
            </p>
          </div>
        </section>

        {/* Prominent Interactive Demo Sandbox Banner */}
        <section className="surface-card squircle-lg border border-[var(--accent-gold)]/35 bg-[var(--accent-soft)]/50 p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-gold)]/15 px-3 py-0.5 text-[11px] font-bold text-[var(--accent-gold)]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isAr ? "بدون تسجيل دخول" : "No Login Required"}</span>
              </span>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {isAr
                  ? "جرّب الديمو التفاعلي الكامل (كل المزايا)"
                  : "Try the Full Interactive Demo (All Features)"}
              </h2>
              <p className="max-w-xl text-xs leading-relaxed text-[var(--text-secondary)]">
                {isAr
                  ? "افتح بوابة النزيل ولوحة الفندق والمطبخ وخدمة الغرف والموقع 360° في بيئة تجريبية معزولة لا تؤثر على البيانات الحقيقية."
                  : "Explore Guest Portal, Admin, Kitchen, Room Service, and 360° Website inside an isolated browser sandbox."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Link
                to="/demo"
                className="btn-primary inline-flex items-center gap-2 rounded-[14px] px-4 py-2.5 text-xs font-bold shadow-sm"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{isAr ? "جرّب الديمو الآن" : "Try Interactive Demo"}</span>
              </Link>
              <Link
                to="/demo/split"
                className="inline-flex items-center gap-2 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
              >
                <Columns2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                <span>{isAr ? "عرض مزدوج (جوال + إدارة)" : "Split Live View"}</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Primary Split: Guest Room Access + Manager Portal */}
        <div className="grid gap-4 md:grid-cols-2">
          {/* Guest Room Entry */}
          <section className="surface-card squircle-lg flex flex-col justify-between gap-4 p-5 sm:p-6">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-sky-500/14 text-sky-600 dark:text-sky-400">
                <BedDouble className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                {isAr ? "بوابة النزلاء" : "Guest Room Portal"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {isAr ? "أدخل رقم غرفتك أو امسح رمز QR" : "Enter your room number or scan QR"}
              </p>
            </div>

            <form onSubmit={handleOpenRoom} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder="204"
                  dir="ltr"
                  className="w-full rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2.5 font-mono text-sm font-bold outline-none focus:border-[var(--accent-primary)]"
                />
                <button
                  type="submit"
                  className="btn-primary inline-flex shrink-0 items-center gap-1.5 rounded-[12px] px-5 py-2.5 text-xs font-bold"
                >
                  <span>{isAr ? "دخول" : "Open"}</span>
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {["102", "204", "303"].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => navigate(`/room/${num}`)}
                    className="rounded-full bg-[var(--bg-muted)] px-3 py-1 font-mono text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    #{num}
                  </button>
                ))}
              </div>
            </form>
          </section>

          {/* Hotel Manager Hub */}
          <Link
            to="/admin"
            className="surface-card squircle-lg group flex flex-col justify-between gap-4 p-5 transition hover:border-[var(--border-strong)] sm:p-6"
          >
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                <LayoutDashboard className="h-5 w-5" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
                {isAr ? "لوحة مدير الفندق" : "Hotel Manager Hub"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                {isAr
                  ? "إدارة الغرف، الأقسام، رموز QR والطباعة، والإعدادات"
                  : "Rooms, departments, QR Print Studio & settings"}
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent-gold)]">
              <span>{isAr ? "دخول مركز المدير" : "Open Manager Hub"}</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
            </span>
          </Link>
        </div>

        {/* Isolated Department Portals */}
        <section className="surface-card squircle-lg space-y-3 p-5">
          <h3 className="text-xs font-bold text-[var(--text-secondary)]">
            {isAr ? "بوابات الأقسام المستقلة" : "Isolated Department Portals"}
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            {departmentLinks.map(({ key, icon: Icon }) => {
              const cfg = STAFF_ROLE_CONFIG[key];
              return (
                <Link
                  key={key}
                  to={cfg.route}
                  className="btn-tactile flex flex-col items-start gap-2 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3 hover:border-[var(--border-strong)]"
                >
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-[11px] ${cfg.badgeBgClass} ${cfg.accentTextClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    {isAr ? cfg.ar : cfg.en}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Subtle Footer Link to Super Admin */}
        <footer className="flex items-center justify-center pt-1">
          <Link
            to="/super-admin"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{isAr ? "مالك المنصة (Super Admin)" : "Platform Owner (Super Admin)"}</span>
          </Link>
        </footer>
      </div>
    </div>
  );
}
