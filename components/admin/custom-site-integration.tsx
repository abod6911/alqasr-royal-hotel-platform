"use client";

import React, { useEffect, useState } from "react";
import { Check, Code2, Copy, ExternalLink, Sparkles } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";

export function CustomSiteIntegrationPanel({ locale }: { locale: Locale }) {
  const isAr = locale === "ar";
  const [origin, setOrigin] = useState("https://alqasr-royal-hotel.workers.dev");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedApi, setCopiedApi] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.origin) {
      setOrigin(window.location.origin);
    }
  }, []);

  const manifestUrl = `${origin}/api/public/site-manifest`;

  const integrationPrompt = `أنت مهندس واجهات أمامية (Frontend) خبير. أريد ربط موقعي المخصص (Custom Website) بالكامل مع نظام الفندق الخلفي عبر عنوان المنصة التالي:
BASE_URL = "${origin}"

المطلوب تنفيذه بدقة:
1. جلب إعدادات الموقع والتخصيص والغرف لحظياً عند تحميل الصفحة (مع polling كل 5 ثوانٍ أو عند عودة التبويب) من:
   GET ${origin}/api/public/site-manifest
   (أو للمزامنة الخفيفة: GET ${origin}/api/public/live-config)

2. تطبيق جميع خصائص التخصيص القادمة من الاستجابة على الموقع بالكامل فوراً:
   - بيانات الفندق: hotel.nameAr / nameEn / taglineAr / taglineEn / logoUrl / currency / cityAr / addressAr / contactPhone / contactEmail / whatsappNumber / checkInTime / checkOutTime.
   - الألوان ونمط الأزرار والأنيمشن (تُحقن في :root):
     * --brand-primary = themeTokens["--brand-primary"]
     * --brand-accent = themeTokens["--brand-accent"]
     * --brand-primary-fg = themeTokens["--brand-primary-fg"]
     * --brand-radius = themeTokens["--brand-radius"]
     * data-anim = themeTokens.animationStyle
   - فيديو وصورة الواجهة (Hero):
     * إذا كان flags.enable_hero_video === true و hotel.customization.heroVideoEnabled === true و hotel.customization.heroVideoUrl موجود: اعرض الفيديو في خلفية الهيرو (يدعم MP4 المباشر وروابط YouTube/Vimeo) مع صورة hotel.customization.heroImageUrl كغلاف احتياطي، وإلا اعرض heroImageUrl.
   - النصوص القابلة للتعديل:
     * heroEyebrowAr/En، heroCtaLabelAr/En، featuredTitleAr/En، والمميزات الثلاث highlight1..3 (Title & Body AR/EN).
     * روابط التواصل: hotel.customization.mapsUrl و instagramUrl و xUrl.

3. عرض الغرف ومفاتيح التحكم (Feature Flags):
   - اعرض الغرف من مصفوفة rooms[] مع الصور images[] والأسعار بالعملة hotel.currency.
   - جولة 360°: إذا كان flags.enable_360_room_tour === true وكان للغرفة room.panoramaUrl، اعرض زر "جولة 360°" يفتح عارض بانوراما تفاعلي قبل صفحة التفاصيل.
   - وضع الصيانة: إذا كان flags.maintenance_mode === true اعرض شاشة صيانة أنيقة وأوقف الحجز.
   - الدفع والخصم واللغة: احترم flags.enable_online_payments و flags.enable_promo_codes و flags.enable_multilingual_switcher.

4. ربط الحجز والتسعير الحقيقي:
   - فحص التوافر والأسعار: GET ${origin}/api/rooms/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&adults=2&children=0
   - حساب كود الخصم والضرائب: POST ${origin}/api/pricing/quote
   - إنشاء الحجز: POST ${origin}/api/bookings مع { roomTypeId, guestFullName, guestPhone, guestEmail, checkInDate, checkOutDate, adults, children, specialRequests, promoCode, payOnline }.`;

  async function copyText(text: string, which: "prompt" | "api") {
    await navigator.clipboard?.writeText(text).catch(() => null);
    if (which === "prompt") {
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } else {
      setCopiedApi(true);
      setTimeout(() => setCopiedApi(false), 2200);
    }
  }

  return (
    <section className="space-y-6 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E3DC] pb-4">
        <div className="flex items-center gap-2.5">
          <Code2 className="h-5 w-5 text-[var(--brand-accent,#C5A059)]" />
          <div>
            <h2 className="font-editorial text-lg font-semibold text-[#121212]">
              {isAr
                ? "ربط موقع مخصص (Custom Website Prompt & API)"
                : "Custom Website Integration (Prompt & API)"}
            </h2>
            <p className="text-xs text-[#5A5A5A]">
              {isAr
                ? "استخدم هذا البرومبت ونقطة الـ API لربط أي موقع خارجي صممته بنفسك بهذا النظام وتحديث كل محتواه وألوانه وفيديو الواجهة و360° لحظياً."
                : "Use this live manifest API & ready prompt to connect any custom-built website to your hotel backend."}
            </p>
          </div>
        </div>

        <a
          href={manifestUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-brand-outline inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium"
        >
          <span>{isAr ? "فتح JSON المباشر" : "Open Live JSON"}</span>
          <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
        </a>
      </div>

      {/* Live Endpoint Card */}
      <div className="rounded-2xl border border-[#E8E3DC] bg-[#FAF8F5] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-accent,#C5A059)]">
              Live Headless Manifest Endpoint (CORS Enabled)
            </p>
            <code
              dir="ltr"
              className="mt-1 block break-all font-mono text-xs text-[#121212]"
            >
              GET {manifestUrl}
            </code>
          </div>
          <button
            type="button"
            onClick={() => void copyText(manifestUrl, "api")}
            className="btn-brand-outline inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs"
          >
            {copiedApi ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedApi ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ الرابط" : "Copy URL"}</span>
          </button>
        </div>
      </div>

      {/* Ready-to-Use Integration Prompt */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#121212]">
            <Sparkles className="h-4 w-4 text-[var(--brand-accent,#C5A059)]" />
            <span>
              {isAr
                ? "البرومبت الجاهز لربط موقعك المخصص (انسخه كما هو):"
                : "Ready-to-Paste Custom Website Integration Prompt:"}
            </span>
          </p>
          <button
            type="button"
            onClick={() => void copyText(integrationPrompt, "prompt")}
            className="btn-brand-primary inline-flex min-h-[40px] items-center gap-2 px-4 py-2 text-xs font-medium"
          >
            {copiedPrompt ? (
              <Check className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            )}
            <span>
              {copiedPrompt
                ? isAr
                  ? "تم نسخ البرومبت!"
                  : "Prompt Copied!"
                : isAr
                  ? "نسخ البرومبت بالكامل"
                  : "Copy Full Prompt"}
            </span>
          </button>
        </div>

        <pre
          dir="rtl"
          className="max-h-[420px] overflow-auto rounded-2xl border border-[#E8E3DC] bg-[#121212] p-4 text-xs leading-relaxed whitespace-pre-wrap text-[#FAF8F5]"
        >
          {integrationPrompt}
        </pre>
      </div>
    </section>
  );
}
