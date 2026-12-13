import { prisma } from "@/lib/db/prisma";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import {
  RoomsManager,
  type OwnerPhysicalRoomDto,
  type OwnerRoomTypeDto,
} from "@/components/owner/rooms-manager";

export const dynamic = "force-dynamic";

export default async function OwnerRoomsPage() {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"]);

  const [locale, settings, roomTypes, rooms] = await Promise.all([
    getLocaleFromCookies(),
    prisma.hotelSettings
      .findUnique({ where: { id: "default" }, select: { currency: true } })
      .catch(() => null),
    prisma.roomType
      .findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] })
      .catch(() => []),
    prisma.room
      .findMany({
        orderBy: [{ floor: "asc" }, { roomNumber: "asc" }],
        include: {
          roomType: {
            select: { id: true, nameAr: true, nameEn: true, slug: true },
          },
        },
      })
      .catch(() => []),
  ]);

  const rtDtos: OwnerRoomTypeDto[] = roomTypes.map((rt) => ({
    id: rt.id,
    slug: rt.slug,
    nameAr: rt.nameAr,
    nameEn: rt.nameEn,
    descriptionAr: rt.descriptionAr,
    descriptionEn: rt.descriptionEn,
    basePrice: Number(rt.basePrice),
    maxAdults: rt.maxAdults,
    maxChildren: rt.maxChildren,
    sizeSqm: rt.sizeSqm,
    bedType: rt.bedType,
    viewType: rt.viewType,
    amenities: Array.isArray(rt.amenities)
      ? rt.amenities.filter((v): v is string => typeof v === "string")
      : [],
    images: Array.isArray(rt.images)
      ? rt.images.filter((v): v is string => typeof v === "string")
      : [],
    cancellationPolicyAr: rt.cancellationPolicyAr,
    cancellationPolicyEn: rt.cancellationPolicyEn,
    isActive: rt.isActive,
    sortOrder: rt.sortOrder,
  }));

  const roomDtos: OwnerPhysicalRoomDto[] = rooms.map((r) => ({
    id: r.id,
    roomNumber: r.roomNumber,
    roomTypeId: r.roomTypeId,
    floor: r.floor,
    status: r.status,
    notes: r.notes,
    roomType: r.roomType,
  }));

  return (
    <RoomsManager
      initialRoomTypes={rtDtos}
      initialRooms={roomDtos}
      currency={settings?.currency ?? "SAR"}
      locale={locale}
    />
  );
}
