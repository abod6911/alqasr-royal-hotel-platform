import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Coffee,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wifi,
} from "lucide-react";
import { ThemeToggleButton } from "../../components/ThemeToggleButton";
import { BrandLogo } from "../../components/common/BrandLogo";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import type { RoomCategory } from "../../types/hotel";
import { DirectBookingModal } from "./DirectBookingModal";
import { PanoramicViewer360 } from "./PanoramicViewer360";
import { RoomCatalog } from "./RoomCatalog";

export function PublicWebsitePage() {
  const { state, dataMode, catalogLoading, catalogError, retryCatalogLoad } =
    useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { lang, setLang, loc, t } = useLanguage();
  const isAr = lang === "ar";

  const [checkIn, setCheckIn] = useState("2026-12-20");
  const [checkOut, setCheckOut] = useState("2026-12-23");
  const [guests, setGuests] = useState(2);

  const [panoramaCategory, setPanoramaCategory] = useState<RoomCategory | null>(
    null
  );
  const [bookingCategory, setBookingCategory] = useState<RoomCategory | null>(
    null
  );

  if (isSupabaseMode && catalogLoading) {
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

  if (isSupabaseMode && catalogError) {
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

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] pb-28">
      {/* Top Luxury Navigation */}
      <header className="surface-glass sticky top-0 z-30 border-b">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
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
            <span className="font-editorial text-2xl font-bold tracking-wider text-[var(--accent-gold)]">
              {state.settings.logoText}
            </span>
            <span className="hidden text-sm font-semibold text-[var(--text-primary)] sm:inline">
              {loc(state.settings.hotelName)}
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-[var(--text-secondary)] md:flex">
            <a href="#rooms-catalog" className="hover:text-[var(--text-primary)]">
              {isAr ? "الأجنحة" : "Suites"}
            </a>
            <a href="#amenities-section" className="hover:text-[var(--text-primary)]">
              {isAr ? "المرافق والإفطار" : "Amenities"}
            </a>
            <a href="#gallery-section" className="hover:text-[var(--text-primary)]">
              {isAr ? "المعرض" : "Gallery"}
            </a>
            <a href="#location-section" className="hover:text-[var(--text-primary)]">
              {isAr ? "الموقع" : "Location"}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/demo"
              className="hidden items-center gap-1.5 rounded-full border border-[var(--accent-gold)]/45 bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-bold text-[var(--accent-gold)] hover:opacity-90 sm:inline-flex"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isAr ? "الديمو التفاعلي" : "Interactive Demo"}</span>
            </Link>
            <ThemeToggleButton compact />
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-bold"
            >
              {isAr ? "EN" : "AR"}
            </button>
            <a
              href="#rooms-catalog"
              className="btn-primary rounded-full px-4 py-2 text-xs font-bold"
            >
              {isAr ? "احجز الآن" : "Book Direct"}
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-12 px-4 pt-6 sm:px-6">
        {/* Hero Section */}
        <section className="surface-card squircle-lg relative overflow-hidden">
          <div className="relative h-[420px] sm:h-[500px]">
            {state.settings.heroImageUrl ? (
              <img
                src={state.settings.heroImageUrl}
                alt={loc(state.settings.hotelName)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full bg-zinc-900" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />

            <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-10">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                <MapPin className="h-3.5 w-3.5 text-amber-300" />
                <span>{loc(state.settings.city)}</span>
              </span>
              <h1 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">
                {loc(state.settings.hotelName)}
              </h1>
              <p className="mt-2 max-w-xl text-sm text-white/80 sm:text-base">
                {loc(state.settings.tagline)}
              </p>

              {/* Quick Booking Strip */}
              <div className="mt-6 grid gap-2.5 rounded-[20px] bg-white/15 p-3 backdrop-blur-xl sm:grid-cols-4">
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                  className="rounded-[12px] bg-white/90 px-3 py-2.5 text-xs font-semibold text-[#141416] outline-none"
                />
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  className="rounded-[12px] bg-white/90 px-3 py-2.5 text-xs font-semibold text-[#141416] outline-none"
                />
                <select
                  value={guests}
                  onChange={(e) => setGuests(Number(e.target.value))}
                  className="rounded-[12px] bg-white/90 px-3 py-2.5 text-xs font-semibold text-[#141416] outline-none"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {isAr ? "ضيوف" : "Guests"}
                    </option>
                  ))}
                </select>
                <a
                  href="#rooms-catalog"
                  className="btn-primary flex items-center justify-center rounded-[12px] py-2.5 text-xs font-bold"
                >
                  {isAr ? "تحقق من التوفر" : "Check Availability"}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Amenities & Breakfast Overview */}
        <section id="amenities-section" className="grid gap-4 sm:grid-cols-3">
          <div className="surface-card squircle-card p-5">
            <Wifi className="h-6 w-6 text-[var(--accent-gold)]" />
            <h3 className="mt-3 text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "إنترنت فائق وبوابة ذكية" : "5G Fiber & In-Room Smart Portal"}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {isAr
                ? "وصول فوري عبر QR لخدمة الغرف وطلبات الكونسيرج 24/7."
                : "Instant QR/NFC access to dining, concierge & live request tracking."}
            </p>
          </div>

          <div className="surface-card squircle-card p-5">
            <Coffee className="h-6 w-6 text-[var(--accent-gold)]" />
            <h3 className="mt-3 text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "بوفيه الإفطار الصباحي" : "Morning Atrium Buffet"}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {loc(state.settings.breakfastLocation)} • {state.settings.breakfastHours}
            </p>
          </div>

          <div className="surface-card squircle-card p-5">
            <ShieldCheck className="h-6 w-6 text-[var(--accent-gold)]" />
            <h3 className="mt-3 text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "أفضل سعر بالحجز المباشر" : "Best Direct-Rate Guarantee"}
            </h3>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {isAr
                ? "استخدم كود ROYAL15 لخصم 15% عند الحجز المباشر."
                : "Use promo code ROYAL15 for an instant 15% direct-booking privilege."}
            </p>
          </div>
        </section>

        {/* Room Catalog + 360° Viewer */}
        <RoomCatalog
          onOpen360={(cat) => setPanoramaCategory(cat)}
          onBookCategory={(cat) => setBookingCategory(cat)}
        />

        {/* Editorial Gallery */}
        <section id="gallery-section" className="space-y-4">
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            {isAr ? "لمحات من الفندق" : "Curated Spaces Gallery"}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {state.settings.galleryImages.map((src, idx) => (
              <div
                key={idx}
                className="surface-card overflow-hidden rounded-[20px]"
              >
                <img
                  src={src}
                  alt={`Hotel gallery ${idx + 1}`}
                  className="h-48 w-full object-cover transition duration-500 hover:scale-105"
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Location Card */}
        <section
          id="location-section"
          className="surface-card squircle-lg flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-gold)]">
              <MapPin className="h-4 w-4" />
              <span>{loc(state.settings.city)}</span>
            </div>
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              {loc(state.settings.address)}
            </h3>
            <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
              <Phone className="h-3.5 w-3.5" />
              <span className="font-mono">{state.settings.phone}</span>
            </p>
          </div>

          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              state.settings.address.en
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-xs font-bold"
          >
            <MapPin className="h-4 w-4" />
            <span>{isAr ? "فتح في خرائط جوجل" : "Open in Google Maps"}</span>
          </a>
        </section>
      </main>

      <PanoramicViewer360
        category={panoramaCategory}
        onClose={() => setPanoramaCategory(null)}
      />

      <DirectBookingModal
        category={bookingCategory}
        initialCheckIn={checkIn}
        initialCheckOut={checkOut}
        initialGuests={guests}
        onClose={() => setBookingCategory(null)}
      />
    </div>
  );
}
