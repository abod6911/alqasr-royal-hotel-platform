"use client";

import React, { useState } from "react";
import { Bath, Droplets, Sparkles, Wrench } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export interface RoomHousekeepingDto {
  id: string;
  requestType: "CLEANING" | "TOWELS" | "AMENITIES" | "MAINTENANCE";
  status: string;
  notes: string | null;
  createdAt: string;
}

export function HousekeepingSection({
  roomNumber,
  locale,
  requests,
  onRequestCreated,
  onSessionRevoked,
}: {
  roomNumber: string;
  locale: Locale;
  requests: RoomHousekeepingDto[];
  onRequestCreated: () => Promise<void>;
  onSessionRevoked: () => void;
}) {
  const t = getDictionary(locale);
  const [selectedType, setSelectedType] =
    useState<RoomHousekeepingDto["requestType"]>("CLEANING");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tiles = [
    { type: "CLEANING" as const, label: t.roomHkCleaning, icon: Sparkles },
    { type: "TOWELS" as const, label: t.roomHkTowels, icon: Bath },
    { type: "AMENITIES" as const, label: t.roomHkAmenities, icon: Droplets },
    { type: "MAINTENANCE" as const, label: t.roomHkMaintenance, icon: Wrench },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/room/${encodeURIComponent(roomNumber)}/housekeeping`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestType: selectedType,
            notes: notes.trim() || undefined,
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
        setError(data.error?.message ?? "Unable to send request");
        return;
      }

      setNotes("");
      await onRequestCreated();
    } catch {
      setError("Network error while sending housekeeping request");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 shadow-sm">
      <div className="flex items-center gap-2.5 border-b border-[#E8E3DC] pb-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
          <Sparkles className="h-4 w-4" />
        </span>
        <h2 className="font-editorial text-lg font-semibold text-[#121212]">
          {t.roomHousekeepingTitle}
        </h2>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-2.5">
          {tiles.map((tile) => {
            const Icon = tile.icon;
            const active = selectedType === tile.type;
            return (
              <button
                key={tile.type}
                type="button"
                onClick={() => setSelectedType(tile.type)}
                className={`flex items-center gap-2 rounded-xl border p-3 text-start text-xs font-medium transition-colors ${
                  active
                    ? "border-[#121212] bg-[#121212] text-[#FAF8F5]"
                    : "border-[#E8E3DC] bg-[#FAF8F5] text-[#121212]"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-[#C5A059]" : "text-[#C5A059]"
                  }`}
                />
                <span>{tile.label}</span>
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.roomHousekeepingNotesPlaceholder}
          className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs text-[#121212] focus:border-[#C5A059] focus:outline-none"
        />

        {error ? <p className="text-xs text-rose-700">{error}</p> : null}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-full bg-[#121212] px-5 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
        >
          {t.roomHkSubmitBtn}
        </button>
      </form>

      {requests.length > 0 ? (
        <div className="space-y-2 border-t border-[#E8E3DC] pt-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A5A5A]">
            {t.roomActiveHkTitle}
          </h3>
          {requests.map((r) => {
            const label =
              tiles.find((x) => x.type === r.requestType)?.label ?? r.requestType;
            return (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-xs"
              >
                <span className="font-medium text-[#121212]">{label}</span>
                <span className="rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#121212]">
                  {t.hkStatusLabels[r.status] ?? r.status}
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
