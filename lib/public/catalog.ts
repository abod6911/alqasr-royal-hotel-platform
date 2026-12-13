import { prisma } from "@/lib/db/prisma";
import { checkRoomTypeAvailability } from "@/services/booking.service";
import { resolveRoomImages } from "./room-media";

export interface PublicHotelSettings {
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  cityAr: string;
  cityEn: string;
  countryAr: string;
  countryEn: string;
  addressAr: string;
  addressEn: string;
  currency: string;
  contactPhone: string;
  contactEmail: string;
  checkInTime: string;
  checkOutTime: string;
}

const DEFAULT_PUBLIC_HOTEL: PublicHotelSettings = {
  nameAr: "فندق القصر الملكي",
  nameEn: "Al-Qasr Royal Hotel",
  taglineAr: "ضيافة سعودية فاخرة وتجربة إقامة ذكية",
  taglineEn: "Luxury Saudi Hospitality & Smart Stay Experience",
  cityAr: "الرياض",
  cityEn: "Riyadh",
  countryAr: "المملكة العربية السعودية",
  countryEn: "Saudi Arabia",
  addressAr: "طريق الملك فهد، حي العليا، الرياض 12214",
  addressEn: "King Fahd Road, Al Olaya, Riyadh 12214",
  currency: "SAR",
  contactPhone: "+966115550100",
  contactEmail: "concierge@alqasr-hotel.sa",
  checkInTime: "15:00",
  checkOutTime: "12:00",
};

export interface PublicRoomTypeItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  basePrice: number;
  maxAdults: number;
  maxChildren: number;
  sizeSqm: number;
  bedType: string;
  viewType: string;
  amenities: string[];
  images: string[];
  cancellationPolicyAr: string;
  cancellationPolicyEn: string;
  totalBookableRooms: number;
  remainingRooms: number | null;
  available: boolean;
  fitsOccupancy: boolean;
}

const FALLBACK_CATALOG: Omit<
  PublicRoomTypeItem,
  "remainingRooms" | "available" | "fitsOccupancy"
>[] = [
  {
    id: "00000000-0000-4000-8000-000000000101",
    slug: "deluxe-king",
    nameAr: "غرفة ديلوكس كينج",
    nameEn: "Deluxe King Room",
    descriptionAr: "غرفة فاخرة بسرير كينج وإطلالة على أفق الرياض.",
    descriptionEn: "Luxury king room featuring panoramic Riyadh skyline views.",
    basePrice: 850,
    maxAdults: 2,
    maxChildren: 1,
    sizeSqm: 42,
    bedType: "1 King Bed",
    viewType: "City Skyline",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("deluxe-king", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000102",
    slug: "premier-twin",
    nameAr: "غرفة بريميير توين",
    nameEn: "Premier Twin Room",
    descriptionAr: "غرفة أنيقة بسريرين منفصلين وتجهيزات عمل متكاملة.",
    descriptionEn: "Refined twin-bed room tailored for comfort and business stays.",
    basePrice: 920,
    maxAdults: 2,
    maxChildren: 2,
    sizeSqm: 46,
    bedType: "2 Queen Beds",
    viewType: "Garden Courtyard",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("premier-twin", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000103",
    slug: "executive-club",
    nameAr: "غرفة النادي التنفيذي",
    nameEn: "Executive Club Room",
    descriptionAr: "تشمل دخولاً حصرياً لصالة رجال الأعمال وإفطاراً مجانياً.",
    descriptionEn: "Includes exclusive Executive Lounge access and breakfast.",
    basePrice: 1250,
    maxAdults: 2,
    maxChildren: 1,
    sizeSqm: 54,
    bedType: "1 King Bed",
    viewType: "King Fahd Boulevard",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("executive-club", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000104",
    slug: "diplomatic-suite",
    nameAr: "الجناح الدبلوماسي",
    nameEn: "Diplomatic Suite",
    descriptionAr: "جناح واسع بغرفة معيشة مستقلة وطاولة طعام خاصة.",
    descriptionEn: "Spacious suite with separate living salon and private dining area.",
    basePrice: 2100,
    maxAdults: 3,
    maxChildren: 2,
    sizeSqm: 85,
    bedType: "1 King Bed + Salon",
    viewType: "Panoramic City View",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("diplomatic-suite", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000105",
    slug: "royal-family-suite",
    nameAr: "الجناح العائلي الملكي",
    nameEn: "Royal Family Suite",
    descriptionAr: "جناح من غرفتي نوم متصلتين مثالي للعائلات الكبيرة.",
    descriptionEn: "Two-bedroom luxury suite designed for families seeking privacy.",
    basePrice: 2950,
    maxAdults: 4,
    maxChildren: 3,
    sizeSqm: 120,
    bedType: "1 King + 2 Twin Beds",
    viewType: "Pool & Skyline",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("royal-family-suite", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
  {
    id: "00000000-0000-4000-8000-000000000106",
    slug: "al-qasr-penthouse",
    nameAr: "بنتهاوس القصر الملكي",
    nameEn: "Al-Qasr Royal Penthouse",
    descriptionAr: "قمة الفخامة مع تراس خاص وخدمة كبير الخدم على مدار الساعة.",
    descriptionEn: "Signature penthouse featuring private terrace and 24/7 butler service.",
    basePrice: 5200,
    maxAdults: 4,
    maxChildren: 2,
    sizeSqm: 210,
    bedType: "2 King Beds + Terrace",
    viewType: "360° Riyadh Skyline",
    amenities: ["wifi_high_speed", "smart_tv", "espresso_machine", "rain_shower", "safe_box"],
    images: resolveRoomImages("al-qasr-penthouse", []),
    cancellationPolicyAr: "إلغاء مجاني قبل 24 ساعة من موعد الوصول.",
    cancellationPolicyEn: "Free cancellation up to 24 hours prior to check-in.",
    totalBookableRooms: 2,
  },
];

export async function getPublicHotelSettings(): Promise<PublicHotelSettings> {
  try {
    const row = await prisma.hotelSettings.findUnique({
      where: { id: "default" },
      select: {
        nameAr: true,
        nameEn: true,
        taglineAr: true,
        taglineEn: true,
        cityAr: true,
        cityEn: true,
        countryAr: true,
        countryEn: true,
        addressAr: true,
        addressEn: true,
        currency: true,
        contactPhone: true,
        contactEmail: true,
        checkInTime: true,
        checkOutTime: true,
      },
    });
    if (!row) return DEFAULT_PUBLIC_HOTEL;
    return {
      ...row,
      taglineAr: row.taglineAr ?? DEFAULT_PUBLIC_HOTEL.taglineAr,
      taglineEn: row.taglineEn ?? DEFAULT_PUBLIC_HOTEL.taglineEn,
    };
  } catch {
    return DEFAULT_PUBLIC_HOTEL;
  }
}

export function getDefaultSearchDates(): {
  checkInDate: string;
  checkOutDate: string;
} {
  const now = new Date();
  const tomorrow = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  );
  const checkOut = new Date(tomorrow.getTime());
  checkOut.setUTCDate(checkOut.getUTCDate() + 2);
  return {
    checkInDate: tomorrow.toISOString().slice(0, 10),
    checkOutDate: checkOut.toISOString().slice(0, 10),
  };
}

function normalizeAmenities(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is string => typeof v === "string");
}

export async function getPublicRoomTypesWithAvailability(params?: {
  checkInDate?: string;
  checkOutDate?: string;
  adults?: number;
  children?: number;
}): Promise<{ rooms: PublicRoomTypeItem[]; source: "database" | "fallback" }> {
  const adults = params?.adults ?? 2;
  const children = params?.children ?? 0;
  const hasDateRange = Boolean(params?.checkInDate && params?.checkOutDate);

  try {
    const dbTypes = await prisma.roomType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: "asc" },
      include: {
        _count: {
          select: {
            rooms: {
              where: { status: { notIn: ["MAINTENANCE", "BLOCKED"] } },
            },
          },
        },
      },
    });

    if (dbTypes.length === 0) {
      throw new Error("No seeded room types found");
    }

    const items = await Promise.all(
      dbTypes.map(async (rt) => {
        const totalBookableRooms = rt._count.rooms;
        let remainingRooms: number | null = totalBookableRooms;
        let available = totalBookableRooms > 0;

        if (hasDateRange && params?.checkInDate && params?.checkOutDate) {
          const avail = await checkRoomTypeAvailability({
            roomTypeId: rt.id,
            checkInDate: params.checkInDate,
            checkOutDate: params.checkOutDate,
          });
          remainingRooms = avail.remainingRooms;
          available = avail.available;
        }

        const fitsOccupancy =
          adults <= rt.maxAdults && children <= rt.maxChildren;

        return {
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
          amenities: normalizeAmenities(rt.amenities),
          images: resolveRoomImages(rt.slug, rt.images),
          cancellationPolicyAr: rt.cancellationPolicyAr,
          cancellationPolicyEn: rt.cancellationPolicyEn,
          totalBookableRooms,
          remainingRooms,
          available,
          fitsOccupancy,
        };
      })
    );

    return { rooms: items, source: "database" };
  } catch {
    const fallbackRooms: PublicRoomTypeItem[] = FALLBACK_CATALOG.map((item) => ({
      ...item,
      remainingRooms: item.totalBookableRooms,
      available: true,
      fitsOccupancy: adults <= item.maxAdults && children <= item.maxChildren,
    }));
    return { rooms: fallbackRooms, source: "fallback" };
  }
}

export async function getPublicRoomTypeByIdOrSlug(
  idOrSlug: string,
  params?: {
    checkInDate?: string;
    checkOutDate?: string;
    adults?: number;
    children?: number;
  }
): Promise<{ room: PublicRoomTypeItem | null; source: "database" | "fallback" }> {
  const { rooms, source } = await getPublicRoomTypesWithAvailability(params);
  const found =
    rooms.find((r) => r.id === idOrSlug || r.slug === idOrSlug) ?? null;
  return { room: found, source };
}
