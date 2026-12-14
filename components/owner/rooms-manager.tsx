"use client";

import React, { useState } from "react";
import { BedDouble, DoorClosed, Plus, Trash2 } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";

export interface OwnerRoomTypeDto {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  basePrice: number;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  bedType: string;
  viewType: string;
  amenities: string[];
  images: string[];
  cancellationPolicyAr: string;
  cancellationPolicyEn: string;
  isActive: boolean;
  sortOrder: number;
}

export interface OwnerPhysicalRoomDto {
  id: string;
  roomNumber: string;
  roomTypeId: string;
  floor: number;
  status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE" | "BLOCKED";
  notes: string | null;
  roomType: { id: string; nameAr: string; nameEn: string; slug: string };
}

export function RoomsManager({
  initialRoomTypes,
  initialRooms,
  currency,
  locale,
}: {
  initialRoomTypes: OwnerRoomTypeDto[];
  initialRooms: OwnerPhysicalRoomDto[];
  currency: string;
  locale: Locale;
}) {
  const t = getDictionary(locale);
  const [roomTypes, setRoomTypes] =
    useState<OwnerRoomTypeDto[]>(initialRoomTypes);
  const [rooms, setRooms] = useState<OwnerPhysicalRoomDto[]>(initialRooms);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add Room Type form
  const [slug, setSlug] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [basePrice, setBasePrice] = useState("1000");
  const [sizeSqm, setSizeSqm] = useState("45");
  const [bedType, setBedType] = useState("1 King Bed");
  const [viewType, setViewType] = useState("City View");
  const [imageUrl, setImageUrl] = useState("");
  const [panoramaUrl, setPanoramaUrl] = useState("");

  // Add Physical Room form
  const [roomNumber, setRoomNumber] = useState("");
  const [roomFloor, setRoomFloor] = useState("1");
  const [roomTypeId, setRoomTypeId] = useState(initialRoomTypes[0]?.id ?? "");

  async function refreshAll() {
    const [rtRes, rmRes] = await Promise.all([
      fetch("/api/owner/room-types", { cache: "no-store" }),
      fetch("/api/owner/rooms", { cache: "no-store" }),
    ]);
    if (rtRes.ok) {
      const rtData = (await rtRes.json()) as { roomTypes?: OwnerRoomTypeDto[] };
      if (rtData.roomTypes) setRoomTypes(rtData.roomTypes);
    }
    if (rmRes.ok) {
      const rmData = (await rmRes.json()) as { rooms?: OwnerPhysicalRoomDto[] };
      if (rmData.rooms) setRooms(rmData.rooms);
    }
  }

  async function handleCreateRoomType(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/room-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          nameAr,
          nameEn,
          descriptionAr: `${nameAr} — إقامة فاخرة في فندق القصر الملكي.`,
          descriptionEn: `${nameEn} — Luxury accommodation at Al-Qasr Royal Hotel.`,
          basePrice: Number(basePrice),
          maxAdults: 2,
          maxChildren: 1,
          sizeSqm: Number(sizeSqm),
          bedType,
          viewType,
          amenities: ["wifi_high_speed", "smart_tv", "espresso_machine"],
          images: [
            ...(imageUrl.trim() ? [imageUrl.trim()] : []),
            ...(panoramaUrl.trim()
              ? [`${panoramaUrl.trim().replace(/#panorama360$/, "")}#panorama360`]
              : []),
          ],
          cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
          cancellationPolicyEn: "Free cancellation up to 24 hours prior to arrival.",
          isActive: true,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to create room type");
        return;
      }
      setSlug("");
      setNameAr("");
      setNameEn("");
      setImageUrl("");
      setPanoramaUrl("");
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handlePriceUpdate(rt: OwnerRoomTypeDto, nextPrice: number) {
    if (!Number.isFinite(nextPrice) || nextPrice < 0) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/room-types/${rt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ basePrice: nextPrice }),
      });
      if (!res.ok) {
        setError("Failed to update room price");
        return;
      }
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleRoomTypeActive(rt: OwnerRoomTypeDto) {
    setBusy(true);
    setError(null);
    try {
      await fetch(`/api/owner/room-types/${rt.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !rt.isActive }),
      });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRoomType(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/room-types/${id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? "Cannot delete room type");
        return;
      }
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/owner/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomNumber,
          floor: Number(roomFloor),
          roomTypeId,
          status: "AVAILABLE",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to create room");
        return;
      }
      setRoomNumber("");
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleRoomStatusChange(
    room: OwnerPhysicalRoomDto,
    status: "AVAILABLE" | "MAINTENANCE" | "BLOCKED"
  ) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/rooms/${room.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok) {
        setError(data.error?.message ?? "Failed to update room status");
        return;
      }
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRoom(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/owner/rooms/${id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Cannot delete room");
        return;
      }
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      ) : null}

      {/* Section 1: Room Types & Pricing */}
      <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2.5 border-b border-[#E8E3DC] pb-4">
          <BedDouble className="h-5 w-5 text-[#C5A059]" />
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.ownerRoomTypesTitle}
          </h2>
        </div>

        <form
          onSubmit={handleCreateRoomType}
          className="grid gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:grid-cols-4"
        >
          <input
            type="text"
            dir="ltr"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (e.g. garden-suite)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="text"
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="الاسم بالعربية"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Name (English)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={1}
            step="0.01"
            required
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
            placeholder={`Price (${currency})`}
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs tabular-nums"
          />
          <input
            type="number"
            min={10}
            required
            value={sizeSqm}
            onChange={(e) => setSizeSqm(e.target.value)}
            placeholder="Size m²"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs tabular-nums"
          />
          <input
            type="text"
            required
            value={bedType}
            onChange={(e) => setBedType(e.target.value)}
            placeholder="Bed Type"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={imageUrl}
            dir="ltr"
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Image URL (https://...)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={panoramaUrl}
            dir="ltr"
            onChange={(e) => setPanoramaUrl(e.target.value)}
            placeholder="360° Panorama URL (https://...)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs sm:col-span-3"
          />
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5]"
          >
            <Plus className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>{t.ownerAddRoomType}</span>
          </button>
        </form>

        <div className="divide-y divide-[#E8E3DC]">
          {roomTypes.map((rt) => (
            <RoomTypeRow
              key={rt.id}
              rt={rt}
              currency={currency}
              locale={locale}
              busy={busy}
              onSavePrice={handlePriceUpdate}
              onToggleActive={handleToggleRoomTypeActive}
              onDelete={handleDeleteRoomType}
            />
          ))}
        </div>
      </section>

      {/* Section 2: Physical Rooms */}
      <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
        <div className="flex items-center gap-2.5 border-b border-[#E8E3DC] pb-4">
          <DoorClosed className="h-5 w-5 text-[#C5A059]" />
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.ownerPhysicalRoomsTitle}
          </h2>
        </div>

        <form
          onSubmit={handleCreateRoom}
          className="grid gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:grid-cols-4"
        >
          <input
            type="text"
            required
            value={roomNumber}
            onChange={(e) => setRoomNumber(e.target.value)}
            placeholder="Room # (e.g. 401)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          />
          <input
            type="number"
            required
            value={roomFloor}
            onChange={(e) => setRoomFloor(e.target.value)}
            placeholder="Floor"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs tabular-nums"
          />
          <select
            value={roomTypeId}
            onChange={(e) => setRoomTypeId(e.target.value)}
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
          >
            {roomTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {locale === "ar" ? rt.nameAr : rt.nameEn}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5]"
          >
            <Plus className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>{t.ownerAddRoom}</span>
          </button>
        </form>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => (
            <div
              key={rm.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-sm font-bold text-[#121212]">
                    #{rm.roomNumber}
                  </p>
                  <p className="text-[#5A5A5A]">
                    {locale === "ar" ? rm.roomType.nameAr : rm.roomType.nameEn} ·
                    Floor {rm.floor}
                  </p>
                </div>
                <span className="rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-semibold">
                  {rm.status}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <select
                  disabled={busy || rm.status === "OCCUPIED"}
                  value={rm.status === "OCCUPIED" ? "AVAILABLE" : rm.status}
                  onChange={(e) =>
                    void handleRoomStatusChange(
                      rm,
                      e.target.value as "AVAILABLE" | "MAINTENANCE" | "BLOCKED"
                    )
                  }
                  className="rounded-lg border border-[#E8E3DC] bg-[#FFFFFF] px-2 py-1 text-[11px] disabled:opacity-50"
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="BLOCKED">BLOCKED</option>
                </select>

                <button
                  type="button"
                  disabled={busy || rm.status === "OCCUPIED"}
                  onClick={() => void handleDeleteRoom(rm.id)}
                  aria-label="Delete room"
                  className="rounded-lg border border-[#E8E3DC] bg-[#FFFFFF] p-1.5 text-rose-700 disabled:opacity-40"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function RoomTypeRow({
  rt,
  currency,
  locale,
  busy,
  onSavePrice,
  onToggleActive,
  onDelete,
}: {
  rt: OwnerRoomTypeDto;
  currency: string;
  locale: Locale;
  busy: boolean;
  onSavePrice: (rt: OwnerRoomTypeDto, price: number) => Promise<void>;
  onToggleActive: (rt: OwnerRoomTypeDto) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [priceDraft, setPriceDraft] = useState(String(rt.basePrice));
  const t = getDictionary(locale);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-xs">
      <div>
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#121212]">
            {locale === "ar" ? rt.nameAr : rt.nameEn}
          </span>
          <code className="rounded bg-[#FAF8F5] px-1.5 py-0.5 text-[10px] text-[#5A5A5A]">
            {rt.slug}
          </code>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              rt.isActive
                ? "bg-emerald-50 text-emerald-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {rt.isActive ? t.statusEnabled : t.statusDisabled}
          </span>
        </div>
        <p className="mt-0.5 text-[#5A5A5A]">
          {rt.sizeSqm} {t.sqmUnit} · {rt.bedType} ·{" "}
          {formatCurrency(rt.basePrice, currency, locale)}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="number"
          min={0}
          step="0.01"
          value={priceDraft}
          onChange={(e) => setPriceDraft(e.target.value)}
          className="w-24 rounded-lg border border-[#E8E3DC] bg-[#FAF8F5] px-2.5 py-1.5 text-xs tabular-nums"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void onSavePrice(rt, Number(priceDraft))}
          className="rounded-full bg-[#121212] px-3 py-1.5 text-xs text-[#FAF8F5]"
        >
          {t.ownerSaveBtn}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onToggleActive(rt)}
          className="rounded-full border border-[#E8E3DC] px-3 py-1.5 text-xs text-[#121212]"
        >
          {rt.isActive ? t.statusDisabled : t.statusEnabled}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void onDelete(rt.id)}
          aria-label="Delete room type"
          className="rounded-full border border-[#E8E3DC] p-1.5 text-rose-700"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
