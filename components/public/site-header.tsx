import Link from "next/link";
import { Building2 } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { PublicHotelSettings } from "@/lib/public/catalog";
import { LocaleSwitcher } from "@/components/public/locale-switcher";

export function SiteHeader({
  locale,
  hotel,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
}) {
  const t = getDictionary(locale);
  const hotelName = locale === "ar" ? hotel.nameAr : hotel.nameEn;
  const hotelCity = locale === "ar" ? hotel.cityAr : hotel.cityEn;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#E8E3DC] bg-[#FAF8F5]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link
          href="/"
          className="group flex items-center gap-3 focus:outline-none"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FFFFFF] text-[#C5A059] transition-colors group-hover:border-[#C5A059]">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <p className="font-editorial text-base font-semibold tracking-tight text-[#121212] sm:text-lg">
              {hotelName}
            </p>
            <p className="text-[11px] tracking-wide text-[#5A5A5A]">
              {hotelCity}
            </p>
          </div>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-6">
          <Link
            href="/rooms"
            className="text-xs font-medium text-[#5A5A5A] transition-colors hover:text-[#121212] sm:text-sm"
          >
            {t.navSuites}
          </Link>
          <Link
            href="/booking"
            className="hidden text-xs font-medium text-[#5A5A5A] transition-colors hover:text-[#121212] sm:inline-block sm:text-sm"
          >
            {t.navFindBooking}
          </Link>
          <LocaleSwitcher currentLocale={locale} />
          <Link
            href="/rooms"
            className="hidden rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A] sm:inline-flex"
          >
            {t.navBookNow}
          </Link>
        </nav>
      </div>
    </header>
  );
}
