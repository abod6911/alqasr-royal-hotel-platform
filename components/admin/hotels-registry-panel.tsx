"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Plus,
  Power,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ManagedHotelRecord } from "@/lib/admin/hotels-registry";
import type { Locale } from "@/lib/i18n/config";
import { useLiveSiteConfig } from "@/lib/live-config/client";

export function HotelsRegistryPanel({
  initialHotels,
  locale,
}: {
  initialHotels: ManagedHotelRecord[];
  locale: Locale;
}) {
  const router = useRouter();
  const { publishLiveUpdate } = useLiveSiteConfig();
  const isAr = locale === "ar";

  const [hotels, setHotels] = useState<ManagedHotelRecord[]>(initialHotels);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New hotel + owner form
  const [slug, setSlug] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [cityAr, setCityAr] = useState("الرياض");
  const [cityEn, setCityEn] = useState("Riyadh");
  const [currency, setCurrency] = useState("SAR");
  const [primaryColor, setPrimaryColor] = useState("#121212");
  const [accentColor, setAccentColor] = useState("#C5A059");
  const [heroVideoUrl, setHeroVideoUrl] = useState("");
  const [privateNotes, setPrivateNotes] = useState("");
  const [activateAsShowcase, setActivateAsShowcase] = useState(false);

  const [ownerFullName, setOwnerFullName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");

  async function refreshHotels() {
    const res = await fetch("/api/admin/hotels", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { hotels?: ManagedHotelRecord[] };
      if (data.hotels) setHotels(data.hotels);
    }
  }

  async function handleCreateHotel(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/admin/hotels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          nameAr,
          nameEn,
          cityAr,
          cityEn,
          currency,
          primaryColor,
          accentColor,
          heroVideoUrl: heroVideoUrl.trim() || null,
          heroVideoEnabled: Boolean(heroVideoUrl.trim()),
          privateNotes: privateNotes.trim() || null,
          activateAsShowcase,
          createOwnerAccount: true,
          ownerFullName,
          ownerEmail,
          ownerPassword,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        hotel?: ManagedHotelRecord;
        error?: { message?: string };
      };
      if (!res.ok || !data.ok || !data.hotel) {
        setError(data.error?.message ?? "Failed to create hotel");
        return;
      }

      if (activateAsShowcase) {
        publishLiveUpdate({
          hotel: {
            nameAr: data.hotel.nameAr,
            nameEn: data.hotel.nameEn,
            cityAr: data.hotel.cityAr,
            cityEn: data.hotel.cityEn,
            currency: data.hotel.currency,
            primaryColor: data.hotel.primaryColor,
            accentColor: data.hotel.accentColor,
          },
        });
      }

      setSlug("");
      setNameAr("");
      setNameEn("");
      setHeroVideoUrl("");
      setPrivateNotes("");
      setOwnerFullName("");
      setOwnerEmail("");
      setOwnerPassword("");
      setSuccessMsg(
        isAr
          ? `تم إنشاء الفندق وحساب المالك (${data.hotel.ownerEmail}) بنجاح! يمكن للمالك تسجيل الدخول الآن مباشرة.`
          : `Hotel & owner account (${data.hotel.ownerEmail}) created! Owner can log in immediately.`
      );
      await refreshHotels();
      router.refresh();
    } catch {
      setError("Network error while creating hotel");
    } finally {
      setBusy(false);
    }
  }

  async function handleActivateShowcase(hotel: ManagedHotelRecord) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activateAsShowcase: true }),
      });
      if (!res.ok) {
        setError("Failed to activate showcase hotel");
        return;
      }
      publishLiveUpdate({
        hotel: {
          nameAr: hotel.nameAr,
          nameEn: hotel.nameEn,
          taglineAr: hotel.taglineAr,
          taglineEn: hotel.taglineEn,
          cityAr: hotel.cityAr,
          cityEn: hotel.cityEn,
          currency: hotel.currency,
          primaryColor: hotel.primaryColor,
          accentColor: hotel.accentColor,
          logoUrl: hotel.logoUrl,
        },
      });
      setSuccessMsg(
        isAr
          ? `تم تفعيل "${hotel.nameAr}" كواجهة رئيسية للموقع في نفس اللحظة.`
          : `Activated "${hotel.nameEn}" as the live primary storefront.`
      );
      await refreshHotels();
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStatus(hotel: ManagedHotelRecord) {
    setBusy(true);
    setError(null);
    const nextStatus = hotel.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        setError("Failed to toggle hotel status");
        return;
      }
      await refreshHotels();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(hotel: ManagedHotelRecord) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/hotels/${hotel.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Cannot delete hotel");
        return;
      }
      await refreshHotels();
    } finally {
      setBusy(false);
    }
  }

  async function copyHotelApi(hotel: ManagedHotelRecord) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/api/public/site-manifest?hotel=${encodeURIComponent(
      hotel.slug
    )}`;
    await navigator.clipboard?.writeText(url).catch(() => null);
    setCopiedId(hotel.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <section className="space-y-6 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div className="flex items-center gap-2.5">
          <Building2 className="h-5 w-5 text-[var(--brand-accent,#C5A059)]" />
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#121212]">
              {isAr
                ? "إدارة جميع الفنادق وحسابات ملاكها"
                : "All Hotels Portfolio & Owner Accounts"}
            </h2>
            <p className="text-xs text-[#5A5A5A]">
              {isAr
                ? "تحكم خاص وحصري بمالك المشروع لإضافة الفنادق، حسابات الدخول، الألوان، والبيانات السرية."
                : "Private project-owner control over all managed hotels, owner logins, themes, and notes."}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] px-3 py-1 text-[11px] font-semibold text-[#121212]">
          <Lock className="h-3 w-3 text-[var(--brand-accent,#C5A059)]" />
          {isAr ? "مرئي لمالك المشروع فقط" : "Project Owner Only"}
        </span>
      </div>

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {error}
        </div>
      ) : null}
      {successMsg ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      {/* Create New Hotel + Owner Login */}
      <form
        onSubmit={handleCreateHotel}
        className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4 sm:p-5"
      >
        <p className="flex items-center gap-2 text-xs font-semibold text-[#121212]">
          <Plus className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
          <span>
            {isAr
              ? "إضافة فندق جديد وإنشاء حساب دخول لمالكه فوراً"
              : "Add New Hotel & Owner Login"}
          </span>
        </p>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="text"
            dir="ltr"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="slug (e.g. alnakheel-resort)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="text"
            required
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            placeholder="اسم الفندق (عربي)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Hotel Name (English)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="text"
            required
            value={cityAr}
            onChange={(e) => setCityAr(e.target.value)}
            placeholder="المدينة (عربي)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="text"
            dir="ltr"
            required
            value={cityEn}
            onChange={(e) => setCityEn(e.target.value)}
            placeholder="City (English)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 font-mono text-xs"
          >
            {["SAR", "USD", "AED", "EUR", "GBP"].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <input
            type="text"
            required
            value={ownerFullName}
            onChange={(e) => setOwnerFullName(e.target.value)}
            placeholder="اسم مالك الفندق"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="email"
            dir="ltr"
            required
            value={ownerEmail}
            onChange={(e) => setOwnerEmail(e.target.value)}
            placeholder="owner@new-hotel.com"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
          <input
            type="password"
            dir="ltr"
            required
            minLength={8}
            value={ownerPassword}
            onChange={(e) => setOwnerPassword(e.target.value)}
            placeholder="كلمة مرور المالك (8+ أحرف)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />

          <div className="flex items-center gap-2 rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-1.5 text-xs">
            <span className="text-[#5A5A5A]">{isAr ? "الأساسي" : "Primary"}</span>
            <input
              type="color"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
            />
            <span className="text-[#5A5A5A]">{isAr ? "الذهبي" : "Accent"}</span>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
            />
          </div>

          <input
            type="text"
            dir="ltr"
            value={heroVideoUrl}
            onChange={(e) => setHeroVideoUrl(e.target.value)}
            placeholder="Hero Video URL (اختياري)"
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />

          <input
            type="text"
            value={privateNotes}
            onChange={(e) => setPrivateNotes(e.target.value)}
            placeholder={
              isAr ? "ملاحظات سرية للمالك فقط (اختياري)" : "Private admin notes"
            }
            className="rounded-xl border border-[#E8E3DC] bg-[#FFFFFF] px-3 py-2.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#121212]">
            <input
              type="checkbox"
              checked={activateAsShowcase}
              onChange={(e) => setActivateAsShowcase(e.target.checked)}
              className="h-4 w-4 accent-[#121212]"
            />
            <span>
              {isAr
                ? "تطبيق هوية هذا الفندق على الموقع الرئيسي فوراً"
                : "Set as active primary storefront immediately"}
            </span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="btn-brand-primary inline-flex min-h-[42px] items-center gap-2 px-5 py-2 text-xs font-medium disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            <span>{isAr ? "إنشاء الفندق وحساب المالك" : "Create Hotel & Owner"}</span>
          </button>
        </div>
      </form>

      {/* Portfolio List */}
      <div className="grid gap-4 md:grid-cols-2">
        {hotels.map((hotel) => (
          <div
            key={hotel.id}
            className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-all ${
              hotel.isPrimaryShowcase
                ? "border-[var(--brand-accent,#C5A059)] bg-[#FAF8F5]/60 shadow-xs"
                : "border-[#E8E3DC] bg-[#FFFFFF]"
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex -space-x-1">
                    <span
                      className="h-6 w-6 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: hotel.primaryColor }}
                    />
                    <span
                      className="h-6 w-6 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: hotel.accentColor }}
                    />
                  </div>
                  <div>
                    <h3 className="font-editorial text-base font-semibold text-[#121212]">
                      {isAr ? hotel.nameAr : hotel.nameEn}
                    </h3>
                    <p className="text-[11px] text-[#5A5A5A]">
                      {isAr ? hotel.cityAr : hotel.cityEn} · {hotel.currency} ·{" "}
                      <code dir="ltr">{hotel.slug}</code>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {hotel.isPrimaryShowcase ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#121212] px-2.5 py-0.5 text-[10px] font-medium text-[#FAF8F5]">
                      <Sparkles className="h-3 w-3 text-[#C5A059]" />
                      {isAr ? "الواجهة النشطة" : "Live Showcase"}
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      hotel.status === "ACTIVE"
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-amber-50 text-amber-800"
                    }`}
                  >
                    {hotel.status === "ACTIVE"
                      ? isAr
                        ? "نشط"
                        : "Active"
                      : isAr
                        ? "موقوف"
                        : "Suspended"}
                  </span>
                </div>
              </div>

              <div className="space-y-1 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] px-3 py-2 text-[11px]">
                <p className="text-[#5A5A5A]">
                  {isAr ? "حساب مالك الفندق:" : "Owner Login:"}{" "}
                  <span className="font-mono font-medium text-[#121212]" dir="ltr">
                    {hotel.ownerEmail ?? "—"}
                  </span>
                </p>
                {hotel.privateNotes ? (
                  <p className="text-[#5A5A5A]">
                    <Lock className="me-1 inline h-3 w-3 text-[#C5A059]" />
                    {hotel.privateNotes}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8E3DC] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                {!hotel.isPrimaryShowcase ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleActivateShowcase(hotel)}
                    className="btn-brand-primary inline-flex min-h-[36px] items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-medium"
                  >
                    <Sparkles className="h-3 w-3 text-[var(--brand-accent,#C5A059)]" />
                    <span>{isAr ? "تفعيل على الواجهة" : "Activate Live"}</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() => void copyHotelApi(hotel)}
                  className="btn-brand-outline inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium"
                >
                  {copiedId === hotel.id ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {copiedId === hotel.id
                      ? isAr
                        ? "تم نسخ API"
                        : "API Copied"
                      : isAr
                        ? "نسخ API الفندق"
                        : "Copy Hotel API"}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleStatus(hotel)}
                  title={hotel.status === "ACTIVE" ? "Suspend" : "Activate"}
                  className="btn-brand-outline flex h-9 w-9 items-center justify-center p-0"
                >
                  <Power className="h-3.5 w-3.5" />
                </button>

                {!hotel.isPrimaryShowcase ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDelete(hotel)}
                    title="Delete"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-700 transition hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
