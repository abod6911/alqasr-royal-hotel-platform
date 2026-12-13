import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getPublicHotelSettings } from "@/lib/public/catalog";
import { requireRole } from "@/lib/security";
import { RequestsQueue } from "@/components/reception/requests-queue";

export const dynamic = "force-dynamic";

export default async function ReceptionRequestsPage() {
  await requireRole(["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"]);

  const [locale, hotel] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
  ]);

  return <RequestsQueue locale={locale} currency={hotel.currency} />;
}
