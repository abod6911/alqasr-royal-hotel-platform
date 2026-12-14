import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import {
  AUDIT_ACTIONS,
  NotFoundError,
  ValidationError,
  encryptSecret,
  getClientIp,
  requireRole,
  sanitizePlainText,
  withApiErrorHandling,
  writeAuditLog,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const servicesSettingsSchema = z.object({
  wifiSsid: z.string().trim().min(1).max(64),
  wifiPassword: z.string().min(4).max(64).optional(),
  checkInTime: z.string().trim().min(3).max(16),
  checkOutTime: z.string().trim().min(3).max(16),
  directoryInfo: z.object({
    conciergeExtension: z.string().trim().max(20).default("100"),
    roomServiceExtension: z.string().trim().max(20).default("200"),
    housekeepingExtension: z.string().trim().max(20).default("300"),
    spaHours: z.string().trim().max(64).default("09:00 - 23:00"),
    breakfastHours: z.string().trim().max(64).default("06:30 - 10:30"),
  }),
});

export const GET = withApiErrorHandling(async (req: Request) => {
  await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "hotel_settings",
    ipAddress: getClientIp(req),
    userAgent: req.headers.get("user-agent"),
  });

  const [settings, flags] = await Promise.all([
    prisma.hotelSettings.findUnique({
      where: { id: "default" },
      select: {
        wifiSsid: true,
        checkInTime: true,
        checkOutTime: true,
        directoryInfo: true,
        currency: true,
      },
    }),
    getAllFeatureFlags(),
  ]);

  if (!settings) {
    throw new NotFoundError("Hotel settings not found");
  }

  return NextResponse.json({
    ok: true,
    settings: {
      wifiSsid: settings.wifiSsid,
      hasWifiPassword: true,
      checkInTime: settings.checkInTime,
      checkOutTime: settings.checkOutTime,
      directoryInfo: settings.directoryInfo,
      currency: settings.currency,
    },
    flags: {
      enable_room_service: flags.enable_room_service,
      enable_in_room_wifi_portal: flags.enable_in_room_wifi_portal,
    },
  });
});

export const PATCH = withApiErrorHandling(async (req: Request) => {
  const ipAddress = getClientIp(req);
  const actor = await requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"], {
    targetEntity: "hotel_settings",
    targetId: "default",
    ipAddress,
    userAgent: req.headers.get("user-agent"),
  });

  const body = await req.json().catch(() => null);
  const parsed = servicesSettingsSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(
      "Invalid Wi-Fi / directory settings",
      parsed.error.flatten()
    );
  }

  const input = parsed.data;
  const encryptedWifiPassword = input.wifiPassword
    ? encryptSecret(input.wifiPassword)
    : undefined;

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.hotelSettings.findUnique({
      where: { id: "default" },
      select: { directoryInfo: true },
    });
    const prevDir =
      existing?.directoryInfo &&
      typeof existing.directoryInfo === "object" &&
      !Array.isArray(existing.directoryInfo)
        ? (existing.directoryInfo as Record<string, unknown>)
        : {};

    const saved = await tx.hotelSettings.update({
      where: { id: "default" },
      data: {
        wifiSsid: sanitizePlainText(input.wifiSsid, 64),
        ...(encryptedWifiPassword
          ? { wifiPasswordEncrypted: encryptedWifiPassword }
          : {}),
        checkInTime: sanitizePlainText(input.checkInTime, 16),
        checkOutTime: sanitizePlainText(input.checkOutTime, 16),
        directoryInfo: {
          ...prevDir,
          conciergeExtension: sanitizePlainText(
            input.directoryInfo.conciergeExtension,
            20
          ),
          roomServiceExtension: sanitizePlainText(
            input.directoryInfo.roomServiceExtension,
            20
          ),
          housekeepingExtension: sanitizePlainText(
            input.directoryInfo.housekeepingExtension,
            20
          ),
          spaHours: sanitizePlainText(input.directoryInfo.spaHours, 64),
          breakfastHours: sanitizePlainText(
            input.directoryInfo.breakfastHours,
            64
          ),
        },
      },
      select: {
        wifiSsid: true,
        checkInTime: true,
        checkOutTime: true,
        directoryInfo: true,
      },
    });

    await writeAuditLog({
      tx,
      actorUserId: actor.id,
      actorRole: actor.role,
      actionType: AUDIT_ACTIONS.WIFI_SETTINGS_UPDATED,
      targetEntity: "hotel_settings",
      targetId: "default",
      metadata: {
        wifiSsid: saved.wifiSsid,
        wifiPasswordRotated: Boolean(encryptedWifiPassword),
        checkInTime: saved.checkInTime,
        checkOutTime: saved.checkOutTime,
      },
      ipAddress,
    });

    return saved;
  });

  return NextResponse.json({
    ok: true,
    settings: {
      ...updated,
      hasWifiPassword: true,
    },
  });
});
