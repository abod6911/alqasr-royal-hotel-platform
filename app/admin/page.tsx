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

  const [locale, flagRecords, settings, owners] = await Promise.all([
    getLocaleFromCookies(),
    listFeatureFlagRecords(),
    prisma.hotelSettings
      .findUnique({
        where: { id: "default" },
        select: {
          nameAr: true,
          nameEn: true,
          taglineAr: true,
          taglineEn: true,
          cityAr: true,
          cityEn: true,
          addressAr: true,
          addressEn: true,
          logoUrl: true,
          currency: true,
          primaryColor: true,
          accentColor: true,
          contactPhone: true,
          contactEmail: true,
          whatsappNumber: true,
          checkInTime: true,
          checkOutTime: true,
          directoryInfo: true,
        },
      })
      .catch(() => null),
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
        ...settings,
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

  return (
    <AdminWorkspace
      initialRecords={initialRecords}
      initialBranding={initialBranding}
      initialOwners={initialOwners}
      locale={locale}
    />
  );
}
