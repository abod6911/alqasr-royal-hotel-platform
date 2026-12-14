import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  extractHotelsFromDirectory,
  type ManagedHotelRecord,
} from "@/lib/admin/hotels-registry";
import { prisma } from "@/lib/db/prisma";
import { normalizeCustomization } from "@/lib/public/types";
import {
  AUDIT_ACTIONS,
  ConflictError,
  NotFoundError,
  ValidationError,
  getClientIp,
  hashPassword,
  requireRole,
  sanitizeEmail,
  sanitizePhone,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const createHotelSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, or dashes"),
  nameAr: z.string().trim().min(2).max(120),
  nameEn: z.string().trim().min(2).max(120),
  taglineAr: z.string().trim().max(240).optional().nullable(),
  taglineEn: z.string().trim().max(240).optional().nullable(),
  cityAr: z.string().trim().min(2).max(80),
  cityEn: z.string().trim().min(2).max(80),
  currency: z.string().trim().regex(/^[A-Z]{3}$/).default("SAR"),
  primaryColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#121212"),
  accentColor: z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/).default("#C5A059"),
  logoUrl: z
    .string()
    .trim()
    .max(600)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
      message: "Logo URL must start with https:// or /",
    })
    .optional()
    .nullable(),
  heroVideoUrl: z
    .string()
    .trim()
    .max(600)
    .refine((v) => !v || v.startsWith("https://") || v.startsWith("/"), {
      message: "Video URL must start with https:// or /",
    })
    .optional()
    .nullable(),
  heroVideoEnabled: z.boolean().default(false),
  contactPhone: z.string().trim().min(6).max(32).default("+966115550100"),
  contactEmail: z.string().trim().email().max(254).default("concierge@alqasr-hotel.sa"),
  customDomain: z.string().trim().max(180).optional().nullable(),
  privateNotes: z.string().trim().max(1000).optional().nullable(),
  activateAsShowcase: z.boolean().default(false),
  // Optional new Hotel Owner login credentials created atomically with the hotel
  createOwnerAccount: z.boolean().default(true),
  ownerFullName: z.string().trim().min(2).max(120).optional(),
  ownerEmail: z.string().trim().email().max(254).optional(),
  ownerPassword: z.string().min(8).max(128).optional(),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "managed_hotels",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const [settings, bookingsCount, roomsCount, ownersCount] = await Promise.all([
    prisma.hotelSettings.findUnique({ where: { id: "default" } }),
    prisma.booking.count(),
    prisma.room.count(),
    prisma.user.count({ where: { role: "HOTEL_OWNER" } }),
  ]);

  if (!settings) {
    throw new NotFoundError("Hotel settings record not found");
  }

  const hotels = extractHotelsFromDirectory(settings.directoryInfo, settings);

  return NextResponse.json({
    ok: true,
    hotels,
    portfolioStats: {
      totalHotels: hotels.length,
      activeHotels: hotels.filter((h) => h.status === "ACTIVE").length,
      ownersCount,
      roomsCount,
      bookingsCount,
    },
  });
});

export const POST = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["PLATFORM_OWNER"], {
    targetEntity: "managed_hotels",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = createHotelSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError("Invalid hotel configuration", parsed.error.flatten());
  }

  const input = parsed.data;
  const cleanOwnerEmail = input.ownerEmail ? sanitizeEmail(input.ownerEmail) : null;

  if (input.createOwnerAccount) {
    if (!cleanOwnerEmail || !input.ownerPassword || !input.ownerFullName) {
      throw new ValidationError(
        "Owner full name, email, and 8+ char password are required when creating a hotel owner login"
      );
    }
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanOwnerEmail },
    });
    if (existingUser) {
      throw new ConflictError("An account with this owner email already exists");
    }
  }

  const passwordHash =
    input.createOwnerAccount && input.ownerPassword
      ? await hashPassword(input.ownerPassword)
      : null;

  const result = await prisma.$transaction(async (tx) => {
    const settings = await tx.hotelSettings.findUnique({
      where: { id: "default" },
    });
    if (!settings) {
      throw new NotFoundError("Hotel settings record not found");
    }

    const existingHotels = extractHotelsFromDirectory(
      settings.directoryInfo,
      settings
    );
    if (existingHotels.some((h) => h.slug === input.slug.toLowerCase())) {
      throw new ConflictError(`Hotel slug '${input.slug}' already exists`);
    }

    let createdOwner: {
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
      role: "HOTEL_OWNER";
      isActive: boolean;
      createdAt: Date;
    } | null = null;

    if (input.createOwnerAccount && cleanOwnerEmail && passwordHash && input.ownerFullName) {
      const user = await tx.user.create({
        data: {
          fullName: sanitizePlainText(input.ownerFullName, 120),
          email: cleanOwnerEmail,
          phone: sanitizePhone(input.contactPhone),
          passwordHash,
          role: "HOTEL_OWNER",
          isActive: true,
          sessionVersion: 1,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });
      createdOwner = { ...user, role: "HOTEL_OWNER" };
    }

    const nowIso = new Date().toISOString();
    const newHotel: ManagedHotelRecord = {
      id: crypto.randomUUID(),
      slug: input.slug.toLowerCase(),
      nameAr: sanitizePlainText(input.nameAr, 120),
      nameEn: sanitizePlainText(input.nameEn, 120),
      taglineAr: input.taglineAr
        ? sanitizePlainText(input.taglineAr, 240)
        : "ضيافة فاخرة وتجربة إقامة ذكية",
      taglineEn: input.taglineEn
        ? sanitizePlainText(input.taglineEn, 240)
        : "Luxury Hospitality & Smart Stay Experience",
      cityAr: sanitizePlainText(input.cityAr, 80),
      cityEn: sanitizePlainText(input.cityEn, 80),
      currency: input.currency.toUpperCase(),
      primaryColor: input.primaryColor.toUpperCase(),
      accentColor: input.accentColor.toUpperCase(),
      logoUrl: input.logoUrl ? input.logoUrl.trim() : null,
      heroVideoUrl: input.heroVideoUrl ? input.heroVideoUrl.trim() : null,
      heroVideoEnabled: input.heroVideoEnabled,
      contactPhone: sanitizePhone(input.contactPhone),
      contactEmail: sanitizeEmail(input.contactEmail),
      customDomain: input.customDomain
        ? sanitizePlainText(input.customDomain, 180)
        : null,
      privateNotes: input.privateNotes
        ? sanitizePlainText(input.privateNotes, 1000)
        : null,
      ownerUserId: createdOwner?.id ?? null,
      ownerEmail: createdOwner?.email ?? cleanOwnerEmail,
      status: "ACTIVE",
      isPrimaryShowcase: input.activateAsShowcase,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const nextHotels = existingHotels
      .map((h) =>
        input.activateAsShowcase ? { ...h, isPrimaryShowcase: false } : h
      )
      .concat(newHotel);

    const prevDir =
      settings.directoryInfo &&
      typeof settings.directoryInfo === "object" &&
      !Array.isArray(settings.directoryInfo)
        ? (settings.directoryInfo as Record<string, unknown>)
        : {};

    const prevCustom = normalizeCustomization(prevDir);
    const nextCustom = input.activateAsShowcase
      ? {
          ...prevCustom,
          heroVideoUrl: newHotel.heroVideoUrl ?? prevCustom.heroVideoUrl,
          heroVideoEnabled: newHotel.heroVideoEnabled,
        }
      : prevCustom;

    await tx.hotelSettings.update({
      where: { id: "default" },
      data: {
        ...(input.activateAsShowcase
          ? {
              nameAr: newHotel.nameAr,
              nameEn: newHotel.nameEn,
              taglineAr: newHotel.taglineAr,
              taglineEn: newHotel.taglineEn,
              cityAr: newHotel.cityAr,
              cityEn: newHotel.cityEn,
              currency: newHotel.currency,
              primaryColor: newHotel.primaryColor,
              accentColor: newHotel.accentColor,
              logoUrl: newHotel.logoUrl,
              contactPhone: newHotel.contactPhone,
              contactEmail: newHotel.contactEmail,
            }
          : {}),
        directoryInfo: {
          ...prevDir,
          customization: nextCustom,
          hotels: nextHotels,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.HOTEL_SETTINGS_UPDATED,
      targetEntity: "managed_hotels",
      targetId: newHotel.id,
      metadata: {
        slug: newHotel.slug,
        nameEn: newHotel.nameEn,
        ownerEmail: newHotel.ownerEmail,
        activateAsShowcase: input.activateAsShowcase,
      },
      ipAddress,
    });

    return { hotel: newHotel, createdOwner };
  });

  try {
    revalidatePath("/", "layout");
  } catch {
    // Safe outside Next cache context
  }

  return NextResponse.json(
    {
      ok: true,
      hotel: result.hotel,
      owner: result.createdOwner
        ? {
            ...result.createdOwner,
            lastLoginAt: null,
            createdAt: result.createdOwner.createdAt.toISOString(),
          }
        : null,
    },
    { status: 201 }
  );
});
