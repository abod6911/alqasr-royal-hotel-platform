import { prisma } from "@/lib/db/prisma";
import { listFeatureFlagRecords } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { requireRole } from "@/lib/security";
import {
  BrandingPanel,
  type BrandingSettingsDto,
} from "@/components/admin/branding-panel";
import {
  FeatureFlagsPanel,
  type AdminFeatureFlagItem,
} from "@/components/admin/feature-flags-panel";
import {
  HotelOwnersPanel,
  type HotelOwnerRow,
} from "@/components/admin/hotel-owners-panel";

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
          logoUrl: true,
          currency: true,
          primaryColor: true,
          accentColor: true,
          contactPhone: true,
          contactEmail: true,
          whatsappNumber: true,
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

  const initialBranding: BrandingSettingsDto = settings ?? {
    nameAr: "فندق القصر الملكي",
    nameEn: "Al-Qasr Royal Hotel",
    taglineAr: "ضيافة سعودية فاخرة وتجربة إقامة ذكية",
    taglineEn: "Luxury Saudi Hospitality & Smart Stay Experience",
    logoUrl: null,
    currency: "SAR",
    primaryColor: "#0F172A",
    accentColor: "#C5A059",
    contactPhone: "+966115550100",
    contactEmail: "concierge@alqasr-hotel.sa",
    whatsappNumber: "+966505550100",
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
    <div className="space-y-8">
      <FeatureFlagsPanel initialRecords={initialRecords} locale={locale} />
      <BrandingPanel initialBranding={initialBranding} locale={locale} />
      <HotelOwnersPanel initialOwners={initialOwners} locale={locale} />
    </div>
  );
}
