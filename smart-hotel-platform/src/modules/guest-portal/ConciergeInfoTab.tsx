import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CalendarDays,
  Car,
  Check,
  ChevronDown,
  Coffee,
  ExternalLink,
  Loader2,
  MapPin,
  Search,
  Star,
} from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { sanitizeSafeUrl } from "../../services/securityService";
import type {
  CityGuidePlace,
  CityPlaceCategory,
  FaqItem,
  GuestRequest,
  HotelEvent,
  HotelSettings,
  LocalizedText,
} from "../../types/hotel";
import { QiblaCompassCard } from "./QiblaCompassCard";

interface ConciergeInfoTabProps {
  roomNumber: string;
  settings: HotelSettings;
  events: HotelEvent[];
  faqs: FaqItem[];
  cityGuide: CityGuidePlace[];
  requestsOverride?: GuestRequest[];
  onSubmitEventAsync?: (input: {
    title: LocalizedText;
    originalText: string;
  }) => Promise<{ ok: boolean; errorMessage?: string }>;
  onFeedback: (msg: string, kind?: "success" | "error") => void;
  onOpenBuffet: () => void;
}

const CITY_CATEGORIES: Array<{
  key: CityPlaceCategory | "all";
  ar: string;
  en: string;
  fr: string;
  tr: string;
}> = [
  { key: "all", ar: "الكل", en: "All", fr: "Tout", tr: "Tümü" },
  { key: "cafe", ar: "مقاهي", en: "Cafes", fr: "Cafés", tr: "Kafeler" },
  { key: "restaurant", ar: "مطاعم", en: "Restaurants", fr: "Restaurants", tr: "Restoranlar" },
  { key: "pharmacy", ar: "صيدليات", en: "Pharmacies", fr: "Pharmacies", tr: "Eczaneler" },
  { key: "landmark", ar: "معالم", en: "Landmarks", fr: "Sites", tr: "Mekanlar" },
];

type GuideTab = "prayer" | "city" | "events" | "faq";

const GUIDE_TABS: Array<{ key: GuideTab; ar: string; en: string; fr: string; tr: string }> = [
  { key: "prayer", ar: "القبلة", en: "Qibla", fr: "Qibla", tr: "Kıble" },
  { key: "city", ar: "المدينة", en: "City", fr: "Ville", tr: "Şehir" },
  { key: "events", ar: "الفعاليات", en: "Events", fr: "Agenda", tr: "Etkinlik" },
  { key: "faq", ar: "الأسئلة", en: "FAQ", fr: "FAQ", tr: "SSS" },
];

export function ConciergeInfoTab({
  roomNumber,
  settings,
  events,
  faqs,
  cityGuide,
  requestsOverride,
  onSubmitEventAsync,
  onFeedback,
  onOpenBuffet,
}: ConciergeInfoTabProps) {
  const { state, submitRequest } = useHotelStore();
  const { t, loc, lang } = useLanguage();

  const [guideTab, setGuideTab] = useState<GuideTab>("prayer");
  const [faqQuery, setFaqQuery] = useState("");
  const [openFaqId, setOpenFaqId] = useState<string | null>(faqs[0]?.id ?? null);
  const [cityFilter, setCityFilter] = useState<CityPlaceCategory | "all">("all");
  const [reservedEventIds, setReservedEventIds] = useState<Record<string, boolean>>({});
  const [reservingEventId, setReservingEventId] = useState<string | null>(null);

  const sourceRequests = requestsOverride ?? state.requests;

  const persistedReservedIds = useMemo(() => {
    const matched = new Set<string>();
    const roomMsgs = sourceRequests.filter(
      (r) =>
        r.roomNumber === roomNumber &&
        r.kind === "concierge_message" &&
        r.status !== "declined"
    );
    for (const ev of events) {
      if (
        roomMsgs.some(
          (r) =>
            (r.title?.ar && r.title.ar.includes(ev.title.ar)) ||
            (r.title?.en && r.title.en.includes(ev.title.en))
        )
      ) {
        matched.add(ev.id);
      }
    }
    return matched;
  }, [sourceRequests, roomNumber, events]);

  const safeReviewUrl = useMemo(
    () => sanitizeSafeUrl(settings.externalReviewLink),
    [settings.externalReviewLink]
  );

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    if (!q) return faqs;
    return faqs.filter(
      (f) =>
        loc(f.question).toLowerCase().includes(q) ||
        loc(f.answer).toLowerCase().includes(q)
    );
  }, [faqs, faqQuery, loc]);

  const filteredPlaces = useMemo(() => {
    return cityGuide.filter(
      (place) => cityFilter === "all" || place.category === cityFilter
    );
  }, [cityGuide, cityFilter]);

  const handleReserveEvent = async (ev: HotelEvent) => {
    if (reservingEventId) return;
    const title: LocalizedText = {
      ar: `حجز فعالية: ${ev.title.ar}`,
      en: `Event Booking: ${ev.title.en}`,
      fr: `Réservation : ${ev.title.fr ?? ev.title.en}`,
      tr: `Etkinlik: ${ev.title.tr ?? ev.title.en}`,
    };
    const originalText = `${loc(ev.title)} (${ev.timeLabel})`;

    if (onSubmitEventAsync) {
      setReservingEventId(ev.id);
      try {
        const res = await onSubmitEventAsync({ title, originalText });
        if (!res.ok) {
          onFeedback(res.errorMessage || t("guest.requestFailed"), "error");
          return;
        }
        setReservedEventIds((prev) => ({ ...prev, [ev.id]: true }));
        onFeedback(`${t("requests.sentTo")} ${t("dept.reception")}`, "success");
      } finally {
        setReservingEventId(null);
      }
      return;
    }

    const outcome = submitRequest({
      roomNumber,
      kind: "concierge_message",
      department: "reception",
      title,
      originalLang: lang,
      originalText,
    });
    if (!outcome.ok) {
      if (outcome.errorCode === "rate_limit_burst") {
        onFeedback(
          t("security.rateBurst").replace("{s}", String(outcome.retryAfterSeconds ?? 15)),
          "error"
        );
      } else if (outcome.errorCode === "rate_limit_duplicate") {
        onFeedback(
          t("security.rateDuplicate").replace(
            "{s}",
            String(outcome.retryAfterSeconds ?? 10)
          ),
          "error"
        );
      }
      return;
    }
    setReservedEventIds((prev) => ({ ...prev, [ev.id]: true }));
    onFeedback(`${t("requests.sentTo")} ${t("dept.reception")}`, "success");
  };

  return (
    <div className="space-y-4">
      {/* Segmented Single-View Switcher */}
      <div className="grid grid-cols-4 gap-1 rounded-full bg-[var(--bg-muted)] p-1">
        {GUIDE_TABS.map((tab) => {
          const active = guideTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setGuideTab(tab.key)}
              className={`btn-tactile rounded-full py-2 text-xs font-semibold transition ${
                active
                  ? "btn-primary shadow-xs"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab[lang] || tab.en}
            </button>
          );
        })}
      </div>

      {/* Prayer & Qibla */}
      {guideTab === "prayer" && (
        <QiblaCompassCard
          defaultLat={settings.latitude}
          defaultLng={settings.longitude}
        />
      )}

      {/* Hotel Events + Breakfast Shortcut */}
      {guideTab === "events" && (
        <div className="space-y-3">
          {settings.breakfastMode !== "none" && (
            <section className="surface-card squircle-card p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    <Coffee className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {t("concierge.breakfast")}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      {settings.breakfastHours} • {loc(settings.breakfastLocation)}
                    </p>
                  </div>
                </div>

                {!settings.buffetAvailable ? (
                  <span className="shrink-0 rounded-full bg-red-500/12 px-2.5 py-1 text-[10px] font-bold text-red-600 dark:text-red-400">
                    {t("dining.buffetPaused")}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {settings.breakfastMode === "free_buffet"
                      ? t("common.free")
                      : `${settings.breakfastPrice} ${settings.currency}`}
                  </span>
                )}
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={!settings.buffetAvailable}
                onClick={onOpenBuffet}
                className="btn-primary mt-3 w-full rounded-[12px] py-2.5 text-xs font-bold disabled:opacity-45"
              >
                {settings.buffetAvailable ? t("dining.buffetTitle") : t("dining.buffetPaused")}
              </motion.button>
            </section>
          )}

          <section className="surface-card squircle-card p-4">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[var(--accent-gold)]" />
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {t("concierge.events")}
              </h3>
            </div>
            <div className="space-y-2.5">
              {events.length === 0 ? (
                <p className="rounded-[14px] bg-[var(--bg-muted)]/60 p-5 text-center text-xs text-[var(--text-muted)]">
                  {lang === "ar"
                    ? "لا توجد فعاليات مجدولة حالياً."
                    : "No events are scheduled right now."}
                </p>
              ) : (
              events.map((ev) => {
                const reserved =
                  Boolean(reservedEventIds[ev.id]) || persistedReservedIds.has(ev.id);
                return (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3"
                  >
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-[var(--text-primary)]">
                        {loc(ev.title)}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--text-muted)]">
                        {loc(ev.dayTag)} • {ev.timeLabel} • {loc(ev.location)}
                      </span>
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      disabled={reserved || reservingEventId !== null}
                      onClick={() => handleReserveEvent(ev)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition disabled:opacity-60 ${
                        reserved
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                          : "btn-primary"
                      }`}
                    >
                      {reservingEventId === ev.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : reserved ? (
                        <span className="inline-flex items-center gap-1">
                          <Check className="h-3 w-3" />
                          {t("concierge.booked")}
                        </span>
                      ) : (
                        t("concierge.reserve")
                      )}
                    </motion.button>
                  </div>
                );
              }))}
            </div>
          </section>
        </div>
      )}

      {/* Smart City Guide */}
      {guideTab === "city" && (
      <section className="surface-card squircle-card p-4">
        <div className="mb-3 flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--accent-gold)]" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {t("concierge.cityGuide")}
          </h3>
        </div>

        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1">
          {CITY_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCityFilter(c.key)}
              className={`btn-tactile shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                cityFilter === c.key
                  ? "btn-primary"
                  : "bg-[var(--bg-muted)] text-[var(--text-secondary)]"
              }`}
            >
              {c[lang] || c.en}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {filteredPlaces.length === 0 ? (
            <p className="rounded-[14px] bg-[var(--bg-muted)]/60 p-5 text-center text-xs text-[var(--text-muted)]">
              {lang === "ar"
                ? "لا توجد أماكن مطابقة لهذا التصنيف."
                : "No places match this filter."}
            </p>
          ) : (
          filteredPlaces.map((place) => {
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              place.mapQuery
            )}`;
            const rideUrl = `https://m.uber.com/ul/?action=setPickup&pickup=my_location&dropoff[formatted_address]=${encodeURIComponent(
              place.mapQuery
            )}`;

            return (
              <div
                key={place.id}
                className="rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70 p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <h4 className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {loc(place.name)}
                    </h4>
                    {place.isFeaturedPartner && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                        <Award className="h-2.5 w-2.5" />
                        <span>{t("concierge.featuredPartner")}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-0.5 font-bold text-[var(--text-primary)]">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      {place.rating}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {place.distanceLabel}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex gap-2">
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-[var(--border-strong)] py-2 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>{t("concierge.directions")}</span>
                  </a>
                  <a
                    href={rideUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-tactile inline-flex flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-[var(--accent-soft)] py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <Car className="h-3.5 w-3.5" />
                    <span>{t("concierge.bookRide")}</span>
                  </a>
                </div>
              </div>
            );
          }))}
        </div>
      </section>
      )}

      {/* Searchable Smart FAQ with Spring Accordion */}
      {guideTab === "faq" && (
        <div className="space-y-3">
      <section className="surface-card squircle-card p-4">
        <h3 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
          {t("concierge.faq")}
        </h3>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={faqQuery}
            onChange={(e) => setFaqQuery(e.target.value)}
            placeholder={t("common.search")}
            className="w-full rounded-[12px] bg-[var(--bg-muted)] py-2.5 ps-9 pe-3 text-xs text-[var(--text-primary)] outline-none"
          />
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {filteredFaqs.length === 0 ? (
            <p className="rounded-[12px] bg-[var(--bg-muted)]/60 p-5 text-center text-xs text-[var(--text-muted)]">
              {lang === "ar"
                ? "لا توجد نتائج مطابقة لبحثك."
                : "No matching questions found."}
            </p>
          ) : (
          filteredFaqs.map((faq) => {
            const isOpen = openFaqId === faq.id;
            return (
              <div key={faq.id} className="py-2.5">
                <button
                  type="button"
                  onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                  className="flex w-full items-center justify-between gap-2 text-start text-xs font-semibold text-[var(--text-primary)]"
                >
                  <span>{loc(faq.question)}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ type: "spring", stiffness: 360, damping: 32 }}
                      className="overflow-hidden"
                    >
                      <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {loc(faq.answer)}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          }))}
        </div>
      </section>

      {safeReviewUrl && (
        <a
          href={safeReviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="surface-card squircle-card flex items-center justify-between p-4 text-sm font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-soft)]"
        >
          <span>{t("concierge.googleVisit")}</span>
          <ExternalLink className="h-4 w-4 text-[var(--text-muted)]" />
        </a>
      )}
        </div>
      )}
    </div>
  );
}
