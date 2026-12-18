import { useEffect, useState } from "react";
import { Clock, Coffee, Moon, Sun, UtensilsCrossed } from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type { HotelSettings } from "../../types/hotel";

interface TimeAwareHeroProps {
  settings: HotelSettings;
  roomNumber: string;
  onGoDining: (category?: "breakfast" | "mains") => void;
  onGoUpsells: () => void;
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
  onGoDining,
  onGoUpsells,
}: TimeAwareHeroProps) {
  const { t, loc } = useLanguage();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const mode = getEffectiveMode(settings);
  const breakfastCountdown = formatCountdown(10, 30);

  return (
    <section className="surface-card squircle-lg relative overflow-hidden p-5">
      {mode === "morning" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
              <Sun className="h-3.5 w-3.5" />
              <span>{t("hero.morningBadge")}</span>
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              #{roomNumber}
            </span>
          </div>

          <div>
            <p className="text-xs text-[var(--text-muted)]">{t("hero.breakfastEndsIn")}</p>
            <p className="mt-0.5 font-mono text-3xl font-bold tracking-tight text-[var(--text-primary)] tabular-nums">
              {breakfastCountdown}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {loc(settings.breakfastLocation)} • {settings.breakfastHours}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onGoDining("breakfast")}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-semibold"
          >
            <Coffee className="h-4 w-4" />
            <span>{t("hero.orderCoffee")}</span>
          </button>
        </div>
      )}

      {mode === "checkout" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-3 py-1 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
              <Clock className="h-3.5 w-3.5" />
              <span>{t("hero.checkoutBadge")}</span>
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              #{roomNumber}
            </span>
          </div>

          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {t("hero.needExtraTime")}
          </h2>

          <button
            type="button"
            onClick={onGoUpsells}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-semibold"
          >
            <Clock className="h-4 w-4" />
            <span>{t("hero.requestLateCheckout")}</span>
          </button>
        </div>
      )}

      {mode === "evening" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-500/15 px-3 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              <span>{t("hero.eveningBadge")}</span>
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              #{roomNumber}
            </span>
          </div>

          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {t("hero.eveningTitle")}
          </h2>

          <button
            type="button"
            onClick={() => onGoDining("mains")}
            className="btn-primary inline-flex w-full items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-semibold"
          >
            <UtensilsCrossed className="h-4 w-4" />
            <span>{t("hero.browseDinner")}</span>
          </button>
        </div>
      )}

      {mode === "night" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--text-primary)]">
              <Moon className="h-3.5 w-3.5" />
              <span>{t("hero.nightBadge")}</span>
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              #{roomNumber}
            </span>
          </div>
          <h2 className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
            {t("hero.nightTitle")}
          </h2>
        </div>
      )}
    </section>
  );
}
