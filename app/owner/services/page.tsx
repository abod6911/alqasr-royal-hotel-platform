import { prisma } from "@/lib/db/prisma";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import {
  ServicesManager,
  type OwnerMenuCategoryDto,
  type OwnerServicesSettingsDto,
} from "@/components/owner/services-manager";

export const dynamic = "force-dynamic";

export default async function OwnerServicesPage() {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"]);

  const [locale, flags, categories, settings] = await Promise.all([
    getLocaleFromCookies(),
    getAllFeatureFlags(),
    prisma.roomServiceCategory
      .findMany({
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          items: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
        },
      })
      .catch(() => []),
    prisma.hotelSettings
      .findUnique({
        where: { id: "default" },
        select: {
          wifiSsid: true,
          checkInTime: true,
          checkOutTime: true,
          directoryInfo: true,
          currency: true,
        },
      })
      .catch(() => null),
  ]);

  const catDtos: OwnerMenuCategoryDto[] = categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    nameAr: c.nameAr,
    nameEn: c.nameEn,
    isActive: c.isActive,
    items: c.items.map((i) => ({
      id: i.id,
      categoryId: i.categoryId,
      nameAr: i.nameAr,
      nameEn: i.nameEn,
      price: Number(i.price),
      isAvailable: i.isAvailable,
    })),
  }));

  const dir = (settings?.directoryInfo as Record<string, string> | null) ?? {};
  const settingsDto: OwnerServicesSettingsDto = {
    wifiSsid: settings?.wifiSsid ?? "AlQasr-Royal-Guest-5G",
    checkInTime: settings?.checkInTime ?? "15:00",
    checkOutTime: settings?.checkOutTime ?? "12:00",
    directoryInfo: {
      conciergeExtension: dir.conciergeExtension ?? "100",
      roomServiceExtension: dir.roomServiceExtension ?? "200",
      housekeepingExtension: dir.housekeepingExtension ?? "300",
      spaHours: dir.spaHours ?? "09:00 - 23:00",
      breakfastHours: dir.breakfastHours ?? "06:30 - 10:30",
    },
  };

  return (
    <ServicesManager
      initialCategories={catDtos}
      initialSettings={settingsDto}
      flags={{
        enable_room_service: flags.enable_room_service,
        enable_in_room_wifi_portal: flags.enable_in_room_wifi_portal,
      }}
      currency={settings?.currency ?? "SAR"}
      locale={locale}
    />
  );
}
