import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import { BookingVerifyGate } from "@/components/public/booking-verify-gate";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

export const dynamic = "force-dynamic";

export default async function FindBookingPage() {
  await guardPublicMaintenance();

  const [locale, hotel] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-16 sm:px-8">
        <BookingVerifyGate locale={locale} />
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
