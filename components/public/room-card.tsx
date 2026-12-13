import Image from "next/image";
import Link from "next/link";
import { BedDouble, Eye, Maximize2, Users } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatCurrency, getDictionary } from "@/lib/i18n/dictionaries";
import type { PublicRoomTypeItem } from "@/lib/public/catalog";

export function RoomCard({
  room,
  locale,
  currency,
  searchQuery,
  showAvailability = false,
}: {
  room: PublicRoomTypeItem;
  locale: Locale;
  currency: string;
  searchQuery?: {
    checkIn: string;
    checkOut: string;
    adults: number;
    children: number;
  };
  showAvailability?: boolean;
}) {
  const t = getDictionary(locale);
  const name = locale === "ar" ? room.nameAr : room.nameEn;
  const description = locale === "ar" ? room.descriptionAr : room.descriptionEn;
  const coverImage = room.images[0] ?? "";

  const qs = searchQuery
    ? `?${new URLSearchParams({
        checkIn: searchQuery.checkIn,
        checkOut: searchQuery.checkOut,
        adults: String(searchQuery.adults),
        children: String(searchQuery.children),
      }).toString()}`
    : "";

  const detailHref = `/rooms/${room.slug}${qs}`;
  const checkoutHref = searchQuery
    ? `/checkout?${new URLSearchParams({
        roomTypeId: room.id,
        checkIn: searchQuery.checkIn,
        checkOut: searchQuery.checkOut,
        adults: String(searchQuery.adults),
        children: String(searchQuery.children),
      }).toString()}`
    : detailHref;

  const canReserve = room.available && room.fitsOccupancy;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] transition-colors hover:border-[#C5A059]/60">
      <Link href={detailHref} className="relative block aspect-[4/3] overflow-hidden bg-[#EFECE6]">
        {coverImage ? (
          <Image
            src={coverImage}
            alt={name}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : null}

        {showAvailability && room.remainingRooms !== null ? (
          <div className="absolute start-3 top-3">
            {room.available ? (
              <span className="inline-flex items-center rounded-full border border-[#C5A059]/40 bg-[#FFFFFF]/95 px-3 py-1 text-xs font-medium text-[#121212] backdrop-blur-sm tabular-nums">
                {t.roomsLeft.replace("{count}", String(room.remainingRooms))}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50/95 px-3 py-1 text-xs font-medium text-rose-800 backdrop-blur-sm">
                {t.soldOut}
              </span>
            )}
          </div>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between p-6">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-editorial text-xl font-semibold text-[#121212]">
              <Link href={detailHref} className="hover:text-[#C5A059] transition-colors">
                {name}
              </Link>
            </h3>
          </div>

          <p className="line-clamp-2 text-sm leading-relaxed text-[#5A5A5A]">
            {description}
          </p>

          <div className="grid grid-cols-2 gap-y-2 border-t border-[#E8E3DC] pt-3 text-xs text-[#5A5A5A]">
            <span className="flex items-center gap-1.5">
              <Maximize2 className="h-3.5 w-3.5 text-[#C5A059]" />
              <span className="tabular-nums">
                {room.sizeSqm} {t.sqmUnit}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#C5A059]" />
              <span className="tabular-nums">
                {room.maxAdults} {t.adultsLabel}
                {room.maxChildren > 0 ? ` · ${room.maxChildren} ${t.childrenLabel}` : ""}
              </span>
            </span>
            <span className="flex items-center gap-1.5">
              <BedDouble className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{room.bedType}</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5 text-[#C5A059]" />
              <span>{room.viewType}</span>
            </span>
          </div>

          {showAvailability && !room.fitsOccupancy ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {t.noRoomsFitOccupancy}
            </p>
          ) : null}
        </div>

        <div className="mt-6 flex items-end justify-between gap-4 border-t border-[#E8E3DC] pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#5A5A5A]">
              {t.perNight}
            </p>
            <p className="text-lg font-semibold text-[#121212] tabular-nums">
              {formatCurrency(room.basePrice, currency, locale)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href={detailHref}
              className="rounded-full border border-[#E8E3DC] px-4 py-2 text-xs font-medium text-[#121212] transition-colors hover:border-[#121212]"
            >
              {t.exploreSuite}
            </Link>
            {canReserve ? (
              <Link
                href={checkoutHref}
                className="rounded-full bg-[#121212] px-4 py-2 text-xs font-medium text-[#FAF8F5] transition-colors hover:bg-[#2A2A2A]"
              >
                {t.reserveSuite}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
