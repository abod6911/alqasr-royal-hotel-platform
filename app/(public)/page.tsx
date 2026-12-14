import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  getDefaultSearchDates,
  getPublicHotelSettings,
  getPublicRoomTypesWithAvailability,
} from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import { AvailabilitySearchBar } from "@/components/public/availability-search-bar";
import { HeroMediaBackdrop } from "@/components/public/hero-media-backdrop";
import {
  LiveHeroHeadline,
  LiveHighlightsAndRooms,
} from "@/components/public/live-hero-headline";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";

export const dynamic = "force-dynamic";

export default async function PublicLandingPage() {
  await guardPublicMaintenance();

  const [locale, hotel, { rooms }] = await Promise.all([
    getLocaleFromCookies(),
    getPublicHotelSettings(),
    getPublicRoomTypesWithAvailability(),
  ]);

  const t = getDictionary(locale);
  const defaults = getDefaultSearchDates();

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="flex-1">
        {/* Clean Editorial Hero with Video/Image Backdrop */}
        <section className="relative overflow-hidden border-b border-[#E8E3DC]">
          <div className="relative min-h-[380px] w-full sm:min-h-[470px]">
            <HeroMediaBackdrop locale={locale} hotel={hotel} />

            <div className="relative mx-auto flex max-w-7xl flex-col justify-end px-4 pb-24 pt-16 sm:px-8 sm:pb-28 sm:pt-24">
              <LiveHeroHeadline
                locale={locale}
                hotel={hotel}
                eyebrow={t.heroEyebrow}
              />
            </div>
          </div>

          {/* Floating Availability Search Bar */}
          <div className="relative z-10 mx-auto -mt-14 max-w-6xl px-4 pb-8 sm:px-8 sm:pb-10">
            <AvailabilitySearchBar
              locale={locale}
              initialCheckIn={defaults.checkInDate}
              initialCheckOut={defaults.checkOutDate}
              variant="hero"
            />
          </div>
        </section>

        <LiveHighlightsAndRooms
          locale={locale}
          hotel={hotel}
          rooms={rooms}
          defaults={defaults}
        />
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
