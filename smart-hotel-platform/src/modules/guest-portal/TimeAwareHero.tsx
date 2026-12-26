import { useEffect, useState } from "react";
import { Clock, Coffee, Moon, Sun, UtensilsCrossed } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { HotelSettings } from "../../types/hotel";

interface TimeAwareHeroProps {
  settings: HotelSettings;
  roomNumber: string;
  suiteName?: string;
  showUpsells?: boolean;
  onGoDining: (category?: "breakfast" | "mains") => void;
  onGoUpsells: () => void;
}

function parseBreakfastClosingTime(hoursLabel: string): { hour: number; minute: number } {
  const matches = hoursLabel.match(/\b(\d{1,2}):(\d{2})\b/g);
  if (matches && matches.length >= 2) {
    const [hh, mm] = matches[matches.length - 1].split(":").map(Number);
    if (Number.isFinite(hh) && Number.isFinite(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return { hour: hh, minute: mm };
    }
  }
  return { hour: 10, minute: 30 };
}

function getEffectiveMode(
  settings: HotelSettings
): "morning" | "checkout" | "evening" | "night" {
  const hour = new Date().getHours();
  if (hour >= 6 && hour < 10) return "morning";
  if (hour >= settings.preCheckoutStartHour && hour < settings.preCheckoutEndHour) {
    return "checkout";
  }
  if (hour >= 18 && hour < 24) return "evening";
  return "night";
}

function formatCountdown(targetHour: number, targetMin: number): string {
  const now = new Date();
  const target = new Date(now);
  target.setHours(targetHour, targetMin, 0, 0);
  if (target <= now) {
    return "00:00:00";
  }
  const diffSec = Math.floor((target.getTime() - now.getTime()) / 1000);
  const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
  const s = String(diffSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function TimeAwareHero({
  settings,
  roomNumber,
  suiteName,
  showUpsells = true,
  onGoDining,
  onGoUpsells,
}: TimeAwareHeroProps) {
  const { t, loc } = useLanguage();
  const [, setTick] = useState(0);

  const mode = getEffectiveMode(settings);
  const closingTime = parseBreakfastClosingTime(settings.breakfastHours);
  const breakfastCountdown = formatCountdown(closingTime.hour, closingTime.minute);

  useEffect(() => {
    const intervalMs = mode === "morning" ? 1000 : 60_000;
    const id = window.setInterval(() => setTick((n) => n + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [mode]);

  const badgeIcon =
    mode === "morning" ? (
      <Sun className="h-3.5 w-3.5 text-amber-300" />
    ) : mode === "checkout" ? (
      <Clock className="h-3.5 w-3.5 text-sky-300" />
    ) : mode === "evening" ? (
      <UtensilsCrossed className="h-3.5 w-3.5 text-amber-300" />
    ) : (
      <Moon className="h-3.5 w-3.5 text-amber-200" />
    );

  const badgeText =
    mode === "morning"
      ? t("hero.morningBadge")
      : mode === "checkout"
      ? t("hero.checkoutBadge")
      : mode === "evening"
      ? t("hero.eveningBadge")
      : t("hero.nightBadge");

  return (
    <section className="squircle-lg relative overflow-hidden shadow-[var(--shadow-card)]">
      {settings.heroImageUrl ? (
        <img
          src={settings.heroImageUrl}
          alt={loc(settings.hotelName)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[#141416]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/30" />

      <div className="relative flex min-h-[192px] flex-col justify-between gap-4 p-5 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1 text-[11px] font-semibold backdrop-blur-md">
            {badgeIcon}
            <span>{badgeText}</span>
          </span>
          <span className="rounded-full bg-black/35 px-2.5 py-1 font-mono text-[11px] font-bold backdrop-blur-md">
            #{roomNumber}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            {suiteName && (
              <p className="text-[11px] font-medium text-white/75">{suiteName}</p>
            )}

            {mode === "morning" ? (
              <div className="mt-0.5 flex items-baseline gap-2.5">
                <span className="font-mono text-2xl font-bold tracking-tight tabular-nums">
                  {breakfastCountdown}
                </span>
                <span className="text-xs text-white/80">
                  {t("hero.breakfastEndsIn")}
                </span>
              </div>
            ) : (
              <h2 className="mt-0.5 text-xl font-bold tracking-tight">
                {mode === "checkout"
                  ? t("hero.needExtraTime")
                  : mode === "evening"
                  ? t("hero.eveningTitle")
                  : t("hero.nightTitle")}
              </h2>
            )}
          </div>

          {mode === "morning" && settings.breakfastMode !== "none" && (
            <button
              type="button"
              onClick={() => onGoDining("breakfast")}
              className="btn-tactile inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#141416] shadow-md hover:bg-white/95"
            >
              <Coffee className="h-3.5 w-3.5" />
              <span>{t("hero.orderCoffee")}</span>
            </button>
          )}

          {mode === "checkout" && showUpsells && (
            <button
              type="button"
              onClick={onGoUpsells}
              className="btn-tactile inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#141416] shadow-md hover:bg-white/95"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{t("hero.requestLateCheckout")}</span>
            </button>
          )}

          {mode === "evening" && (
            <button
              type="button"
              onClick={() => onGoDining("mains")}
              className="btn-tactile inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#141416] shadow-md hover:bg-white/95"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>{t("hero.browseDinner")}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
