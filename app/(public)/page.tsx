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
import {
  EditorialReveal,
  FadeIn,
  StaggerContainer,
  StaggerItem,
} from "@/components/public/motion";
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
        {/* Full-Bleed Quiet-Luxury Editorial Hero */}
        <section className="relative overflow-hidden border-b border-[#E8E3DC]">
          <div className="relative min-h-[540px] w-full sm:min-h-[600px]">
            <Image
              src={HERO_BANNER_IMAGE}
              alt={locale === "ar" ? hotel.nameAr : hotel.nameEn}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#121212]/82 via-[#121212]/48 to-[#121212]/30" />

            <div className="relative mx-auto flex max-w-7xl flex-col justify-end px-5 pb-28 pt-24 sm:px-8 sm:pb-32 sm:pt-32">
              <FadeIn className="max-w-2xl space-y-5 text-[#FAF8F5]">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#C5A059]">
                  {t.heroEyebrow}
                </p>
                <h1 className="font-editorial text-4xl font-semibold leading-tight sm:text-5xl lg:text-6xl">
                  {t.heroTitle}
                </h1>
                <p className="max-w-xl text-sm leading-relaxed text-[#FAF8F5]/85 sm:text-base">
                  {t.heroTagline}
                </p>
              </FadeIn>
            </div>
          </div>

          {/* Floating Availability Search Bar */}
          <div className="relative z-10 mx-auto -mt-16 max-w-6xl px-5 pb-12 sm:px-8">
            <AvailabilitySearchBar
              locale={locale}
              initialCheckIn={defaults.checkInDate}
              initialCheckOut={defaults.checkOutDate}
              variant="hero"
            />
          </div>
        </section>

        {/* Curated Hotel Highlights */}
        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
          <EditorialReveal className="mb-12 max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A059]">
              {t.highlightsEyebrow}
            </p>
            <h2 className="font-editorial text-3xl font-semibold text-[#121212]">
              {t.highlightsTitle}
            </h2>
          </EditorialReveal>

          <StaggerContainer className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Compass,
                title: t.highlight1Title,
                body: t.highlight1Body,
              },
              {
                icon: ShieldCheck,
                title: t.highlight2Title,
                body: t.highlight2Body,
              },
              {
                icon: Sparkles,
                title: t.highlight3Title,
                body: t.highlight3Body,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <StaggerItem key={item.title}>
                  <div className="h-full rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-7">
                    <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="font-editorial text-lg font-semibold text-[#121212]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#5A5A5A]">
                      {item.body}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </section>

        {/* Featured Room Types Showcase Grid */}
        <section className="border-t border-[#E8E3DC] bg-[#FFFFFF]/55">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20">
            <EditorialReveal className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C5A059]">
                  {t.featuredEyebrow}
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-[#121212]">
                  {t.featuredTitle}
                </h2>
                <p className="text-sm text-[#5A5A5A]">{t.featuredSubtitle}</p>
              </div>

              <Link
                href="/rooms"
                className="inline-flex items-center gap-2 rounded-full border border-[#E8E3DC] bg-[#FFFFFF] px-5 py-2.5 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
              >
                <span>{t.viewAllSuites}</span>
                <ArrowIcon className="h-3.5 w-3.5 text-[#C5A059]" />
              </Link>
            </EditorialReveal>

            <div className="grid gap-7 md:grid-cols-2 lg:grid-cols-3">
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
          </div>
        </section>
      </main>

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
