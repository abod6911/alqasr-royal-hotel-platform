import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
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

const brandingSchema = z.object({
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  taglineAr: z.string().trim().max(240).optional().nullable(),
  taglineEn: z.string().trim().max(240).optional().nullable(),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
      message: "Logo URL must be a relative path or HTTPS URL",
    })
    .optional()
    .nullable(),
  currency: z.string().trim().regex(/^[A-Z]{3}$/, "Currency must be 3-letter ISO code"),
  primaryColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  accentColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/),
  contactPhone: z.string().trim().min(6).max(32),
  contactEmail: z.string().trim().email().max(254),
  whatsappNumber: z.string().trim().max(32).optional().nullable(),
  checkInTime: z.string().trim().min(3).max(16).optional(),
  checkOutTime: z.string().trim().min(3).max(16).optional(),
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
      logoUrl: true,
      currency: true,
      primaryColor: true,
      accentColor: true,
      contactPhone: true,
      contactEmail: true,
      whatsappNumber: true,
      checkInTime: true,
      checkOutTime: true,
      updatedAt: true,
    },
  });

  if (!settings) {
    throw new NotFoundError("Hotel settings record not found");
  }

  return NextResponse.json({ ok: true, branding: settings });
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

    const saved = await tx.hotelSettings.update({
      where: { id: "default" },
      data: {
        nameAr: sanitizePlainText(input.nameAr, 120),
        nameEn: sanitizePlainText(input.nameEn, 120),
        taglineAr: input.taglineAr
          ? sanitizePlainText(input.taglineAr, 240)
          : null,
        taglineEn: input.taglineEn
          ? sanitizePlainText(input.taglineEn, 240)
          : null,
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
      },
      ipAddress,
    });

    return saved;
  });

  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe outside Next request cache
  }

  return NextResponse.json({ ok: true, branding: updated });
});
