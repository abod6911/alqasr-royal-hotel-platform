import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { normalizeCustomization } from "@/lib/public/types";
import {
  AUDIT_ACTIONS,
  NotFoundError,
  ValidationError,
  getClientIp,
  requireRole,
  sanitizeEmail,
  sanitizePhone,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const safeUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
    message: "URL must start with https:// or /",
  })
  .optional()
  .nullable();

const customizationSchema = z
  .object({
    heroVideoEnabled: z.boolean().optional(),
    heroVideoUrl: safeUrlSchema,
    heroImageUrl: safeUrlSchema,
    heroEyebrowAr: z.string().trim().max(120).optional(),
    heroEyebrowEn: z.string().trim().max(120).optional(),
    heroCtaLabelAr: z.string().trim().max(80).optional(),
    heroCtaLabelEn: z.string().trim().max(80).optional(),
    featuredTitleAr: z.string().trim().max(140).optional(),
    featuredTitleEn: z.string().trim().max(140).optional(),
    highlight1TitleAr: z.string().trim().max(120).optional(),
    highlight1TitleEn: z.string().trim().max(120).optional(),
    highlight1BodyAr: z.string().trim().max(300).optional(),
    highlight1BodyEn: z.string().trim().max(300).optional(),
    highlight2TitleAr: z.string().trim().max(120).optional(),
    highlight2TitleEn: z.string().trim().max(120).optional(),
    highlight2BodyAr: z.string().trim().max(300).optional(),
    highlight2BodyEn: z.string().trim().max(300).optional(),
    highlight3TitleAr: z.string().trim().max(120).optional(),
    highlight3TitleEn: z.string().trim().max(120).optional(),
    highlight3BodyAr: z.string().trim().max(300).optional(),
    highlight3BodyEn: z.string().trim().max(300).optional(),
    buttonRadius: z.enum(["pill", "soft", "sharp"]).optional(),
    animationStyle: z.enum(["subtle", "expressive", "minimal"]).optional(),
    instagramUrl: safeUrlSchema,
    xUrl: safeUrlSchema,
    mapsUrl: safeUrlSchema,
  })
  .optional();

const brandingSchema = z.object({
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  taglineAr: z.string().trim().max(240).optional().nullable(),
  taglineEn: z.string().trim().max(240).optional().nullable(),
  cityAr: z.string().trim().max(80).optional(),
  cityEn: z.string().trim().max(80).optional(),
  addressAr: z.string().trim().max(240).optional(),
  addressEn: z.string().trim().max(240).optional(),
  logoUrl: safeUrlSchema,
  currency: z
    .string()
    .trim()
    .regex(/^[A-Z]{3}$/, "Currency must be 3-letter ISO code"),
  primaryColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  accentColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  contactPhone: z.string().trim().min(6).max(32),
  contactEmail: z.string().trim().email().max(254),
  whatsappNumber: z.string().trim().max(32).optional().nullable(),
  checkInTime: z.string().trim().min(3).max(16).optional(),
  checkOutTime: z.string().trim().min(3).max(16).optional(),
  customization: customizationSchema,
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "hotel_settings",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const settings = await prisma.hotelSettings.findUnique({
    where: { id: "default" },
    select: {
      id: true,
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
      updatedAt: true,
    },
  });

  if (!settings) {
    throw new NotFoundError("Hotel settings record not found");
  }

  return NextResponse.json({
    ok: true,
    branding: {
      ...settings,
      customization: normalizeCustomization(settings.directoryInfo),
    },
  });
});

export const PATCH = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "hotel_settings",
    targetId: "default",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = brandingSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid branding settings", parsed.error.flatten());
  }

  const input = parsed.data;
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.hotelSettings.findUnique({
      where: { id: "default" },
    });
    if (!existing) {
      throw new NotFoundError("Hotel settings record not found");
    }

    const prevDir =
      existing.directoryInfo &&
      typeof existing.directoryInfo === "object" &&
      !Array.isArray(existing.directoryInfo)
        ? (existing.directoryInfo as Record<string, unknown>)
        : {};

    const prevCustom = normalizeCustomization(prevDir);
    const inc = input.customization;
    const nextCustom = inc
      ? normalizeCustomization({
          ...prevCustom,
          ...inc,
          heroEyebrowAr: inc.heroEyebrowAr
            ? sanitizePlainText(inc.heroEyebrowAr, 120)
            : prevCustom.heroEyebrowAr,
          heroEyebrowEn: inc.heroEyebrowEn
            ? sanitizePlainText(inc.heroEyebrowEn, 120)
            : prevCustom.heroEyebrowEn,
          heroCtaLabelAr: inc.heroCtaLabelAr
            ? sanitizePlainText(inc.heroCtaLabelAr, 80)
            : prevCustom.heroCtaLabelAr,
          heroCtaLabelEn: inc.heroCtaLabelEn
            ? sanitizePlainText(inc.heroCtaLabelEn, 80)
            : prevCustom.heroCtaLabelEn,
          featuredTitleAr: inc.featuredTitleAr
            ? sanitizePlainText(inc.featuredTitleAr, 140)
            : prevCustom.featuredTitleAr,
          featuredTitleEn: inc.featuredTitleEn
            ? sanitizePlainText(inc.featuredTitleEn, 140)
            : prevCustom.featuredTitleEn,
          highlight1TitleAr: inc.highlight1TitleAr
            ? sanitizePlainText(inc.highlight1TitleAr, 120)
            : prevCustom.highlight1TitleAr,
          highlight1TitleEn: inc.highlight1TitleEn
            ? sanitizePlainText(inc.highlight1TitleEn, 120)
            : prevCustom.highlight1TitleEn,
          highlight1BodyAr: inc.highlight1BodyAr
            ? sanitizePlainText(inc.highlight1BodyAr, 300)
            : prevCustom.highlight1BodyAr,
          highlight1BodyEn: inc.highlight1BodyEn
            ? sanitizePlainText(inc.highlight1BodyEn, 300)
            : prevCustom.highlight1BodyEn,
          highlight2TitleAr: inc.highlight2TitleAr
            ? sanitizePlainText(inc.highlight2TitleAr, 120)
            : prevCustom.highlight2TitleAr,
          highlight2TitleEn: inc.highlight2TitleEn
            ? sanitizePlainText(inc.highlight2TitleEn, 120)
            : prevCustom.highlight2TitleEn,
          highlight2BodyAr: inc.highlight2BodyAr
            ? sanitizePlainText(inc.highlight2BodyAr, 300)
            : prevCustom.highlight2BodyAr,
          highlight2BodyEn: inc.highlight2BodyEn
            ? sanitizePlainText(inc.highlight2BodyEn, 300)
            : prevCustom.highlight2BodyEn,
          highlight3TitleAr: inc.highlight3TitleAr
            ? sanitizePlainText(inc.highlight3TitleAr, 120)
            : prevCustom.highlight3TitleAr,
          highlight3TitleEn: inc.highlight3TitleEn
            ? sanitizePlainText(inc.highlight3TitleEn, 120)
            : prevCustom.highlight3TitleEn,
          highlight3BodyAr: inc.highlight3BodyAr
            ? sanitizePlainText(inc.highlight3BodyAr, 300)
            : prevCustom.highlight3BodyAr,
          highlight3BodyEn: inc.highlight3BodyEn
            ? sanitizePlainText(inc.highlight3BodyEn, 300)
            : prevCustom.highlight3BodyEn,
        })
      : prevCustom;

    const saved = await tx.hotelSettings.update({
      where: { id: "default" },
      data: {
        nameAr: sanitizePlainText(input.nameAr, 120),
        nameEn: sanitizePlainText(input.nameEn, 120),
        taglineAr: input.taglineAr ? sanitizePlainText(input.taglineAr, 240) : null,
        taglineEn: input.taglineEn ? sanitizePlainText(input.taglineEn, 240) : null,
        ...(input.cityAr ? { cityAr: sanitizePlainText(input.cityAr, 80) } : {}),
        ...(input.cityEn ? { cityEn: sanitizePlainText(input.cityEn, 80) } : {}),
        ...(input.addressAr
          ? { addressAr: sanitizePlainText(input.addressAr, 240) }
          : {}),
        ...(input.addressEn
          ? { addressEn: sanitizePlainText(input.addressEn, 240) }
          : {}),
        logoUrl: input.logoUrl ? input.logoUrl.trim() : null,
        currency: input.currency.toUpperCase(),
        primaryColor: input.primaryColor.toUpperCase(),
        accentColor: input.accentColor.toUpperCase(),
        contactPhone: sanitizePhone(input.contactPhone),
        contactEmail: sanitizeEmail(input.contactEmail),
        whatsappNumber: input.whatsappNumber
          ? sanitizePhone(input.whatsappNumber)
          : null,
        ...(input.checkInTime
          ? { checkInTime: sanitizePlainText(input.checkInTime, 16) }
          : {}),
        ...(input.checkOutTime
          ? { checkOutTime: sanitizePlainText(input.checkOutTime, 16) }
          : {}),
        directoryInfo: {
          ...prevDir,
          customization: nextCustom,
        } as unknown as Prisma.InputJsonValue,
      },
      select: {
        id: true,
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
        updatedAt: true,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.HOTEL_SETTINGS_UPDATED,
      targetEntity: "hotel_settings",
      targetId: "default",
      metadata: {
        previousCurrency: existing.currency,
        newCurrency: saved.currency,
        nameEn: saved.nameEn,
        primaryColor: saved.primaryColor,
        accentColor: saved.accentColor,
        heroVideoEnabled: nextCustom.heroVideoEnabled,
      },
      ipAddress,
    });

    return {
      ...saved,
      customization: nextCustom,
    };
  });

  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe outside Next request cache
  }

  return NextResponse.json({ ok: true, branding: updated });
});
