import { ArrowUpRight, Clock, Crown, Gift } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { UpsellOffer } from "../../types/hotel";

interface UpsellsHubProps {
  upsells: UpsellOffer[];
  currency: string;
  onRequestUpsell: (offer: UpsellOffer) => void;
}

export function UpsellsHub({
  upsells,
  currency,
  onRequestUpsell,
}: UpsellsHubProps) {
  const { loc, t } = useLanguage();
  const activeOffers = upsells.filter((u) => u.available);

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-bold text-[var(--text-primary)]">
        {t("upsells.title")}
      </h3>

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
                  className="h-14 w-14 shrink-0 rounded-[14px] bg-[var(--bg-muted)] object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-[var(--accent-soft)] text-[var(--accent-gold)]">
                  <Icon className="h-5 w-5" />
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

                <div className="mt-2 flex items-center justify-between gap-2">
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
