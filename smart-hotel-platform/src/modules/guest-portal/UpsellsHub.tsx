import { useMemo, useState } from "react";
import { ArrowUpRight, Clock, Crown, Gift } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { UpsellOffer } from "../../types/hotel";

interface UpsellsHubProps {
  upsells: UpsellOffer[];
  currency: string;
  onRequestUpsell: (offer: UpsellOffer) => void;
}

type UpsellFilter = "all" | "stay" | "upgrades" | "services";

export function UpsellsHub({
  upsells,
  currency,
  onRequestUpsell,
}: UpsellsHubProps) {
  const { loc, t, lang } = useLanguage();
  const isAr = lang === "ar";
  const [filter, setFilter] = useState<UpsellFilter>("all");

  const activeOffers = useMemo(() => {
    return upsells.filter((u) => {
      if (!u.available) return false;
      if (filter === "stay") {
        return u.category === "late_checkout" || u.category === "stay_extension";
      }
      if (filter === "upgrades") return u.category === "room_upgrade";
      if (filter === "services") {
        return u.category === "occasion_package" || u.category === "paid_service";
      }
      return true;
    });
  }, [upsells, filter]);

  const filters: Array<{ key: UpsellFilter; ar: string; en: string }> = [
    { key: "all", ar: "الكل", en: "All" },
    { key: "stay", ar: "المغادرة والإقامة", en: "Stay & Checkout" },
    { key: "upgrades", ar: "الترقيات", en: "Upgrades" },
    { key: "services", ar: "خدمات خاصة", en: "Services" },
  ];

  return (
    <section className="space-y-3.5">
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {filters.map((f) => {
          const active = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`btn-tactile shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${
                active
                  ? "btn-primary shadow-xs"
                  : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {isAr ? f.ar : f.en}
            </button>
          );
        })}
      </div>

      <div className="space-y-2.5">
        {activeOffers.map((offer) => {
          const Icon =
            offer.category === "late_checkout" || offer.category === "stay_extension"
              ? Clock
              : offer.category === "room_upgrade"
              ? Crown
              : Gift;

          return (
            <div
              key={offer.id}
              className="surface-card squircle-card flex items-center gap-3 p-3.5"
            >
              {offer.imageUrl ? (
                <img
                  src={offer.imageUrl}
                  alt={loc(offer.title)}
                  className="h-16 w-16 shrink-0 rounded-[14px] bg-[var(--bg-muted)] object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                  <Icon className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">
                    {loc(offer.title)}
                  </h4>
                  {offer.badge && (
                    <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-gold)]">
                      {loc(offer.badge)}
                    </span>
                  )}
                </div>

                <p className="mt-0.5 line-clamp-1 text-[11px] text-[var(--text-muted)]">
                  {loc(offer.description)}
                </p>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                      {offer.price} {currency}
                    </span>
                    {offer.originalPrice && (
                      <span className="text-xs text-[var(--text-muted)] line-through tabular-nums">
                        {offer.originalPrice} {currency}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRequestUpsell(offer)}
                    className="btn-primary inline-flex min-h-[34px] items-center gap-1 rounded-full px-3.5 py-1 text-xs font-semibold"
                  >
                    <span>{t("upsells.requestBtn")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
