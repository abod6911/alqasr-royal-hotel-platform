import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { extractHotelsFromDirectory } from "@/lib/admin/hotels-registry";
import { prisma } from "@/lib/db/prisma";
import { normalizeCustomization } from "@/lib/public/types";
import {
  AUDIT_ACTIONS,
  NotFoundError,
  ValidationError,
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

const patchHotelSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  activateAsShowcase: z.boolean().optional(),
  nameAr: z.string().trim().min(2).max(120).optional(),
  nameEn: z.string().trim().min(2).max(120).optional(),
  privateNotes: z.string().trim().max(1000).optional().nullable(),
});

export const PATCH = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["PLATFORM_OWNER"], {
      targetEntity: "managed_hotels",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    const body = await req.json().catch(() => null);
    const parsed = patchHotelSchema.safeParse(body);
    if (!parsed.success) {
      throw new ValidationError("Invalid hotel update", parsed.error.flatten());
    }

    const input = parsed.data;
    const updatedHotel = await prisma.$transaction(async (tx) => {
      const settings = await tx.hotelSettings.findUnique({
        where: { id: "default" },
      });
      if (!settings) {
        throw new NotFoundError("Hotel settings record not found");
      }

      const hotels = extractHotelsFromDirectory(settings.directoryInfo, settings);
      const target = hotels.find((h) => h.id === id);
      if (!target) {
        throw new NotFoundError("Hotel not found");
      }

      const nextTarget = {
        ...target,
        ...(input.status ? { status: input.status } : {}),
        ...(input.nameAr ? { nameAr: sanitizePlainText(input.nameAr, 120) } : {}),
        ...(input.nameEn ? { nameEn: sanitizePlainText(input.nameEn, 120) } : {}),
        ...(input.privateNotes !== undefined
          ? {
              privateNotes: input.privateNotes
                ? sanitizePlainText(input.privateNotes, 1000)
                : null,
            }
          : {}),
        ...(input.activateAsShowcase ? { isPrimaryShowcase: true, status: "ACTIVE" as const } : {}),
        updatedAt: new Date().toISOString(),
      };

      const nextHotels = hotels.map((h) => {
        if (h.id === id) return nextTarget;
        return input.activateAsShowcase ? { ...h, isPrimaryShowcase: false } : h;
      });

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
            heroVideoUrl: nextTarget.heroVideoUrl ?? prevCustom.heroVideoUrl,
            heroVideoEnabled: nextTarget.heroVideoEnabled,
          }
        : prevCustom;

      await tx.hotelSettings.update({
        where: { id: "default" },
        data: {
          ...(input.activateAsShowcase
            ? {
                nameAr: nextTarget.nameAr,
                nameEn: nextTarget.nameEn,
                taglineAr: nextTarget.taglineAr,
                taglineEn: nextTarget.taglineEn,
                cityAr: nextTarget.cityAr,
                cityEn: nextTarget.cityEn,
                currency: nextTarget.currency,
                primaryColor: nextTarget.primaryColor,
                accentColor: nextTarget.accentColor,
                logoUrl: nextTarget.logoUrl,
                contactPhone: nextTarget.contactPhone,
                contactEmail: nextTarget.contactEmail,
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
        targetId: id,
        metadata: {
          slug: nextTarget.slug,
          status: nextTarget.status,
          activateAsShowcase: Boolean(input.activateAsShowcase),
        },
        ipAddress,
      });

      return nextTarget;
    });

    try {
      revalidatePath("/", "layout");
    } catch {
      // Safe outside Next cache context
    }

    return NextResponse.json({ ok: true, hotel: updatedHotel });
  }
);

export const DELETE = withApiErrorHandling(
  async (
    req: Request,
    context: { params: Promise<{ id: string }> }
  ) => {
    const { id } = await context.params;
    const ipAddress = getClientIp(req);
    const actor = await requireRole(["PLATFORM_OWNER"], {
      targetEntity: "managed_hotels",
      targetId: id,
      ipAddress,
      userAgent: req.headers.get("user-agent"),
    });

    await prisma.$transaction(async (tx) => {
      const settings = await tx.hotelSettings.findUnique({
        where: { id: "default" },
      });
      if (!settings) {
        throw new NotFoundError("Hotel settings record not found");
      }

      const hotels = extractHotelsFromDirectory(settings.directoryInfo, settings);
      const target = hotels.find((h) => h.id === id);
      if (!target) {
        throw new NotFoundError("Hotel not found");
      }
      if (target.isPrimaryShowcase || hotels.length <= 1) {
        throw new ValidationError(
          "Cannot delete the active primary hotel. Activate another hotel first."
        );
      }

      const nextHotels = hotels.filter((h) => h.id !== id);
      const prevDir =
        settings.directoryInfo &&
        typeof settings.directoryInfo === "object" &&
        !Array.isArray(settings.directoryInfo)
          ? (settings.directoryInfo as Record<string, unknown>)
          : {};

      await tx.hotelSettings.update({
        where: { id: "default" },
        data: {
          directoryInfo: {
            ...prevDir,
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
        targetId: id,
        metadata: { deletedSlug: target.slug, deletedNameEn: target.nameEn },
        ipAddress,
      });
    });

    return NextResponse.json({ ok: true });
  }
);
