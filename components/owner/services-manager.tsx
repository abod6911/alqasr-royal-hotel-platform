"use client";

import React, { useState } from "react";
import { CheckCircle2, Plus, ShieldAlert, UtensilsCrossed, Wifi } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";

export interface OwnerMenuCategoryDto {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  isActive: boolean;
  items: Array<{
    id: string;
    categoryId: string;
    nameAr: string;
    nameEn: string;
    price: number;
    isAvailable: boolean;
  }>;
}

export interface OwnerServicesSettingsDto {
  wifiSsid: string;
  checkInTime: string;
  checkOutTime: string;
  directoryInfo: {
    conciergeExtension: string;
    roomServiceExtension: string;
    housekeepingExtension: string;
    spaHours: string;
    breakfastHours: string;
  };
}

export function ServicesManager({
  initialCategories,
  initialSettings,
  flags,
  currency,
  locale,
}: {
  initialCategories: OwnerMenuCategoryDto[];
  initialSettings: OwnerServicesSettingsDto;
  flags: {
    enable_room_service: boolean;
    enable_in_room_wifi_portal: boolean;
  };
  currency: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const [categories, setCategories] =
    useState<OwnerMenuCategoryDto[]>(initialCategories);
  const [settings, setSettings] =
    useState<OwnerServicesSettingsDto>(initialSettings);
  const [newWifiPassword, setNewWifiPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add item form
  const [itemCatId, setItemCatId] = useState(initialCategories[0]?.id ?? "");
  const [itemNameAr, setItemNameAr] = useState("");
  const [itemNameEn, setItemNameEn] = useState("");
  const [itemPrice, setItemPrice] = useState("75");

  async function refreshMenu() {
    const res = await fetch("/api/owner/menu/categories", { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      categories?: OwnerMenuCategoryDto[];
    };
    if (data.categories) setCategories(data.categories);
  }

  async function handleAddMenuItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemCatId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/menu/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryId: itemCatId,
          nameAr: itemNameAr,
          nameEn: itemNameEn,
          price: Number(itemPrice),
          isAvailable: true,
        }),
      });
      if (!res.ok) {
        setError("Failed to add menu item");
        return;
      }
      setItemNameAr("");
      setItemNameEn("");
      await refreshMenu();
    } finally {
      setBusy(false);
    }
  }

  async function toggleItemAvailability(
    itemId: string,
    currentAvailable: boolean
  ) {
    setBusy(true);
    try {
      await fetch(`/api/owner/menu/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: !currentAvailable }),
      });
      await refreshMenu();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/owner/settings/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wifiSsid: settings.wifiSsid,
          ...(newWifiPassword.trim()
            ? { wifiPassword: newWifiPassword.trim() }
            : {}),
          checkInTime: settings.checkInTime,
          checkOutTime: settings.checkOutTime,
          directoryInfo: settings.directoryInfo,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to save Wi-Fi & directory settings");
        return;
      }
      setNewWifiPassword("");
      setSavedMsg(t.ownerSavedMsg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      ) : null}

      {/* Room Service Menu Management */}
      <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
          <div className="flex items-center gap-2.5">
            <UtensilsCrossed className="h-5 w-5 text-[#C5A059]" />
            <h2 className="font-editorial text-lg font-semibold text-[#121212]">
              {t.ownerServicesMenuTitle}
            </h2>
          </div>

          {!flags.enable_room_service ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>{t.ownerManagedByAdminBadge}</span>
            </span>
          ) : null}
        </div>

        <form
          onSubmit={handleAddMenuItem}
          className="grid gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:grid-cols-5"
        >
          <select
            value={itemCatId}
            onChange={(e) => setItemCatId(e.target.value)}
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {locale === "ar" ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={itemNameAr}
            onChange={(e) => setItemNameAr(e.target.value)}
            placeholder="اسم الصنف (عربي)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            required
            value={itemNameEn}
            onChange={(e) => setItemNameEn(e.target.value)}
            placeholder="Item Name (English)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            step="0.01"
            required
            value={itemPrice}
            onChange={(e) => setItemPrice(e.target.value)}
            placeholder={`Price (${currency})`}
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs tabular-nums"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5]"
          >
            <Plus className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>Add Item</span>
          </button>
        </form>

        <div className="space-y-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4"
            >
              <h3 className="mb-3 text-sm font-semibold text-[#121212]">
                {locale === "ar" ? cat.nameAr : cat.nameEn}
              </h3>
              <div className="divide-y divide-[#E8E3DC] rounded-xl border border-[#E8E3DC] bg-[#FFFFFF]">
                {cat.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-[#121212]">
                        {locale === "ar" ? item.nameAr : item.nameEn}
                      </p>
                      <p className="text-[#5A5A5A] tabular-nums">
                        {formatCurrency(item.price, currency, locale)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void toggleItemAvailability(item.id, item.isAvailable)
                      }
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                        item.isAvailable
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.isAvailable ? t.statusEnabled : t.statusDisabled}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Wi-Fi & Guest Directory */}
      <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
          <div className="flex items-center gap-2.5">
            <Wifi className="h-5 w-5 text-[#C5A059]" />
            <h2 className="font-editorial text-lg font-semibold text-[#121212]">
              {t.ownerWifiDirectoryTitle}
            </h2>
          </div>

          {!flags.enable_in_room_wifi_portal ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-900">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>{t.ownerManagedByAdminBadge}</span>
            </span>
          ) : null}
        </div>

        {savedMsg ? (
          <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{savedMsg}</span>
          </p>
        ) : null}

        <form onSubmit={handleSaveSettings} className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">Wi-Fi SSID</span>
            <input
              type="text"
              dir="ltr"
              required
              value={settings.wifiSsid}
              onChange={(e) =>
                setSettings({ ...settings, wifiSsid: e.target.value })
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              Rotate Wi-Fi Password (leave blank to keep current)
            </span>
            <input
              type="password"
              value={newWifiPassword}
              onChange={(e) => setNewWifiPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {t.roomBreakfastHours}
            </span>
            <input
              type="text"
              value={settings.directoryInfo.breakfastHours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  directoryInfo: {
                    ...settings.directoryInfo,
                    breakfastHours: e.target.value,
                  },
                })
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">{t.roomSpaHours}</span>
            <input
              type="text"
              value={settings.directoryInfo.spaHours}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  directoryInfo: {
                    ...settings.directoryInfo,
                    spaHours: e.target.value,
                  },
                })
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {t.footerCheckIn}
            </span>
            <input
              type="text"
              value={settings.checkInTime}
              onChange={(e) =>
                setSettings({ ...settings, checkInTime: e.target.value })
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {t.footerCheckOut}
            </span>
            <input
              type="text"
              value={settings.checkOutTime}
              onChange={(e) =>
                setSettings({ ...settings, checkOutTime: e.target.value })
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm"
            />
          </label>

          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#121212] px-6 py-2.5 text-xs font-medium text-[#FAF8F5]"
            >
              {t.ownerSaveBtn}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
