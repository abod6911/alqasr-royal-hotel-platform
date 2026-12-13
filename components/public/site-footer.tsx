import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { PublicHotelSettings } from "@/lib/public/catalog";

export function SiteFooter({
  locale,
  hotel,
}: {
  locale: Locale;
  hotel: PublicHotelSettings;
}) {
  const t = getDictionary(locale);
  const hotelName = locale === "ar" ? hotel.nameAr : hotel.nameEn;
  const address = locale === "ar" ? hotel.addressAr : hotel.addressEn;
  const tagline = locale === "ar" ? hotel.taglineAr : hotel.taglineEn;

  return (
    <footer className="no-print border-t border-[#E8E3DC] bg-[#FFFFFF] text-[#121212]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-3 sm:px-8">
        <div className="space-y-3">
          <p className="font-editorial text-xl font-semibold text-[#121212]">
            {hotelName}
          </p>
          <p className="text-sm leading-relaxed text-[#5A5A5A]">{tagline}</p>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#C5A059]">
            {t.footerContactTitle}
          </p>
          <ul className="space-y-2 text-sm text-[#5A5A5A]">
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C5A059]" />
              <span>{address}</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-[#C5A059]" />
              <span dir="ltr" className="tabular-nums">
                {hotel.contactPhone}
              </span>
            </li>
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-[#C5A059]" />
              <span>{hotel.contactEmail}</span>
            </li>
          </ul>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#C5A059]">
            {t.footerHoursTitle}
          </p>
          <div className="space-y-1.5 text-sm text-[#5A5A5A]">
            <p>{t.footerCheckIn}</p>
            <p>{t.footerCheckOut}</p>
          </div>
          <div className="flex flex-wrap gap-4 pt-2 text-xs">
            <Link
              href="/booking"
              className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
            >
              {t.navFindBooking}
            </Link>
            <Link
              href="/login"
              className="text-[#5A5A5A] underline-offset-4 hover:text-[#121212] hover:underline"
            >
              {t.footerStaffAccess}
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#E8E3DC] bg-[#FAF8F5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-[#5A5A5A] sm:px-8">
          <p>{t.footerRights}</p>
          <span className="tabular-nums text-[#C5A059]">{hotel.currency}</span>
        </div>
      </div>
    </footer>
  );
}
