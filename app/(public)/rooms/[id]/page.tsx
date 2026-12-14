import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Check,
  Eye,
  Maximize2,
  ShieldCheck,
  Users,
} from "lucide-react";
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
import { MobileRoomStickyBar } from "@/components/public/mobile-room-sticky-bar";
import { RoomDetailMedia } from "@/components/public/room-detail-media";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { StickyPriceCard } from "@/components/public/sticky-price-card";

export const dynamic = "force-dynamic";

export default async function RoomDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    adults?: string;
    children?: string;
  }>;
}) {
  await guardPublicMaintenance();

  const [{ id }, query, locale, hotel] = await Promise.all([
    params,
    searchParams,
    getLocaleFromCookies(),
    getPublicHotelSettings(),
  ]);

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
  const children = Math.min(Math.max(Number(query.children ?? 0) || 0, 0), 12);

  const { room } = await getPublicRoomTypeByIdOrSlug(id, {
    checkInDate,
    checkOutDate,
    adults,
    children,
  });

  if (!room) {
    notFound();
  }

  const t = getDictionary(locale);
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;
  const title = locale === "ar" ? room.nameAr : room.nameEn;
  const description = locale === "ar" ? room.descriptionAr : room.descriptionEn;
  const cancellationPolicy =
    locale === "ar" ? room.cancellationPolicyAr : room.cancellationPolicyEn;

  const nights = calculateNightsCount(checkInDate, checkOutDate);
  const initialBreakdown = computeStayPriceBreakdown({
    nightlyRate: room.basePrice,
    nights,
    promoEnabled: false,
    currency: hotel.currency,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F5] text-[#121212]">
      <SiteHeader locale={locale} hotel={hotel} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-8 sm:px-8 sm:py-10">
        <div className="mb-6">
          <Link
            href="/rooms"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#5A5A5A] transition-colors hover:text-[#121212]"
          >
            <BackIcon className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>{t.backToSuites}</span>
          </Link>
        </div>

        <div className="mb-8 space-y-2">
          <h1 className="font-editorial text-3xl font-semibold text-[#121212] sm:text-4xl">
            {title}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[#5A5A5A]">
            {description}
          </p>
        </div>

        <RoomDetailMedia
          images={room.images}
          panoramaUrl={room.panoramaUrl}
          title={title}
          photosLabel={t.galleryPhotosCount}
          locale={locale}
        />

        <div className="mt-10 grid gap-10 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-7">
            {/* Specifications */}
            <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
              <h2 className="font-editorial mb-4 text-xl font-semibold text-[#121212]">
                {t.roomSpecsTitle}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-center gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3.5">
                  <Maximize2 className="h-4 w-4 text-[#C5A059]" />
                  <div>
                    <p className="text-[11px] text-[#5A5A5A]">{t.sizeLabel}</p>
                    <p className="text-sm font-medium text-[#121212] tabular-nums">
                      {room.sizeSqm} {t.sqmUnit}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3.5">
                  <BedDouble className="h-4 w-4 text-[#C5A059]" />
                  <div>
                    <p className="text-[11px] text-[#5A5A5A]">{t.bedLabel}</p>
                    <p className="text-sm font-medium text-[#121212]">
                      {room.bedType}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3.5">
                  <Eye className="h-4 w-4 text-[#C5A059]" />
                  <div>
                    <p className="text-[11px] text-[#5A5A5A]">{t.viewLabel}</p>
                    <p className="text-sm font-medium text-[#121212]">
                      {room.viewType}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-3.5">
                  <Users className="h-4 w-4 text-[#C5A059]" />
                  <div>
                    <p className="text-[11px] text-[#5A5A5A]">
                      {t.occupancyLabel}
                    </p>
                    <p className="text-sm font-medium text-[#121212] tabular-nums">
                      {room.maxAdults} {t.adultsLabel}
                      {room.maxChildren > 0
                        ? ` · ${room.maxChildren} ${t.childrenLabel}`
                        : ""}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Amenities */}
            <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
              <h2 className="font-editorial mb-4 text-xl font-semibold text-[#121212]">
                {t.amenitiesTitle}
              </h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {room.amenities.map((code) => (
                  <li
                    key={code}
                    className="flex items-center gap-2.5 text-sm text-[#121212]"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{t.amenityLabels[code] ?? code}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Cancellation Policy */}
            <section className="rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-6">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C5A059]" />
                <div className="space-y-1">
                  <h2 className="font-editorial text-lg font-semibold text-[#121212]">
                    {t.cancellationTitle}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#5A5A5A]">
                    {cancellationPolicy}
                  </p>
                </div>
              </div>
            </section>
          </div>

          <div className="lg:col-span-5">
            <StickyPriceCard
              roomId={room.id}
              maxAdults={room.maxAdults}
              maxChildren={room.maxChildren}
              locale={locale}
              currency={hotel.currency}
              initialCheckIn={checkInDate}
              initialCheckOut={checkOutDate}
              initialAdults={adults}
              initialChildren={children}
              initialBreakdown={initialBreakdown}
              initialAvailable={room.available}
              initialRemaining={room.remainingRooms}
            />
          </div>
        </div>
      </main>

      <MobileRoomStickyBar
        roomId={room.id}
        roomTitle={title}
        roomSlug={room.slug}
        panoramaUrl={room.panoramaUrl}
        nightlyRate={room.basePrice}
        currency={hotel.currency}
        checkInDate={checkInDate}
        checkOutDate={checkOutDate}
        adults={adults}
        childrenCount={children}
        available={room.available && room.fitsOccupancy}
        locale={locale}
      />

      <SiteFooter locale={locale} hotel={hotel} />
    </div>
  );
}
