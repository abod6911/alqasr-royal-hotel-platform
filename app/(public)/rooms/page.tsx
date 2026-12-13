import { getLocaleFromCookies } from "@/lib/i18n/config";
import { formatDateLocalized, getDictionary } from "@/lib/i18n/dictionaries";
import {
  getDefaultSearchDates,
  getPublicHotelSettings,
  getPublicRoomTypesWithAvailability,
} from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import { AvailabilitySearchBar } from "@/components/public/availability-search-bar";
import { EditorialReveal } from "@/components/public/motion";
import { RoomCard } from "@/components/public/room-card";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

export const dynamic = "force-dynamic";

export default async function RoomsAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    adults?: string;
    children?: string;
  }>;
}) {
  await guardPublicMaintenance();

  const [locale, hotel, params] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
    searchParams,
  ]);

  const defaults = getDefaultSearchDates();
  const checkInDate =
    params.checkIn && /^\d{4}-\d{2}-\d{2}$/.test(params.checkIn)
      ? params.checkIn
      : defaults.checkInDate;
  const checkOutDate =
    params.checkOut &&
    /^\d{4}-\d{2}-\d{2}$/.test(params.checkOut) &&
    params.checkOut > checkInDate
      ? params.checkOut
      : defaults.checkOutDate > checkInDate
        ? defaults.checkOutDate
        : (() => {
            const d = new Date(`${checkInDate}T00:00:00Z`);
            d.setUTCDate(d.getUTCDate() + 1);
            return d.toISOString().slice(0, 10);
          })();

  const adults = Math.min(Math.max(Number(params.adults ?? 2) || 2, 1), 12);
  const children = Math.min(Math.max(Number(params.children ?? 0) || 0, 0), 12);

  const { rooms } = await getPublicRoomTypesWithAvailability({
    checkInDate,
    checkOutDate,
    adults,
    children,
  });

  const t = getDictionary(locale);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-12 sm:px-8">
        <EditorialReveal className="mb-8 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A059]">
            {formatDateLocalized(checkInDate, locale)} →{" "}
            {formatDateLocalized(checkOutDate, locale)}
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#121212] sm:text-4xl">
            {t.roomsPageTitle}
          </h1>
          <p className="max-w-2xl text-sm text-[#5A5A5A]">
            {t.roomsPageSubtitle}
          </p>
        </EditorialReveal>

        <div className="mb-10">
          <AvailabilitySearchBar
            locale={locale}
            initialCheckIn={checkInDate}
            initialCheckOut={checkOutDate}
            initialAdults={adults}
            initialChildren={children}
            variant="compact"
          />
        </div>

        <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              locale={locale}
              currency={hotel.currency}
              showAvailability
              searchQuery={{
                checkIn: checkInDate,
                checkOut: checkOutDate,
                adults,
                children,
              }}
            />
          ))}
        </div>
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
