import { extractHotelsFromDirectory } from "@/lib/admin/hotels-registry";
import { prisma } from "@/lib/db/prisma";
import { listFeatureFlagRecords } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { normalizeCustomization } from "@/lib/public/types";
import { requireRole } from "@/lib/security";
import { AdminWorkspace } from "@/components/admin/admin-workspace";
import type { BrandingSettingsDto } from "@/components/admin/branding-panel";
import type { AdminFeatureFlagItem } from "@/components/admin/feature-flags-panel";
import type { HotelOwnerRow } from "@/components/admin/hotel-owners-panel";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  await requireRole(["PLATFORM_OWNER"]);

  const [locale, flagRecords, settings, owners, roomsCount, bookingsCount] =
    await Promise.all([
      getLocaleFromCookies(),
      listFeatureFlagRecords(),
      prisma.hotelSettings.findUnique({ where: { id: "default" } }).catch(() => null),
      prisma.user
        .findMany({
          where: { role: "HOTEL_OWNER" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
          },
        })
        .catch(() => []),
      prisma.room.count().catch(() => 0),
      prisma.booking.count().catch(() => 0),
    ]);

  const initialRecords: AdminFeatureFlagItem[] = flagRecords.map((r) => ({
    key: r.key,
    isEnabled: r.isEnabled,
    updatedAt: r.updatedAt.toISOString(),
    updatedByName: r.updatedByName,
    updatedByEmail: r.updatedByEmail,
  }));

  const initialBranding: BrandingSettingsDto = settings
    ? {
        nameAr: settings.nameAr,
        nameEn: settings.nameEn,
        taglineAr: settings.taglineAr,
        taglineEn: settings.taglineEn,
        cityAr: settings.cityAr,
        cityEn: settings.cityEn,
        addressAr: settings.addressAr,
        addressEn: settings.addressEn,
        logoUrl: settings.logoUrl,
        currency: settings.currency,
        primaryColor: settings.primaryColor,
        accentColor: settings.accentColor,
        contactPhone: settings.contactPhone,
        contactEmail: settings.contactEmail,
        whatsappNumber: settings.whatsappNumber,
        checkInTime: settings.checkInTime,
        checkOutTime: settings.checkOutTime,
        customization: normalizeCustomization(settings.directoryInfo),
      }
    : {
        nameAr: "فندق القصر الملكي",
        nameEn: "Al-Qasr Royal Hotel",
        taglineAr: "ضيافة سعودية فاخرة وتجربة إقامة ذكية",
        taglineEn: "Luxury Saudi Hospitality & Smart Stay Experience",
        cityAr: "الرياض",
        cityEn: "Riyadh",
        addressAr: "طريق الملك فهد، حي العليا، الرياض 12214",
        addressEn: "King Fahd Road, Al Olaya, Riyadh 12214",
        logoUrl: null,
        currency: "SAR",
        primaryColor: "#121212",
        accentColor: "#C5A059",
        contactPhone: "+966115550100",
        contactEmail: "concierge@alqasr-hotel.sa",
        whatsappNumber: "+966505550100",
        checkInTime: "15:00",
        checkOutTime: "12:00",
        customization: normalizeCustomization(null),
      };

  const initialOwners: HotelOwnerRow[] = owners.map((o) => ({
    id: o.id,
    fullName: o.fullName,
    email: o.email,
    phone: o.phone,
    isActive: o.isActive,
    lastLoginAt: o.lastLoginAt?.toISOString() ?? null,
    createdAt: o.createdAt.toISOString(),
  }));

  const initialHotels = extractHotelsFromDirectory(
    settings?.directoryInfo,
    settings ?? undefined
  );

  return (
    <AdminWorkspace
      initialRecords={initialRecords}
      initialBranding={initialBranding}
      initialOwners={initialOwners}
      initialHotels={initialHotels}
      portfolioStats={{
        totalHotels: initialHotels.length,
        activeHotels: initialHotels.filter((h) => h.status === "ACTIVE").length,
        ownersCount: initialOwners.length,
        roomsCount,
        bookingsCount,
      }}
      locale={locale}
    />
  );
}
