import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Compass, ShieldCheck, Sparkles } from "lucide-react";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import {
  getDefaultSearchDates,
  getPublicHotelSettings,
  getPublicRoomTypesWithAvailability,
} from "@/lib/public/catalog";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import { HERO_BANNER_IMAGE } from "@/lib/public/room-media";
import { AvailabilitySearchBar } from "@/components/public/availability-search-bar";
import { LiveHeroHeadline } from "@/components/public/live-hero-headline";
import { RoomCard } from "@/components/public/room-card";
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
  const ArrowIcon = locale === "ar" ? ArrowLeft : ArrowRight;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="flex-1">
        {/* Clean Editorial Hero */}
        <section className="relative overflow-hidden border-b border-[#E8E3DC]">
          <div className="relative min-h-[400px] w-full sm:min-h-[460px]">
            <Image
              src={HERO_BANNER_IMAGE}
              alt={locale === "ar" ? hotel.nameAr : hotel.nameEn}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#121212]/80 via-[#121212]/45 to-[#121212]/25" />

            <div className="relative mx-auto flex max-w-7xl flex-col justify-end px-5 pb-24 pt-20 sm:px-8 sm:pb-28 sm:pt-24">
              <LiveHeroHeadline
                locale={locale}
                hotel={hotel}
                eyebrow={t.heroEyebrow}
              />
            </div>
          </div>

          {/* Floating Availability Search Bar */}
          <div className="relative z-10 mx-auto -mt-14 max-w-6xl px-5 pb-10 sm:px-8">
            <AvailabilitySearchBar
              locale={locale}
              initialCheckIn={defaults.checkInDate}
              initialCheckOut={defaults.checkOutDate}
              variant="hero"
            />
          </div>
        </section>

        {/* Minimalist Highlights Strip */}
        <section className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="grid gap-8 border-b border-[#E8E3DC] pb-12 md:grid-cols-3">
            {[
              { icon: Compass, title: t.highlight1Title, body: t.highlight1Body },
              { icon: ShieldCheck, title: t.highlight2Title, body: t.highlight2Body },
              { icon: Sparkles, title: t.highlight3Title, body: t.highlight3Body },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-4">
                  <span
                    className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border bg-[#FFFFFF]"
                    style={{
                      borderColor: "color-mix(in srgb, var(--brand-accent, #C5A059) 45%, transparent)",
                      color: "var(--brand-accent, #C5A059)",
                    }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="font-editorial text-base font-semibold text-[#121212]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#5A5A5A] sm:text-sm">
                      {item.body}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Featured Suites Grid */}
        <section className="mx-auto max-w-7xl px-5 pb-16 sm:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl space-y-1.5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--brand-accent,#C5A059)]">
                {t.featuredEyebrow}
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#121212] sm:text-3xl">
                {t.featuredTitle}
              </h2>
            </div>

            <Link
              href="/rooms"
              className="inline-flex items-center gap-2 rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
            >
              <span>{t.viewAllSuites}</span>
              <ArrowIcon className="h-3.5 w-3.5 text-[var(--brand-accent,#C5A059)]" />
            </Link>
          </div>

          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                locale={locale}
                currency={hotel.currency}
                searchQuery={{
                  checkIn: defaults.checkInDate,
                  checkOut: defaults.checkOutDate,
                  adults: 2,
                  children: 0,
                }}
              />
            ))}
          </div>
        </section>
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
