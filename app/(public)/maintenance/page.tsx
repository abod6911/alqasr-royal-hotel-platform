import Link from "next/link";
import { Building2, Mail, Phone, Wrench } from "lucide-react";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { LocaleSwitcher } from "@/components/public/locale-switcher";

export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  const [locale, hotel] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
  ]);
  const t = getDictionary(locale);
  const hotelName = locale === "ar" ? hotel.nameAr : hotel.nameEn;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5] px-5 py-12 text-[#121212]">
      <div className="mb-6 flex w-full max-w-lg items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FFFFFF] text-[#C5A059]">
            <Building2 className="h-4 w-4" />
          </span>
          <span className="font-editorial text-base font-semibold">
            {hotelName}
          </span>
        </div>
        <LocaleSwitcher currentLocale={locale} />
      </div>

      <section className="w-full max-w-lg space-y-6 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
          <Wrench className="h-6 w-6" />
        </div>

        <div className="space-y-2">
          <h1 className="font-editorial text-2xl font-semibold text-[#121212]">
            {t.maintenanceTitle}
          </h1>
          <p className="text-sm leading-relaxed text-[#5A5A5A]">
            {t.maintenanceBody}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-5 border-t border-[#E8E3DC] pt-5 text-xs text-[#5A5A5A]">
          <span className="flex items-center gap-1.5">
            <Phone className="h-3.5 w-3.5 text-[#C5A059]" />
            <span dir="ltr" className="tabular-nums">
              {hotel.contactPhone}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <Mail className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>{hotel.contactEmail}</span>
          </span>
        </div>

        <div className="pt-2">
          <Link
            href="/login"
            className="text-xs font-medium text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
          >
            {t.maintenanceStaffHint}
          </Link>
        </div>
      </section>
    </main>
  );
}
