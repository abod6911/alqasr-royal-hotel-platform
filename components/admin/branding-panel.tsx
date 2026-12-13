"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Palette } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";

export interface BrandingSettingsDto {
  nameAr: string;
  nameEn: string;
  taglineAr: string | null;
  taglineEn: string | null;
  logoUrl: string | null;
  currency: string;
  primaryColor: string;
  accentColor: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string | null;
}

export function BrandingPanel({
  initialBranding,
  locale,
}: {
  initialBranding: BrandingSettingsDto;
  locale: Locale;
}) {
  const router = useRouter();
  const t = getDictionary(locale);
  const [form, setForm] = useState<BrandingSettingsDto>(initialBranding);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);

    try {
      const res = await fetch("/api/admin/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to save branding");
        return;
      }
      setSavedMsg(t.ownerSavedMsg);
      router.refresh();
    } catch {
      setError("Network error while saving branding");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
      <div className="mb-5 flex items-center gap-2.5 border-b border-[#E8E3DC] pb-4">
        <Palette className="h-5 w-5 text-[#C5A059]" />
        <div>
          <h2 className="font-editorial text-lg font-semibold text-[#121212]">
            {t.adminBrandingTitle}
          </h2>
          <p className="text-xs text-[#5A5A5A]">{t.adminBrandingSubtitle}</p>
        </div>
      </div>

      {error ? (
        <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      ) : null}
      {savedMsg ? (
        <p className="mb-4 flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4" />
          <span>{savedMsg}</span>
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Name (Arabic)</span>
          <input
            type="text"
            required
            value={form.nameAr}
            onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Name (English)</span>
          <input
            type="text"
            dir="ltr"
            required
            value={form.nameEn}
            onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Tagline (Arabic)</span>
          <input
            type="text"
            value={form.taglineAr ?? ""}
            onChange={(e) => setForm({ ...form, taglineAr: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Tagline (English)</span>
          <input
            type="text"
            dir="ltr"
            value={form.taglineEn ?? ""}
            onChange={(e) => setForm({ ...form, taglineEn: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Logo URL</span>
          <input
            type="text"
            dir="ltr"
            value={form.logoUrl ?? ""}
            onChange={(e) => setForm({ ...form, logoUrl: e.target.value || null })}
            placeholder="https://..."
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Currency (ISO 4217)</span>
          <input
            type="text"
            dir="ltr"
            maxLength={3}
            required
            value={form.currency}
            onChange={(e) =>
              setForm({ ...form, currency: e.target.value.toUpperCase() })
            }
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Contact Phone</span>
          <input
            type="text"
            dir="ltr"
            required
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Contact Email</span>
          <input
            type="email"
            dir="ltr"
            required
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Primary Color</span>
          <input
            type="text"
            dir="ltr"
            value={form.primaryColor}
            onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">Accent Color</span>
          <input
            type="text"
            dir="ltr"
            value={form.accentColor}
            onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          />
        </label>

        <div className="sm:col-span-2 flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#121212] px-6 py-2.5 text-xs font-medium text-[#FAF8F5] hover:bg-[#2A2A2A] disabled:opacity-50"
          >
            {t.adminSaveBranding}
          </button>
        </div>
      </form>
    </section>
  );
}
