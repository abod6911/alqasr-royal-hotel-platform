import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { requireRole } from "@/lib/security";
import { ReservationsBoard } from "@/components/reception/reservations-board";

export const dynamic = "force-dynamic";

export default async function ReceptionPortalPage() {
  await requireRole(["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"]);

  const [locale, hotel] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
  ]);

  return <ReservationsBoard locale={locale} currency={hotel.currency} />;
}
