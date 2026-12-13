import { redirect } from "next/navigation";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  getDefaultSearchDates,
  getPublicHotelSettings,
  getPublicRoomTypeByIdOrSlug,
} from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import {
  calculateNightsCount,
  computeStayPriceBreakdown,
} from "@/services/pricing.service";
import { CheckoutFlow } from "@/components/public/checkout-flow";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{
    roomTypeId?: string;
    checkIn?: string;
    checkOut?: string;
    adults?: string;
    children?: string;
  }>;
}) {
  await guardPublicMaintenance();

  const [query, locale, hotel, flags] = await Promise.all([
    searchParams,
    getLocaleFromCookies(),
    getPublicHotelSettings(),
    getAllFeatureFlags(),
  ]);

  if (!query.roomTypeId) {
    redirect("/rooms");
  }

  const defaults = getDefaultSearchDates();
  const checkInDate =
    query.checkIn && /^\d{4}-\d{2}-\d{2}$/.test(query.checkIn)
      ? query.checkIn
      : defaults.checkInDate;
  const checkOutDate =
    query.checkOut &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.checkOut) &&
    query.checkOut > checkInDate
      ? query.checkOut
      : defaults.checkOutDate;

  const adults = Math.min(Math.max(Number(query.adults ?? 2) || 2, 1), 12);
  const childrenCount = Math.min(
    Math.max(Number(query.children ?? 0) || 0, 0),
    12
  );

  const { room } = await getPublicRoomTypeByIdOrSlug(query.roomTypeId, {
    checkInDate,
    checkOutDate,
    adults,
    children: childrenCount,
  });

  if (!room) {
    redirect("/rooms");
  }

  const nights = calculateNightsCount(checkInDate, checkOutDate);
  const initialBreakdown = computeStayPriceBreakdown({
    nightlyRate: room.basePrice,
    nights,
    promoEnabled: flags.enable_promo_codes,
    currency: hotel.currency,
  });

  const t = getDictionary(locale);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8">
        <div className="mb-8 space-y-1.5">
          <h1 className="font-editorial text-3xl font-semibold text-[#121212]">
            {t.checkoutTitle}
          </h1>
          <p className="text-sm text-[#5A5A5A]">{t.checkoutSubtitle}</p>
        </div>

        <CheckoutFlow
          locale={locale}
          room={room}
          checkInDate={checkInDate}
          checkOutDate={checkOutDate}
          adults={adults}
          childrenCount={childrenCount}
          initialBreakdown={initialBreakdown}
          enableOnlinePayments={flags.enable_online_payments}
          enablePromoCodes={flags.enable_promo_codes}
          isDevSandbox={process.env.NODE_ENV === "development"}
        />
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
