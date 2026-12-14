import crypto from "node:crypto";
import {
  DEFAULT_PUBLIC_HOTEL,
  normalizeCustomization,
  type SiteCustomizationConfig,
} from "@/lib/public/types";

export type ManagedHotelStatus = "ACTIVE" | "SUSPENDED";

export interface ManagedHotelRecord {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  cityAr: string;
  cityEn: string;
  currency: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  heroVideoUrl: string | null;
  heroVideoEnabled: boolean;
  contactPhone: string;
  contactEmail: string;
  customDomain: string | null;
  privateNotes: string | null;
  ownerUserId: string | null;
  ownerEmail: string | null;
  status: ManagedHotelStatus;
  isPrimaryShowcase: boolean;
  createdAt: string;
  updatedAt: string;
}

export function extractHotelsFromDirectory(
  directoryInfo: unknown,
  fallbackSettings?: {
    nameAr: string;
    nameEn: string;
    taglineAr: string | null;
    taglineEn: string | null;
    cityAr: string;
    cityEn: string;
    currency: string;
    primaryColor: string;
    accentColor: string;
    logoUrl: string | null;
    contactPhone: string;
    contactEmail: string;
  }
): ManagedHotelRecord[] {
  const nowIso = new Date().toISOString();
  const baseCustom: SiteCustomizationConfig = normalizeCustomization(directoryInfo);

  const dirObj =
    directoryInfo && typeof directoryInfo === "object" && !Array.isArray(directoryInfo)
      ? (directoryInfo as Record<string, unknown>)
      : {};

  const rawHotels = Array.isArray(dirObj.hotels) ? dirObj.hotels : [];
  if (rawHotels.length > 0) {
    return rawHotels
      .filter((h): h is Record<string, unknown> => Boolean(h && typeof h === "object"))
      .map((h) => ({
        id: typeof h.id === "string" ? h.id : crypto.randomUUID(),
        slug: typeof h.slug === "string" ? h.slug : "hotel",
        nameAr: typeof h.nameAr === "string" ? h.nameAr : DEFAULT_PUBLIC_HOTEL.nameAr,
        nameEn: typeof h.nameEn === "string" ? h.nameEn : DEFAULT_PUBLIC_HOTEL.nameEn,
        taglineAr: typeof h.taglineAr === "string" ? h.taglineAr : DEFAULT_PUBLIC_HOTEL.taglineAr,
        taglineEn: typeof h.taglineEn === "string" ? h.taglineEn : DEFAULT_PUBLIC_HOTEL.taglineEn,
        cityAr: typeof h.cityAr === "string" ? h.cityAr : DEFAULT_PUBLIC_HOTEL.cityAr,
        cityEn: typeof h.cityEn === "string" ? h.cityEn : DEFAULT_PUBLIC_HOTEL.cityEn,
        currency: typeof h.currency === "string" ? h.currency : "SAR",
        primaryColor: typeof h.primaryColor === "string" ? h.primaryColor : "#121212",
        accentColor: typeof h.accentColor === "string" ? h.accentColor : "#C5A059",
        logoUrl: typeof h.logoUrl === "string" ? h.logoUrl : null,
        heroVideoUrl: typeof h.heroVideoUrl === "string" ? h.heroVideoUrl : null,
        heroVideoEnabled: Boolean(h.heroVideoEnabled),
        contactPhone:
          typeof h.contactPhone === "string"
            ? h.contactPhone
            : DEFAULT_PUBLIC_HOTEL.contactPhone,
        contactEmail:
          typeof h.contactEmail === "string"
            ? h.contactEmail
            : DEFAULT_PUBLIC_HOTEL.contactEmail,
        customDomain: typeof h.customDomain === "string" ? h.customDomain : null,
        privateNotes: typeof h.privateNotes === "string" ? h.privateNotes : null,
        ownerUserId: typeof h.ownerUserId === "string" ? h.ownerUserId : null,
        ownerEmail: typeof h.ownerEmail === "string" ? h.ownerEmail : null,
        status: h.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
        isPrimaryShowcase: Boolean(h.isPrimaryShowcase),
        createdAt: typeof h.createdAt === "string" ? h.createdAt : nowIso,
        updatedAt: typeof h.updatedAt === "string" ? h.updatedAt : nowIso,
      }));
  }

  // Bootstrap initial primary hotel record from active hotel_settings
  const s = fallbackSettings;
  return [
    {
      id: "hotel-primary-default",
      slug: "alqasr-royal",
      nameAr: s?.nameAr ?? DEFAULT_PUBLIC_HOTEL.nameAr,
      nameEn: s?.nameEn ?? DEFAULT_PUBLIC_HOTEL.nameEn,
      taglineAr: s?.taglineAr ?? DEFAULT_PUBLIC_HOTEL.taglineAr,
      taglineEn: s?.taglineEn ?? DEFAULT_PUBLIC_HOTEL.taglineEn,
      cityAr: s?.cityAr ?? DEFAULT_PUBLIC_HOTEL.cityAr,
      cityEn: s?.cityEn ?? DEFAULT_PUBLIC_HOTEL.cityEn,
      currency: s?.currency ?? "SAR",
      primaryColor: s?.primaryColor ?? "#121212",
      accentColor: s?.accentColor ?? "#C5A059",
      logoUrl: s?.logoUrl ?? null,
      heroVideoUrl: baseCustom.heroVideoUrl,
      heroVideoEnabled: baseCustom.heroVideoEnabled,
      contactPhone: s?.contactPhone ?? DEFAULT_PUBLIC_HOTEL.contactPhone,
      contactEmail: s?.contactEmail ?? DEFAULT_PUBLIC_HOTEL.contactEmail,
      customDomain: null,
      privateNotes: null,
      ownerUserId: "00000000-0000-4000-8000-000000000002",
      ownerEmail: "owner@alqasr-hotel.sa",
      status: "ACTIVE",
      isPrimaryShowcase: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
