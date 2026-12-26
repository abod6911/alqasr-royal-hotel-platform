import { BedDouble, Maximize2, RotateCw, Users } from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import type { RoomCategory } from "../../types/hotel";

interface RoomCatalogProps {
  onOpen360: (category: RoomCategory) => void;
  onBookCategory: (category: RoomCategory) => void;
}

export function RoomCatalog({ onOpen360, onBookCategory }: RoomCatalogProps) {
  const { state, dataMode } = useHotelStore();
  const isSupabaseMode = dataMode === "supabase";
  const { loc, lang } = useLanguage();
  const isAr = lang === "ar";

  return (
    <section id="rooms-catalog" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[var(--accent-gold)]">
            {isAr ? "الأجنحة والغرف" : "Suites & Accommodations"}
          </span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
            {isAr
              ? "اختر جناحك واستكشفه بتقنية 360°"
              : "Explore Suites in 360° & Book Direct"}
          </h2>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          {isSupabaseMode
            ? isAr
              ? "يتم تأكيد التوفر والسعر النهائي من خادم الفندق"
              : "Availability & final rate confirmed live by hotel server"
            : isAr
            ? "التوفر يتحدث لحظياً مع لوحة إدارة الغرف"
            : "Live inventory synced with Hotel Admin Grid"}
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {state.categories.map((cat) => {
          const availableCount = state.rooms.filter(
            (r) => r.categoryId === cat.id && r.status === "available"
          ).length;
          // In Supabase mode, `rooms` has zero anon SELECT policies — never falsely mark categories sold out.
          const soldOut = !isSupabaseMode && availableCount === 0;

          return (
            <article
              key={cat.id}
              className="surface-card squircle-lg flex flex-col overflow-hidden"
            >
              <div className="relative h-60 overflow-hidden">
                <img
                  src={cat.imageUrl}
                  alt={loc(cat.name)}
                  className="h-full w-full object-cover transition duration-500 hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-md ${
                      soldOut
                        ? "bg-red-600/85 text-white"
                        : "bg-black/65 text-white"
                    }`}
                  >
                    {isSupabaseMode
                      ? isAr
                        ? "حجز مباشر"
                        : "Direct Booking"
                      : soldOut
                      ? isAr
                        ? "محجوز بالكامل"
                        : "Unavailable"
                      : isAr
                      ? `متاح ${availableCount} غرف`
                      : `${availableCount} Available Now`}
                  </span>

                  <button
                    type="button"
                    onClick={() => onOpen360(cat)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-[#141416] shadow-md backdrop-blur-md transition hover:bg-white"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>{isAr ? "جولة 360°" : "360° View"}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-lg font-bold text-[var(--text-primary)]">
                      {loc(cat.name)}
                    </h3>
                    <div className="shrink-0 text-end">
                      <span className="text-lg font-bold tabular-nums text-[var(--accent-gold)]">
                        {cat.nightlyRate} {state.settings.currency}
                      </span>
                      <span className="block text-[11px] text-[var(--text-muted)]">
                        / {isAr ? "ليلة" : "night"}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {loc(cat.description)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-[var(--text-secondary)]">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                      {cat.capacity} {isAr ? "ضيوف" : "Guests"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <BedDouble className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                      {loc(cat.bedType)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                      {cat.sizeSqm} m²
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {cat.amenities.map((am, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-[var(--bg-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]"
                      >
                        {loc(am)}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex gap-2.5 border-t border-[var(--border-hairline)] pt-4">
                  <button
                    type="button"
                    onClick={() => onOpen360(cat)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-[14px] border border-[var(--border-strong)] px-4 py-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    <span>360°</span>
                  </button>
                  <button
                    type="button"
                    disabled={soldOut}
                    onClick={() => onBookCategory(cat)}
                    className="btn-primary flex-1 rounded-[14px] py-3 text-xs font-bold disabled:opacity-40"
                  >
                    {soldOut
                      ? isAr
                        ? "غير متاح حالياً"
                        : "Currently Unavailable"
                      : isAr
                      ? "احجز مباشرة"
                      : "Book Direct"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
