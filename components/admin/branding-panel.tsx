"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CheckCircle2, ExternalLink, Palette, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveSiteConfig } from "@/lib/live-config/client";
import { computeContrastForeground } from "@/lib/live-config/theme";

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
  checkInTime?: string;
  checkOutTime?: string;
}

const THEME_PRESETS = [
  {
    id: "obsidian-gold",
    labelAr: "الأوبسيديان والذهب",
    labelEn: "Obsidian & Gold",
    primaryColor: "#121212",
    accentColor: "#C5A059",
  },
  {
    id: "royal-emerald",
    labelAr: "الزمرد الملكي",
    labelEn: "Royal Emerald",
    primaryColor: "#0F2F28",
    accentColor: "#C9A24D",
  },
  {
    id: "midnight-sapphire",
    labelAr: "الياقوت الداكن",
    labelEn: "Midnight Sapphire",
    primaryColor: "#0F172A",
    accentColor: "#D4AF37",
  },
  {
    id: "desert-bronze",
    labelAr: "البرونز الصحراوي",
    labelEn: "Desert Bronze",
    primaryColor: "#3D2B1F",
    accentColor: "#C58F56",
  },
];

const CURRENCIES = ["SAR", "USD", "AED", "EUR", "GBP"] as const;

export function BrandingPanel({
  initialBranding,
  locale,
}: {
  initialBranding: BrandingSettingsDto;
  locale: Locale;
}) {
  const router = useRouter();
  const { publishLiveUpdate } = useLiveSiteConfig();
  const t = getDictionary(locale);
  const isAr = locale === "ar";

  const [form, setForm] = useState<BrandingSettingsDto>({
    ...initialBranding,
    checkInTime: initialBranding.checkInTime ?? "15:00",
    checkOutTime: initialBranding.checkOutTime ?? "12:00",
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function updateField<K extends keyof BrandingSettingsDto>(
    key: K,
    val: BrandingSettingsDto[K]
  ) {
    const nextForm = { ...form, [key]: val };
    setForm(nextForm);
    // Preview immediately in active CSS variables while editing
    if (key === "primaryColor" || key === "accentColor") {
      publishLiveUpdate({
        hotel: {
          primaryColor: nextForm.primaryColor,
          accentColor: nextForm.accentColor,
        },
      });
    }
  }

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
        branding?: BrandingSettingsDto & {
          cityAr?: string;
          cityEn?: string;
          countryAr?: string;
          countryEn?: string;
          addressAr?: string;
          addressEn?: string;
        };
        error?: { message?: string };
      };
      if (!res.ok || !data.ok) {
        setError(data.error?.message ?? "Failed to save branding");
        return;
      }

      const b = data.branding ?? form;
      publishLiveUpdate({
        hotel: {
          nameAr: b.nameAr,
          nameEn: b.nameEn,
          taglineAr: b.taglineAr ?? "",
          taglineEn: b.taglineEn ?? "",
          logoUrl: b.logoUrl ?? null,
          currency: b.currency,
          primaryColor: b.primaryColor,
          accentColor: b.accentColor,
          contactPhone: b.contactPhone,
          contactEmail: b.contactEmail,
          whatsappNumber: b.whatsappNumber ?? null,
          checkInTime: b.checkInTime ?? "15:00",
          checkOutTime: b.checkOutTime ?? "12:00",
        },
      });

      setSavedMsg(
        isAr
          ? "تم الحفظ وتحديث كامل الموقع فوراً في نفس اللحظة."
          : "Saved and synced across the entire site instantly."
      );
      router.refresh();
    } catch {
      setError("Network error while saving branding");
    } finally {
      setSaving(false);
    }
  }

  const previewFg = computeContrastForeground(form.primaryColor);

  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div className="flex items-center gap-2.5">
          <Palette className="h-5 w-5 text-[var(--brand-accent,#C5A059)]" />
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#121212]">
              {t.adminBrandingTitle}
            </h2>
            <p className="text-xs text-[#5A5A5A]">{t.adminBrandingSubtitle}</p>
          </div>
        </div>

        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#FAF8F5] px-3.5 py-1.5 text-xs font-medium text-[#121212] transition hover:border-[#121212]"
        >
          <span>{isAr ? "فتح الموقع للمشاهدة الفورية" : "Open Live Site"}</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
        </a>
      </div>

      {/* Live Instant Theme & Brand Preview */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5A5A5A]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            {isAr ? "معاينة حية للهوية الحالية" : "Live Brand Preview"}
          </span>
          <span className="text-[11px] font-medium tabular-nums text-[#5A5A5A]">
            {form.currency}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-4 py-3">
          <div className="flex items-center gap-3">
            {form.logoUrl ? (
              <img
                src={form.logoUrl}
                alt={form.nameEn}
                className="h-10 w-10 rounded-full border border-[#E8E3DC] object-cover"
              />
            ) : (
              <span
                className="flex h-10 w-10 items-center justify-center rounded-full border bg-[#FAF8F5]"
                style={{
                  borderColor: form.accentColor,
                  color: form.accentColor,
                }}
              >
                <Building2 className="h-4 w-4" />
              </span>
            )}
            <div>
              <p className="font-editorial text-sm font-semibold text-[#121212]">
                {isAr ? form.nameAr : form.nameEn}
              </p>
              <p className="text-[11px] text-[#5A5A5A]">
                {isAr ? form.taglineAr : form.taglineEn}
              </p>
            </div>
          </div>

          <span
            className="rounded-full px-4 py-1.5 text-xs font-medium"
            style={{
              backgroundColor: form.primaryColor,
              color: previewFg,
            }}
          >
            {isAr ? "احجز الآن" : "Book Now"}
          </span>
        </div>

        {/* One-Click Theme Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#5A5A5A]">
            {isAr ? "قوالب ألوان سريعة:" : "Quick Presets:"}
          </span>
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const next = {
                  ...form,
                  primaryColor: preset.primaryColor,
                  accentColor: preset.accentColor,
                };
                setForm(next);
                publishLiveUpdate({
                  hotel: {
                    primaryColor: preset.primaryColor,
                    accentColor: preset.accentColor,
                  },
                });
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-1 text-[11px] font-medium text-[#121212] transition hover:border-[#121212]"
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: preset.primaryColor }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: preset.accentColor }}
              />
              <span>{isAr ? preset.labelAr : preset.labelEn}</span>
            </button>
          ))}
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
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "اسم الفندق (عربي)" : "Hotel Name (Arabic)"}
          </span>
          <input
            type="text"
            required
            value={form.nameAr}
            onChange={(e) => updateField("nameAr", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "اسم الفندق (إنجليزي)" : "Hotel Name (English)"}
          </span>
          <input
            type="text"
            dir="ltr"
            required
            value={form.nameEn}
            onChange={(e) => updateField("nameEn", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "الشعار الترحيبي (عربي)" : "Tagline (Arabic)"}
          </span>
          <input
            type="text"
            value={form.taglineAr ?? ""}
            onChange={(e) => updateField("taglineAr", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "الشعار الترحيبي (إنجليزي)" : "Tagline (English)"}
          </span>
          <input
            type="text"
            dir="ltr"
            value={form.taglineEn ?? ""}
            onChange={(e) => updateField("taglineEn", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "رابط الشعار (Logo URL)" : "Logo URL (HTTPS or /)"}
          </span>
          <input
            type="text"
            dir="ltr"
            value={form.logoUrl ?? ""}
            onChange={(e) => updateField("logoUrl", e.target.value || null)}
            placeholder="https://..."
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "العملة الافتراضية" : "Currency (ISO 4217)"}
          </span>
          <select
            value={form.currency}
            onChange={(e) => updateField("currency", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "رقم الهاتف" : "Contact Phone"}
          </span>
          <input
            type="text"
            dir="ltr"
            required
            value={form.contactPhone}
            onChange={(e) => updateField("contactPhone", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "البريد الإلكتروني" : "Contact Email"}
          </span>
          <input
            type="email"
            dir="ltr"
            required
            value={form.contactEmail}
            onChange={(e) => updateField("contactEmail", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "وقت تسجيل الوصول" : "Check-in Time"}
          </span>
          <input
            type="text"
            dir="ltr"
            value={form.checkInTime ?? "15:00"}
            onChange={(e) => updateField("checkInTime", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "وقت المغادرة" : "Check-out Time"}
          </span>
          <input
            type="text"
            dir="ltr"
            value={form.checkOutTime ?? "12:00"}
            onChange={(e) => updateField("checkOutTime", e.target.value)}
            className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
          />
        </label>

        <div className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "اللون الأساسي للأزرار" : "Primary Brand Color"}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.primaryColor}
              onChange={(e) =>
                updateField("primaryColor", e.target.value.toUpperCase())
              }
              className="h-10 w-12 cursor-pointer rounded-xl border border-[#E8E3DC] bg-white p-1"
            />
            <input
              type="text"
              dir="ltr"
              value={form.primaryColor}
              onChange={(e) => updateField("primaryColor", e.target.value)}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
            />
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <span className="font-medium text-[#5A5A5A]">
            {isAr ? "اللون الذهبي / المميّز" : "Accent Color"}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={form.accentColor}
              onChange={(e) =>
                updateField("accentColor", e.target.value.toUpperCase())
              }
              className="h-10 w-12 cursor-pointer rounded-xl border border-[#E8E3DC] bg-white p-1"
            />
            <input
              type="text"
              dir="ltr"
              value={form.accentColor}
              onChange={(e) => updateField("accentColor", e.target.value)}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 font-mono text-sm text-[#121212]"
            />
          </div>
        </div>

        <div className="sm:col-span-2 flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[var(--brand-primary,#121212)] px-6 py-2.5 text-xs font-medium text-[var(--brand-primary-fg,#FAF8F5)] transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {saving
              ? isAr
                ? "جارٍ الحفظ والتحديث..."
                : "Saving & Syncing..."
              : t.adminSaveBranding}
          </button>
        </div>
      </form>
    </section>
  );
}
