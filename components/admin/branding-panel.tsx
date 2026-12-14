"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  ExternalLink,
  Film,
  MapPin,
  Palette,
  Sparkles,
} from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { useLiveSiteConfig } from "@/lib/live-config/client";
import { computeContrastForeground } from "@/lib/live-config/theme";
import {
  DEFAULT_SITE_CUSTOMIZATION,
  type AnimationIntensity,
  type ButtonRadiusStyle,
  type SiteCustomizationConfig,
} from "@/lib/public/types";

export interface BrandingSettingsDto {
  nameAr: string;
  nameEn: string;
  taglineAr: string | null;
  taglineEn: string | null;
  cityAr?: string;
  cityEn?: string;
  addressAr?: string;
  addressEn?: string;
  logoUrl: string | null;
  currency: string;
  primaryColor: string;
  accentColor: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string | null;
  checkInTime?: string;
  checkOutTime?: string;
  customization?: SiteCustomizationConfig;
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
    cityAr: initialBranding.cityAr ?? "الرياض",
    cityEn: initialBranding.cityEn ?? "Riyadh",
    addressAr: initialBranding.addressAr ?? "طريق الملك فهد، حي العليا، الرياض 12214",
    addressEn: initialBranding.addressEn ?? "King Fahd Road, Al Olaya, Riyadh 12214",
    checkInTime: initialBranding.checkInTime ?? "15:00",
    checkOutTime: initialBranding.checkOutTime ?? "12:00",
    customization: initialBranding.customization ?? DEFAULT_SITE_CUSTOMIZATION,
  });

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const custom = form.customization ?? DEFAULT_SITE_CUSTOMIZATION;

  function updateField<K extends keyof BrandingSettingsDto>(
    key: K,
    val: BrandingSettingsDto[K]
  ) {
    const nextForm = { ...form, [key]: val };
    setForm(nextForm);
    if (key === "primaryColor" || key === "accentColor") {
      publishLiveUpdate({
        hotel: {
          primaryColor: nextForm.primaryColor,
          accentColor: nextForm.accentColor,
        },
      });
    }
  }

  function updateCustom<K extends keyof SiteCustomizationConfig>(
    key: K,
    val: SiteCustomizationConfig[K]
  ) {
    const nextCustom: SiteCustomizationConfig = {
      ...custom,
      [key]: val,
    };
    setForm({ ...form, customization: nextCustom });
    if (key === "buttonRadius" || key === "animationStyle") {
      publishLiveUpdate({
        hotel: {
          customization: nextCustom,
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
        branding?: BrandingSettingsDto;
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
          cityAr: b.cityAr ?? form.cityAr ?? "الرياض",
          cityEn: b.cityEn ?? form.cityEn ?? "Riyadh",
          addressAr: b.addressAr ?? form.addressAr ?? "",
          addressEn: b.addressEn ?? form.addressEn ?? "",
          logoUrl: b.logoUrl ?? null,
          currency: b.currency,
          primaryColor: b.primaryColor,
          accentColor: b.accentColor,
          contactPhone: b.contactPhone,
          contactEmail: b.contactEmail,
          whatsappNumber: b.whatsappNumber ?? null,
          checkInTime: b.checkInTime ?? "15:00",
          checkOutTime: b.checkOutTime ?? "12:00",
          customization: b.customization ?? custom,
        },
      });

      setSavedMsg(
        isAr
          ? "تم الحفظ وتحديث كامل الموقع (الألوان، الأزرار، الفيديو، النصوص، الأسعار) فوراً!"
          : "Saved and synced across the entire site instantly!"
      );
      router.refresh();
    } catch {
      setError("Network error while saving branding");
    } finally {
      setSaving(false);
    }
  }

  const previewFg = computeContrastForeground(form.primaryColor);
  const previewRadius =
    custom.buttonRadius === "soft"
      ? "0.875rem"
      : custom.buttonRadius === "sharp"
        ? "0.375rem"
        : "9999px";

  return (
    <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-4 sm:p-6">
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
          className="btn-brand-outline inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium"
        >
          <span>{isAr ? "فتح الموقع للمشاهدة الفورية" : "Open Live Site"}</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
        </a>
      </div>

      {/* Live Brand Preview */}
      <div className="mb-6 overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5A5A5A]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            {isAr ? "معاينة حية للهوية والأزرار الحالية" : "Live Brand & Button Preview"}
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
            className="px-4 py-2 text-xs font-medium shadow-sm transition-all"
            style={{
              backgroundColor: form.primaryColor,
              color: previewFg,
              borderRadius: previewRadius,
            }}
          >
            {isAr ? custom.heroCtaLabelAr : custom.heroCtaLabelEn}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-[#5A5A5A]">
            {isAr ? "قوالب ألوان:" : "Presets:"}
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
              className="btn-brand-outline inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1 text-[11px] font-medium"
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
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Identity & Theme */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {isAr ? "اسم الفندق (عربي)" : "Hotel Name (Arabic)"}
            </span>
            <input
              type="text"
              required
              value={form.nameAr}
              onChange={(e) => updateField("nameAr", e.target.value)}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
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
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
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
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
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
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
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
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {isAr ? "العملة الافتراضية" : "Currency"}
            </span>
            <select
              value={form.currency}
              onChange={(e) => updateField("currency", e.target.value)}
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 font-mono text-sm text-[#121212]"
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 font-mono text-sm text-[#121212]"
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 font-mono text-sm text-[#121212]"
              />
            </div>
          </div>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {isAr ? "شكل الأزرار في الموقع" : "Button Corner Style"}
            </span>
            <select
              value={custom.buttonRadius}
              onChange={(e) =>
                updateCustom("buttonRadius", e.target.value as ButtonRadiusStyle)
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
            >
              <option value="pill">{isAr ? "دائري فاخر (Pill)" : "Luxury Pill"}</option>
              <option value="soft">{isAr ? "حواف ناعمة (Soft)" : "Soft Rounded"}</option>
              <option value="sharp">{isAr ? "كلاسيكي محدد (Classic)" : "Classic Architectural"}</option>
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#5A5A5A]">
              {isAr ? "مستوى الحركة والأنيمشن" : "Animation Motion Level"}
            </span>
            <select
              value={custom.animationStyle}
              onChange={(e) =>
                updateCustom("animationStyle", e.target.value as AnimationIntensity)
              }
              className="w-full rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2.5 text-sm text-[#121212]"
            >
              <option value="expressive">
                {isAr ? "حركة حية ناعمة (Expressive)" : "Expressive Luxury Motion"}
              </option>
              <option value="subtle">
                {isAr ? "هادئ خفيف (Subtle)" : "Subtle"}
              </option>
              <option value="minimal">
                {isAr ? "بدون أنيمشن (Minimal)" : "Minimal / Reduced"}
              </option>
            </select>
          </label>
        </div>

        {/* 2. Hero Video & Entrance Showcase */}
        <div className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-3">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
              <h3 className="text-sm font-semibold text-[#121212]">
                {isAr
                  ? "فيديو وصورة بداية الموقع (Hero Video)"
                  : "Hero Welcome Video & Media"}
              </h3>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#121212]">
              <input
                type="checkbox"
                checked={custom.heroVideoEnabled}
                onChange={(e) =>
                  updateCustom("heroVideoEnabled", e.target.checked)
                }
                className="h-4 w-4 accent-[#121212]"
              />
              <span>
                {isAr ? "تشغيل فيديو الترحيب في الواجهة" : "Enable Hero Video"}
              </span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-[#5A5A5A]">
                {isAr
                  ? "رابط الفيديو (MP4 / WebM أو رابط YouTube / Vimeo)"
                  : "Video URL (Direct MP4/WebM or YouTube / Vimeo)"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.heroVideoUrl ?? ""}
                onChange={(e) =>
                  updateCustom("heroVideoUrl", e.target.value || null)
                }
                placeholder="https://.../hotel-tour.mp4 or https://youtu.be/..."
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#121212]"
              />
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="font-medium text-[#5A5A5A]">
                {isAr
                  ? "صورة غلاف الواجهة (تظهر كخلفية أو أثناء تحميل الفيديو)"
                  : "Hero Fallback / Poster Image URL"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.heroImageUrl}
                onChange={(e) => updateCustom("heroImageUrl", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-sm text-[#121212]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "عنوان فرعي أعلى الواجهة (عربي)" : "Hero Eyebrow (Arabic)"}
              </span>
              <input
                type="text"
                value={custom.heroEyebrowAr}
                onChange={(e) => updateCustom("heroEyebrowAr", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm text-[#121212]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "عنوان فرعي أعلى الواجهة (إنجليزي)" : "Hero Eyebrow (English)"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.heroEyebrowEn}
                onChange={(e) => updateCustom("heroEyebrowEn", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm text-[#121212]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "نص زر الحجز الرئيسي (عربي)" : "Main CTA Text (Arabic)"}
              </span>
              <input
                type="text"
                value={custom.heroCtaLabelAr}
                onChange={(e) => updateCustom("heroCtaLabelAr", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm text-[#121212]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "نص زر الحجز الرئيسي (إنجليزي)" : "Main CTA Text (English)"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.heroCtaLabelEn}
                onChange={(e) => updateCustom("heroCtaLabelEn", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm text-[#121212]"
              />
            </label>
          </div>
        </div>

        {/* 3. Contact, Location & Social Links */}
        <div className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:p-5">
          <div className="flex items-center gap-2 border-b border-[#E8E3DC] pb-3">
            <MapPin className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
            <h3 className="text-sm font-semibold text-[#121212]">
              {isAr ? "الموقع والتواصل ومواعيد الدخول" : "Location, Contact & Hours"}
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "المدينة (عربي)" : "City (Arabic)"}
              </span>
              <input
                type="text"
                value={form.cityAr ?? ""}
                onChange={(e) => updateField("cityAr", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "المدينة (إنجليزي)" : "City (English)"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={form.cityEn ?? ""}
                onChange={(e) => updateField("cityEn", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "العنوان التفصيلي (عربي)" : "Address (Arabic)"}
              </span>
              <input
                type="text"
                value={form.addressAr ?? ""}
                onChange={(e) => updateField("addressAr", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "العنوان التفصيلي (إنجليزي)" : "Address (English)"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={form.addressEn ?? ""}
                onChange={(e) => updateField("addressEn", e.target.value)}
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 font-mono text-sm"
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
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 font-mono text-sm"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "رابط خرائط جوجل" : "Google Maps URL"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.mapsUrl ?? ""}
                onChange={(e) => updateCustom("mapsUrl", e.target.value || null)}
                placeholder="https://maps.google.com/..."
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="font-medium text-[#5A5A5A]">
                {isAr ? "رابط إنستغرام" : "Instagram URL"}
              </span>
              <input
                type="text"
                dir="ltr"
                value={custom.instagramUrl ?? ""}
                onChange={(e) =>
                  updateCustom("instagramUrl", e.target.value || null)
                }
                placeholder="https://instagram.com/..."
                className="w-full rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-sm"
              />
            </label>
          </div>
        </div>

        {/* 4. Highlights Copy */}
        <details className="rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
          <summary className="cursor-pointer text-xs font-semibold text-[#121212]">
            {isAr
              ? "تعديل نصوص المميزات الثلاث وعنوان قسم الأجنحة (اختياري)"
              : "Edit Homepage Highlights & Featured Heading (Optional)"}
          </summary>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              value={custom.featuredTitleAr}
              onChange={(e) => updateCustom("featuredTitleAr", e.target.value)}
              placeholder="عنوان قسم الأجنحة (عربي)"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              dir="ltr"
              value={custom.featuredTitleEn}
              onChange={(e) => updateCustom("featuredTitleEn", e.target.value)}
              placeholder="Featured Suites Title (EN)"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight1TitleAr}
              onChange={(e) => updateCustom("highlight1TitleAr", e.target.value)}
              placeholder="ميزة 1 — عنوان"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight1BodyAr}
              onChange={(e) => updateCustom("highlight1BodyAr", e.target.value)}
              placeholder="ميزة 1 — وصف"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight2TitleAr}
              onChange={(e) => updateCustom("highlight2TitleAr", e.target.value)}
              placeholder="ميزة 2 — عنوان"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight2BodyAr}
              onChange={(e) => updateCustom("highlight2BodyAr", e.target.value)}
              placeholder="ميزة 2 — وصف"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight3TitleAr}
              onChange={(e) => updateCustom("highlight3TitleAr", e.target.value)}
              placeholder="ميزة 3 — عنوان"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={custom.highlight3BodyAr}
              onChange={(e) => updateCustom("highlight3BodyAr", e.target.value)}
              placeholder="ميزة 3 — وصف"
              className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2 text-xs"
            />
          </div>
        </details>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-brand-primary min-h-[46px] px-7 py-2.5 text-sm font-medium disabled:opacity-50"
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
