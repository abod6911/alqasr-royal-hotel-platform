import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Ban, CheckCircle2, Coffee, Search } from "lucide-react";
import { useHotelStore } from "../../contexts/HotelStoreContext";
import { useLanguage } from "../../contexts/LanguageContext";
import type { MenuCategoryKey } from "../../types/hotel";

const CATEGORIES: Array<{ key: MenuCategoryKey | "all"; ar: string; en: string }> = [
  { key: "all", ar: "الكل", en: "All" },
  { key: "breakfast", ar: "الإفطار", en: "Breakfast" },
  { key: "mains", ar: "الرئيسية", en: "Mains" },
  { key: "beverages", ar: "المشروبات", en: "Beverages" },
  { key: "desserts", ar: "الحلويات", en: "Desserts" },
];

interface KitchenStockManagerProps {
  canEditBuffet?: boolean;
}

export function KitchenStockManager({ canEditBuffet = true }: KitchenStockManagerProps) {
  const { state, upsertMenuItem, updateSettings } = useHotelStore();
  const { lang, loc, t } = useLanguage();
  const isAr = lang === "ar";

  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState<MenuCategoryKey | "all">("all");

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.menu.filter((item) => {
      if (catFilter !== "all" && item.category !== catFilter) return false;
      if (!q) return true;
      return (
        item.name.ar.toLowerCase().includes(q) ||
        item.name.en.toLowerCase().includes(q)
      );
    });
  }, [state.menu, query, catFilter]);

  const outOfStockCount = state.menu.filter((m) => !m.available).length;

  return (
    <div className="space-y-4">
      {/* Buffet Master Toggle */}
      <section className="surface-card squircle-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-[14px] ${
              state.settings.buffetAvailable
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-red-500/15 text-red-600 dark:text-red-400"
            }`}
          >
            <Coffee className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isAr ? "حالة البوفيه المفتوح" : "Open Buffet Availability"}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {state.settings.buffetAvailable
                ? isAr
                  ? "مفتوح ومتاح للطلب من بوابة الغرف"
                  : "Open and orderable from Guest Portal"
                : isAr
                ? "موقوف حالياً — يظهر مغلقاً للنزلاء"
                : "Paused — shown as closed to guests"}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: canEditBuffet ? 0.94 : 1 }}
          disabled={!canEditBuffet}
          title={!canEditBuffet ? t("staff.managerOnlyBuffet") : undefined}
          onClick={() => {
            if (!canEditBuffet) return;
            updateSettings({ buffetAvailable: !state.settings.buffetAvailable });
          }}
          className={`rounded-full px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
            state.settings.buffetAvailable
              ? "bg-red-500/15 text-red-600 hover:bg-red-500/25 dark:text-red-400"
              : "bg-emerald-600 text-white hover:bg-emerald-500"
          }`}
        >
          {state.settings.buffetAvailable
            ? isAr
              ? "إيقاف البوفيه مؤقتاً"
              : "Pause Buffet"
            : isAr
            ? "إعادة فتح البوفيه"
            : "Reopen Buffet"}
        </motion.button>
      </section>

      {/* Search + Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCatFilter(c.key)}
              className={`btn-tactile rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                catFilter === c.key
                  ? "btn-primary"
                  : "surface-card text-[var(--text-secondary)]"
              }`}
            >
              {isAr ? c.ar : c.en}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-red-500/12 px-3 py-1 text-xs font-bold text-red-600 dark:text-red-400">
            {isAr
              ? `نفذ من المخزون: ${outOfStockCount}`
              : `Out of Stock: ${outOfStockCount}`}
          </span>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? "بحث عن صنف..." : "Search dish..."}
              className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-surface)] py-1.5 ps-8 pe-3 text-xs outline-none"
            />
          </div>
        </div>
      </div>

      {/* Menu Stock Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredItems.map((item) => {
          const available = item.available;
          return (
            <motion.div
              key={item.id}
              layout
              className={`surface-card squircle-card flex items-center gap-3 p-3.5 transition ${
                !available ? "border-red-500/35 opacity-80" : ""
              }`}
            >
              <img
                src={item.imageUrl}
                alt={loc(item.name)}
                className={`h-16 w-16 shrink-0 rounded-[14px] bg-[var(--bg-muted)] object-cover ${
                  !available ? "grayscale" : ""
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-[var(--text-primary)]">
                  {loc(item.name)}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  {item.price} {state.settings.currency}
                </p>

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() =>
                    upsertMenuItem({ ...item, available: !item.available })
                  }
                  className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] py-1.5 text-xs font-bold transition ${
                    available
                      ? "bg-emerald-500/15 text-emerald-700 hover:bg-red-500/15 hover:text-red-600 dark:text-emerald-300"
                      : "bg-red-600 text-white hover:bg-emerald-600"
                  }`}
                >
                  {available ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isAr ? "متوفر — اضغط للنفاد" : "In Stock — Mark Out"}</span>
                    </>
                  ) : (
                    <>
                      <Ban className="h-3.5 w-3.5" />
                      <span>{isAr ? "نفذ من المخزون — إعادة" : "Out of Stock — Restore"}</span>
                    </>
                  )}
                </motion.button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
