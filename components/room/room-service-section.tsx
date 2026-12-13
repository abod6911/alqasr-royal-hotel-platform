"use client";

import React, { useEffect, useState } from "react";
import { Minus, Plus, ShoppingBag, UtensilsCrossed, X } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";

interface MenuItemDto {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  price: number;
  imageUrl: string;
}

interface MenuCategoryDto {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  items: MenuItemDto[];
}

export interface RoomOrderDto {
  id: string;
  orderNumber: string;
  status: string;
  notes: string | null;
  totalAmount: string;
  createdAt: string;
  items: Array<{
    id: string;
    itemNameAr: string;
    itemNameEn: string;
    quantity: number;
    lineTotal: string;
  }>;
}

export function RoomServiceSection({
  roomNumber,
  currency,
  locale,
  orders,
  onOrderPlaced,
  onSessionRevoked,
}: {
  roomNumber: string;
  currency: string;
  locale: Locale;
  orders: RoomOrderDto[];
  onOrderPlaced: () => Promise<void>;
  onSessionRevoked: () => void;
}) {
  const t = getDictionary(locale);
  const [categories, setCategories] = useState<MenuCategoryDto[]>([]);
  const [activeCatId, setActiveCatId] = useState<string>("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/room/${encodeURIComponent(roomNumber)}/menu`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (res.status === 401) {
          onSessionRevoked();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          ok?: boolean;
          categories?: MenuCategoryDto[];
        };
        if (active && data.ok && data.categories) {
          setCategories(data.categories);
          setActiveCatId(data.categories[0]?.id ?? "");
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [roomNumber, onSessionRevoked]);

  const allItems = categories.flatMap((c) => c.items);
  const itemMap = new Map(allItems.map((i) => [i.id, i]));
  const cartEntries = Object.entries(cart).filter(([, qty]) => qty > 0);
  const cartCount = cartEntries.reduce((sum, [, qty]) => sum + qty, 0);
  const cartTotal = cartEntries.reduce((sum, [id, qty]) => {
    const item = itemMap.get(id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  function adjustQty(itemId: string, delta: number) {
    setCart((prev) => {
      const next = Math.max(0, Math.min(20, (prev[itemId] ?? 0) + delta));
      const copy = { ...prev };
      if (next === 0) delete copy[itemId];
      else copy[itemId] = next;
      return copy;
    });
  }

  async function handleSubmitOrder() {
    if (cartEntries.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/room/${encodeURIComponent(roomNumber)}/orders`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            notes: notes.trim() || undefined,
            items: cartEntries.map(([menuItemId, quantity]) => ({
              menuItemId,
              quantity,
            })),
          }),
        }
      );

      if (res.status === 401) {
        onSessionRevoked();
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Unable to submit order");
        return;
      }

      setCart({});
      setNotes("");
      setCartOpen(false);
      await onOrderPlaced();
    } catch {
      setError("Network error while placing order");
    } finally {
      setSubmitting(false);
    }
  }

  const activeCategory =
    categories.find((c) => c.id === activeCatId) ?? categories[0];

  const trackerSteps = ["PENDING", "PREPARING", "DELIVERING", "COMPLETED"];

  return (
    <section className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
            <UtensilsCrossed className="h-4 w-4" />
          </span>
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.roomServiceTitle}
          </h2>
        </div>

        {cartCount > 0 ? (
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#121212] px-3.5 py-1.5 text-xs font-medium text-[#FAF8F5]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#C5A059]" />
            <span className="tabular-nums">{cartCount}</span>
          </button>
        ) : null}
      </div>

      {/* Category Pills */}
      {categories.length > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCatId(cat.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                cat.id === activeCategory?.id
                  ? "bg-[#121212] text-[#FAF8F5]"
                  : "border border-[#E8E3DC] bg-[#FAF8F5] text-[#5A5A5A]"
              }`}
            >
              {locale === "ar" ? cat.nameAr : cat.nameEn}
            </button>
          ))}
        </div>
      ) : null}

      {/* Menu Items */}
      <div className="space-y-3">
        {(activeCategory?.items ?? []).map((item) => {
          const qty = cart[item.id] ?? 0;
          return (
            <div
              key={item.id}
              className="flex gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3"
            >
              <img
                src={item.imageUrl}
                alt={locale === "ar" ? item.nameAr : item.nameEn}
                className="h-20 w-20 shrink-0 rounded-lg object-cover"
              />
              <div className="flex flex-1 flex-col justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-[#121212]">
                    {locale === "ar" ? item.nameAr : item.nameEn}
                  </h3>
                  <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5A5A5A]">
                    {locale === "ar" ? item.descriptionAr : item.descriptionEn}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#121212] tabular-nums">
                    {formatCurrency(item.price, currency, locale)}
                  </span>

                  <div className="flex items-center gap-2">
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => adjustQty(item.id, -1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center text-xs font-semibold tabular-nums">
                          {qty}
                        </span>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => adjustQty(item.id, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#121212] text-[#FAF8F5]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Order Status Tracker */}
      {orders.length > 0 ? (
        <div className="space-y-3 border-t border-[#E8E3DC] pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
            {t.roomActiveOrdersTitle}
          </h3>
          {orders.map((order) => {
            const currentIdx = trackerSteps.indexOf(order.status);
            return (
              <div
                key={order.id}
                className="space-y-2 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#121212]">
                    {order.orderNumber}
                  </span>
                  <span className="rounded-full border border-[#C5A059]/40 bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#121212]">
                    {t.orderStatusLabels[order.status] ?? order.status}
                  </span>
                </div>

                {currentIdx >= 0 ? (
                  <div className="grid grid-cols-4 gap-1 pt-1">
                    {trackerSteps.map((st, idx) => (
                      <div key={st} className="space-y-1 text-center">
                        <div
                          className={`h-1.5 rounded-full ${
                            idx <= currentIdx ? "bg-[#C5A059]" : "bg-[#E8E3DC]"
                          }`}
                        />
                        <span className="block truncate text-[10px] text-[#5A5A5A]">
                          {t.orderStatusLabels[st]}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}

                <p className="text-end font-semibold text-[#121212] tabular-nums">
                  {formatCurrency(order.totalAmount, currency, locale)}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Floating Cart Bar */}
      {cartCount > 0 && !cartOpen ? (
        <div className="fixed inset-x-4 bottom-4 z-30 mx-auto max-w-md">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex w-full items-center justify-between rounded-full bg-[#121212] px-5 py-3.5 text-xs font-medium text-[#FAF8F5] shadow-xl"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-[#C5A059]" />
              <span>
                {cartCount} {t.roomCartItemsCount}
              </span>
            </span>
            <span className="font-semibold tabular-nums">
              {formatCurrency(cartTotal, currency, locale)}
            </span>
          </button>
        </div>
      ) : null}

      {/* Cart Drawer */}
      {cartOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#121212]/55 p-3 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E8E3DC] pb-3">
              <h3 className="font-editorial text-lg font-semibold text-[#121212]">
                {t.roomCartTitle}
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-full border border-[#E8E3DC] p-1.5 text-[#5A5A5A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error ? (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </p>
            ) : null}

            <ul className="max-h-56 space-y-2 overflow-y-auto text-xs">
              {cartEntries.map(([id, qty]) => {
                const item = itemMap.get(id);
                if (!item) return null;
                return (
                  <li key={id} className="flex items-center justify-between">
                    <span>
                      <strong className="tabular-nums">{qty}×</strong>{" "}
                      {locale === "ar" ? item.nameAr : item.nameEn}
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatCurrency(item.price * qty, currency, locale)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.roomCartNotesPlaceholder}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs text-[#121212] focus:border-[#C5A059] focus:outline-none"
            />

            <div className="flex items-center justify-between border-t border-[#E8E3DC] pt-3 text-sm font-semibold">
              <span>{t.totalAmountLabel}</span>
              <span className="tabular-nums">
                {formatCurrency(cartTotal, currency, locale)}
              </span>
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitOrder()}
              className="w-full rounded-full bg-[#121212] px-5 py-3 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
            >
              {submitting ? t.roomSubmittingOrderBtn : t.roomSubmitOrderBtn}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
