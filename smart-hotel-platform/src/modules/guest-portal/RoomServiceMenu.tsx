import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Coffee,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Utensils,
  X,
} from "lucide-react";
import { useLanguage } from "../../contexts/LanguageContext";
import type {
  HotelSettings,
  MenuCategoryKey,
  MenuItem,
  OrderCartLine,
} from "../../types/hotel";

export interface BuffetCartRequest {
  mode: "table" | "in_room";
  guests: number;
  time: string;
  note: string;
  amount: number;
}

interface RoomServiceMenuProps {
  menu: MenuItem[];
  settings: HotelSettings;
  initialCategory?: MenuCategoryKey | "buffet" | "all";
  onPlaceOrder: (
    lines: OrderCartLine[],
    total: number,
    buffetBooking?: BuffetCartRequest | null
  ) => boolean | Promise<boolean>;
}

interface FlyingParticle {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  imageUrl?: string;
}

const CATEGORIES: Array<{
  key: MenuCategoryKey | "buffet" | "all";
  ar: string;
  en: string;
  fr: string;
  tr: string;
}> = [
  { key: "all", ar: "الكل", en: "All", fr: "Tout", tr: "Tümü" },
  { key: "buffet", ar: "البوفيه والإفطار", en: "Buffet", fr: "Buffet", tr: "Büfe" },
  { key: "breakfast", ar: "فطور الغرفة", en: "Breakfast", fr: "Petit-déjeuner", tr: "Kahvaltı" },
  { key: "mains", ar: "الرئيسية", en: "Mains", fr: "Plats", tr: "Ana Yemekler" },
  { key: "beverages", ar: "المشروبات", en: "Drinks", fr: "Boissons", tr: "İçecekler" },
  { key: "desserts", ar: "الحلويات", en: "Desserts", fr: "Desserts", tr: "Tatlılar" },
];

const BUFFET_TIMES = ["07:30", "08:30", "09:30", "10:00"];

export function RoomServiceMenu({
  menu,
  settings,
  initialCategory,
  onPlaceOrder,
}: RoomServiceMenuProps) {
  const { loc, t, lang } = useLanguage();
  const prefersReducedMotion = useReducedMotion() ?? false;
  const [selectedCategory, setSelectedCategory] = useState<MenuCategoryKey | "buffet" | "all">(
    initialCategory ?? "all"
  );
  const [brokenImageIds, setBrokenImageIds] = useState<Record<string, boolean>>({});
  const [cart, setCart] = useState<Record<string, { qty: number; notes: string }>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [fakeOrderAck, setFakeOrderAck] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Buffet inline selection state
  const [buffetMode, setBuffetMode] = useState<"table" | "in_room">("table");
  const [buffetGuests, setBuffetGuests] = useState(2);
  const [buffetTime, setBuffetTime] = useState("08:30");
  const [buffetNote, setBuffetNote] = useState("");
  const [buffetInCart, setBuffetInCart] = useState<BuffetCartRequest | null>(null);

  // Cinematic fly-to-cart state
  const cartBarRef = useRef<HTMLButtonElement | null>(null);
  const flyerTimersRef = useRef<number[]>([]);
  const [flyers, setFlyers] = useState<FlyingParticle[]>([]);
  const [cartPulseKey, setCartPulseKey] = useState(0);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    const timers = flyerTimersRef.current;
    return () => {
      for (const timerId of timers) {
        window.clearTimeout(timerId);
      }
      timers.length = 0;
    };
  }, []);

  const triggerFlyAnimation = (
    event: React.MouseEvent<HTMLButtonElement>,
    imageUrl?: string
  ) => {
    if (prefersReducedMotion) return;
    const startRect = event.currentTarget.getBoundingClientRect();
    const targetRect = cartBarRef.current?.getBoundingClientRect();
    const targetX = targetRect
      ? targetRect.left + targetRect.width / 2
      : window.innerWidth / 2;
    const targetY = targetRect
      ? targetRect.top + targetRect.height / 2
      : window.innerHeight - 140;

    const id = Date.now() + Math.random();
    setFlyers((prev) => [
      ...prev,
      {
        id,
        startX: startRect.left + startRect.width / 2,
        startY: startRect.top + startRect.height / 2,
        targetX,
        targetY,
        imageUrl,
      },
    ]);

    const timerId = window.setTimeout(() => {
      setFlyers((prev) => prev.filter((p) => p.id !== id));
      setCartPulseKey((k) => k + 1);
      flyerTimersRef.current = flyerTimersRef.current.filter((tId) => tId !== timerId);
    }, 620);
    flyerTimersRef.current.push(timerId);
  };

  const visibleMenu = useMemo(() => {
    if (selectedCategory === "buffet") return [];
    return menu.filter(
      (item) => selectedCategory === "all" || item.category === selectedCategory
    );
  }, [menu, selectedCategory]);

  const cartLines = useMemo<OrderCartLine[]>(() => {
    return Object.entries(cart)
      .filter(([, entry]) => entry.qty > 0)
      .map(([itemId, entry]) => {
        const found = menu.find((m) => m.id === itemId && m.available);
        if (!found) return null;
        return {
          itemId: found.id,
          name: found.name,
          quantity: entry.qty,
          unitPrice: found.price,
          notes: entry.notes.trim() || undefined,
        };
      })
      .filter(Boolean) as OrderCartLine[];
  }, [cart, menu]);

  const foodCount = cartLines.reduce((acc, line) => acc + line.quantity, 0);
  const totalCount = foodCount + (buffetInCart ? 1 : 0);
  const foodTotal = cartLines.reduce(
    (acc, line) => acc + line.unitPrice * line.quantity,
    0
  );
  const totalAmount = foodTotal + (buffetInCart?.amount ?? 0);

  const updateQty = (
    itemId: string,
    delta: number,
    event?: React.MouseEvent<HTMLButtonElement>,
    imageUrl?: string
  ) => {
    if (delta > 0 && event) {
      triggerFlyAnimation(event, imageUrl);
    }
    setCart((prev) => {
      const current = prev[itemId] ?? { qty: 0, notes: "" };
      const nextQty = Math.max(0, current.qty + delta);
      return {
        ...prev,
        [itemId]: { ...current, qty: nextQty },
      };
    });
  };

  const updateNote = (itemId: string, notes: string) => {
    setCart((prev) => {
      const current = prev[itemId] ?? { qty: 1, notes: "" };
      return {
        ...prev,
        [itemId]: { ...current, notes },
      };
    });
  };

  const handleAddBuffet = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!settings.buffetAvailable || settings.breakfastMode === "none") return;
    triggerFlyAnimation(event);
    const amount =
      settings.breakfastMode === "paid_buffet"
        ? settings.breakfastPrice * buffetGuests
        : 0;
    setBuffetInCart({
      mode: buffetMode,
      guests: buffetGuests,
      time: buffetTime,
      note: buffetNote.trim(),
      amount,
    });
  };

  const handleCheckout = async () => {
    if (totalCount === 0 || !fakeOrderAck || submittingOrder) return;
    setSubmittingOrder(true);
    try {
      const accepted = await onPlaceOrder(cartLines, totalAmount, buffetInCart);
      if (accepted) {
        setCart({});
        setBuffetInCart(null);
        setBuffetNote("");
        setFakeOrderAck(false);
        setCartOpen(false);
      }
    } finally {
      setSubmittingOrder(false);
    }
  };

  const showBuffetCard =
    settings.breakfastMode !== "none" &&
    (selectedCategory === "all" || selectedCategory === "buffet");

  return (
    <div className="space-y-4 pb-36">
      {/* Category Pills */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {CATEGORIES.map((cat) => {
          const active = selectedCategory === cat.key;
          return (
            <motion.button
              key={cat.key}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setSelectedCategory(cat.key)}
              className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? "btn-primary shadow-sm"
                  : "surface-card text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {cat[lang] || cat.en}
            </motion.button>
          );
        })}
      </div>

      {/* Buffet Booking Card (with fly-to-cart) */}
      {showBuffetCard && (
        <section className="surface-card squircle-card space-y-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Coffee className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t("dining.buffetTitle")}
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {settings.breakfastHours} • {loc(settings.breakfastLocation)}
                </p>
              </div>
            </div>

            {!settings.buffetAvailable ? (
              <span className="rounded-full bg-red-500/12 px-2.5 py-1 text-[10px] font-bold text-red-600 dark:text-red-400">
                {t("dining.buffetPaused")}
              </span>
            ) : (
              <span className="rounded-full bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {settings.breakfastMode === "free_buffet"
                  ? t("common.free")
                  : `${settings.breakfastPrice} ${settings.currency}`}
              </span>
            )}
          </div>

          {settings.buffetAvailable && (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBuffetMode("table")}
                  className={`btn-tactile rounded-[11px] border py-2 text-xs font-semibold ${
                    buffetMode === "table"
                      ? "btn-primary border-transparent"
                      : "border-[var(--border-strong)] text-[var(--text-secondary)]"
                  }`}
                >
                  {t("dining.buffetTable")}
                </button>
                <button
                  type="button"
                  onClick={() => setBuffetMode("in_room")}
                  className={`btn-tactile rounded-[11px] border py-2 text-xs font-semibold ${
                    buffetMode === "in_room"
                      ? "btn-primary border-transparent"
                      : "border-[var(--border-strong)] text-[var(--text-secondary)]"
                  }`}
                >
                  {t("dining.buffetRoom")}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={buffetGuests}
                  onChange={(e) => setBuffetGuests(Number(e.target.value))}
                  className="rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold outline-none"
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n} {t("common.guests")}
                    </option>
                  ))}
                </select>
                <select
                  value={buffetTime}
                  onChange={(e) => setBuffetTime(e.target.value)}
                  className="rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 font-mono text-xs font-semibold outline-none"
                >
                  {BUFFET_TIMES.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={buffetNote}
                onChange={(e) => setBuffetNote(e.target.value)}
                placeholder={t("dining.itemNotePlaceholder")}
                className="w-full rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs outline-none"
              />

              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleAddBuffet}
                className="btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-[12px] py-2.5 text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t("dining.addBuffetToCart")}</span>
              </motion.button>
            </div>
          )}
        </section>
      )}

      {/* Menu Items List */}
      <div className="space-y-3">
        {selectedCategory !== "buffet" && visibleMenu.length === 0 && (
          <div className="surface-card squircle-card flex flex-col items-center justify-center gap-2 p-8 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-muted)] text-[var(--text-muted)]">
              <Utensils className="h-5 w-5" />
            </span>
            <p className="text-xs font-medium text-[var(--text-muted)]">
              {lang === "ar"
                ? "لا توجد أصناف متاحة في هذا القسم حالياً."
                : lang === "fr"
                ? "Aucun plat disponible dans cette catégorie."
                : lang === "tr"
                ? "Bu kategoride henüz ürün bulunmuyor."
                : "No dishes are currently listed in this category."}
            </p>
          </div>
        )}

        {visibleMenu.map((item) => {
          const inCart = cart[item.id]?.qty ?? 0;
          const outOfStock = !item.available;
          const imgBroken = Boolean(brokenImageIds[item.id]) || !item.imageUrl;

          return (
            <motion.article
              key={item.id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: outOfStock ? 0.6 : 1, y: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="surface-card squircle-card overflow-hidden p-3"
            >
              <div className="flex gap-3">
                <div className="relative shrink-0">
                  {imgBroken ? (
                    <div className="flex h-24 w-24 items-center justify-center rounded-[16px] bg-[var(--bg-muted)] text-[var(--text-muted)]">
                      <Utensils className="h-7 w-7 opacity-60" />
                    </div>
                  ) : (
                    <img
                      src={item.imageUrl}
                      alt={loc(item.name)}
                      onError={() =>
                        setBrokenImageIds((prev) => ({ ...prev, [item.id]: true }))
                      }
                      className={`h-24 w-24 rounded-[16px] bg-[var(--bg-muted)] object-cover ${
                        outOfStock ? "grayscale" : ""
                      }`}
                    />
                  )}
                  {outOfStock && (
                    <span className="absolute inset-x-1 bottom-1 rounded-full bg-red-600/90 px-1.5 py-0.5 text-center text-[9px] font-bold text-white">
                      {t("dining.outOfStock")}
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      {loc(item.name)}
                    </h4>
                    <span className="shrink-0 text-xs font-bold text-[var(--accent-gold)]">
                      {item.price} {settings.currency}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {item.dietaryTags[0] && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                          {item.dietaryTags[0]}
                        </span>
                      )}
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {item.prepMinutes}m
                      </span>
                    </div>

                    {outOfStock ? (
                      <span className="rounded-full bg-red-500/12 px-3 py-1.5 text-[11px] font-bold text-red-600 dark:text-red-400">
                        {t("dining.outOfStock")}
                      </span>
                    ) : inCart === 0 ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={(e) => updateQty(item.id, 1, e, item.imageUrl)}
                        className="btn-primary inline-flex min-h-[36px] items-center gap-1 rounded-full px-3.5 py-1 text-xs font-semibold"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{t("dining.addToCart")}</span>
                      </motion.button>
                    ) : (
                      <div className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-soft)] px-2 py-1">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={() => updateQty(item.id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </motion.button>
                        <span className="min-w-[16px] text-center text-xs font-bold tabular-nums">
                          {inCart}
                        </span>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          onClick={(e) => updateQty(item.id, 1, e, item.imageUrl)}
                          className="btn-primary flex h-7 w-7 items-center justify-center rounded-full"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </motion.button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {inCart > 0 && !outOfStock && (
                <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2.5">
                  <input
                    type="text"
                    value={cart[item.id]?.notes ?? ""}
                    onChange={(e) => updateNote(item.id, e.target.value)}
                    placeholder={t("dining.itemNotePlaceholder")}
                    className="w-full rounded-[10px] bg-[var(--bg-muted)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
                  />
                </div>
              )}
            </motion.article>
          );
        })}
      </div>

      {/* Cinematic Flying Dish Particles */}
      {flyers.map((p) => {
        const midX = (p.startX + p.targetX) / 2;
        const midY = Math.min(p.startY, p.targetY) - 90;
        return (
          <motion.div
            key={p.id}
            initial={{ x: p.startX - 18, y: p.startY - 18, scale: 1, opacity: 1 }}
            animate={{
              x: [p.startX - 18, midX - 18, p.targetX - 18],
              y: [p.startY - 18, midY - 18, p.targetY - 18],
              scale: [1, 1.25, 0.35],
              opacity: [1, 1, 0.2],
            }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed left-0 top-0 z-[70] flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border-2 border-white shadow-xl"
            style={{ backgroundColor: "var(--accent-primary)" }}
          >
            {p.imageUrl ? (
              <img src={p.imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <Coffee className="h-4 w-4 text-white" />
            )}
          </motion.div>
        );
      })}

      {/* Floating Cart Bar (positioned cleanly above Bottom Navigation) */}
      <AnimatePresence>
        {totalCount > 0 && (
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.92 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.92 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="pointer-events-none fixed inset-x-0 bottom-24 z-30 flex justify-center px-4"
          >
            <motion.button
              ref={cartBarRef}
              key={cartPulseKey}
              type="button"
              initial={{ scale: 1.06 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 20 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setCartOpen(true)}
              className="btn-primary pointer-events-auto flex w-full max-w-[448px] items-center justify-between rounded-[18px] px-4 py-3.5 text-sm font-bold shadow-[var(--shadow-float)]"
            >
              <span className="inline-flex items-center gap-2">
                <ShoppingBag className="h-4 w-4" />
                <span>
                  {t("dining.viewCart")} ({totalCount})
                </span>
              </span>
              <span className="tabular-nums">
                {totalAmount === 0 ? t("common.free") : `${totalAmount} ${settings.currency}`}
              </span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Spring-Animated Cart Review Sheet */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 90, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 90, opacity: 0, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              className="surface-elevated w-full max-w-md rounded-t-[28px] p-5 sm:rounded-[26px]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <div className="flex items-center gap-2">
                  <Utensils className="h-4 w-4 text-[var(--accent-gold)]" />
                  <h3 className="text-base font-bold text-[var(--text-primary)]">
                    {t("dining.reviewOrder")}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCartOpen(false)}
                  className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--accent-soft)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 max-h-[38vh] space-y-2.5 overflow-y-auto">
                {buffetInCart && (
                  <div className="flex items-start justify-between gap-2 rounded-[14px] bg-amber-500/12 p-3">
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {buffetInCart.mode === "table"
                          ? t("dining.buffetTable")
                          : t("dining.buffetRoom")}{" "}
                        ({buffetInCart.guests} {t("common.guests")})
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {buffetInCart.time}
                        {buffetInCart.note ? ` • ${buffetInCart.note}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold tabular-nums">
                        {buffetInCart.amount === 0
                          ? t("common.free")
                          : `${buffetInCart.amount} ${settings.currency}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBuffetInCart(null)}
                        className="text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {cartLines.map((line) => (
                  <div
                    key={line.itemId}
                    className="flex items-start justify-between gap-2 rounded-[14px] bg-[var(--bg-muted)] p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {loc(line.name)} × {line.quantity}
                      </p>
                      {line.notes && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                          {line.notes}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-xs font-bold tabular-nums">
                      {line.unitPrice * line.quantity} {settings.currency}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3 text-sm font-bold">
                <span>{t("common.total")}</span>
                <span className="tabular-nums">
                  {totalAmount === 0 ? t("common.free") : `${totalAmount} ${settings.currency}`}
                </span>
              </div>

              {/* Anti-Fake-Order Accountability Notice */}
              <div className="mt-3 space-y-2 rounded-[14px] border border-amber-500/35 bg-amber-500/10 p-3">
                <div className="flex items-start gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>{t("dining.fakeOrderWarning")}</span>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={fakeOrderAck}
                    onChange={(e) => setFakeOrderAck(e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent-primary)]"
                  />
                  <span>{t("dining.fakeOrderAck")}</span>
                </label>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                disabled={!fakeOrderAck || submittingOrder}
                onClick={handleCheckout}
                className="btn-primary mt-4 inline-flex w-full items-center justify-center gap-2 rounded-[16px] py-3.5 text-sm font-bold disabled:opacity-40"
              >
                {submittingOrder && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{t("dining.placeOrder")}</span>
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
