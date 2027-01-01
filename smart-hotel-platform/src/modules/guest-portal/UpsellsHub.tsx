import { useMemo, useState } from "react";
import { ArrowUpRight, Clock, Crown, Gift, Loader2 } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { UpsellOffer } from "../../types/hotel";

interface UpsellsHubProps {
  upsells: UpsellOffer[];
  currency: string;
  onRequestUpsell: (offer: UpsellOffer) => void | Promise<void>;
}

type UpsellFilter = "all" | "stay" | "upgrades" | "services";

export function UpsellsHub({
  upsells,
  currency,
  onRequestUpsell,
}: UpsellsHubProps) {
  const { loc, t, lang } = useLanguage();
  const [filter, setFilter] = useState<UpsellFilter>("all");
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [confirmingOfferId, setConfirmingOfferId] = useState<string | null>(null);
  const [requestingId, setRequestingId] = useState<string | null>(null);

  const handleConfirmRequest = async (offer: UpsellOffer) => {
    if (requestingId) return;
    setRequestingId(offer.id);
    try {
      await onRequestUpsell(offer);
      setConfirmingOfferId(null);
    } finally {
      setRequestingId(null);
    }
  };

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

  const filters: Array<{ key: UpsellFilter; ar: string; en: string; fr: string; tr: string }> = [
    { key: "all", ar: "الكل", en: "All", fr: "Tout", tr: "Tümü" },
    { key: "stay", ar: "المغادرة والإقامة", en: "Stay & Checkout", fr: "Séjour & Départ", tr: "Konaklama & Çıkış" },
    { key: "upgrades", ar: "الترقيات", en: "Upgrades", fr: "Surclassements", tr: "Yükseltmeler" },
    { key: "services", ar: "خدمات خاصة", en: "Services", fr: "Services", tr: "Hizmetler" },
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
              onClick={() => {
                setFilter(f.key);
                setConfirmingOfferId(null);
              }}
              className={`btn-tactile shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ${
                active
                  ? "btn-primary shadow-xs"
                  : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {f[lang] || f.en}
            </button>
          );
        })}
      </div>

      {activeOffers.length === 0 ? (
        <div className="surface-card squircle-card flex flex-col items-center justify-center gap-2 p-8 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent-gold)]">
            <Crown className="h-5 w-5" />
          </span>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {lang === "ar"
              ? "لا توجد عروض متاحة في هذا القسم حالياً."
              : lang === "fr"
              ? "Aucune offre disponible pour le moment."
              : lang === "tr"
              ? "Şu anda bu kategoride teklif bulunmuyor."
              : "No offers are currently available in this category."}
          </p>
        </div>
      ) : (
      <div className="space-y-2.5">
        {activeOffers.map((offer) => {
          const Icon =
            offer.category === "late_checkout" || offer.category === "stay_extension"
              ? Clock
              : offer.category === "room_upgrade"
              ? Crown
              : Gift;
          const showImage = Boolean(offer.imageUrl) && !brokenImageIds[offer.id];
          const isConfirming = confirmingOfferId === offer.id;

          return (
            <div
              key={offer.id}
              className={`surface-card squircle-card space-y-3 p-3.5 transition ${
                isConfirming ? "border-[var(--border-strong)]" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                {showImage ? (
                  <img
                    src={offer.imageUrl}
                    alt={loc(offer.title)}
                    onError={() =>
                      setBrokenImageIds((prev) => ({ ...prev, [offer.id]: true }))
                    }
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

                    {!isConfirming && (
                      <button
                        type="button"
                        disabled={requestingId !== null}
                        onClick={() => setConfirmingOfferId(offer.id)}
                        className="btn-primary inline-flex min-h-[34px] items-center gap-1 rounded-full px-3.5 py-1 text-xs font-semibold disabled:opacity-60"
                      >
                        <span>{t("upsells.requestBtn")}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {isConfirming && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {t("upsells.confirmHint")}
                    </p>
                    <p className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                      {offer.price} {currency}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      disabled={requestingId !== null}
                      onClick={() => setConfirmingOfferId(null)}
                      className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:opacity-50"
                    >
                      {t("common.cancel")}
                    </button>
                    <button
                      type="button"
                      disabled={requestingId !== null}
                      onClick={() => void handleConfirmRequest(offer)}
                      className="btn-primary inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                    >
                      {requestingId === offer.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      )}
                      <span>{t("upsells.confirmBtn")}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}
    </section>
  );
}
