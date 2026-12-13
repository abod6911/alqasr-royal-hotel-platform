import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { requireFeatureFlag } from "@/lib/feature-flags";
import {
  NotFoundError,
  decryptSecret,
  requireActiveStaySession,
  withApiErrorHandling,
} from "@/lib/security";
import { buildWifiQrString, generateQrDataUrl } from "@/lib/security/qr";

export const dynamic = "force-dynamic";

export const GET = withApiErrorHandling(
  async (
    _req: Request,
    context: { params: Promise<{ roomNumber: string }> }
  ) => {
    const { roomNumber } = await context.params;
    await requireActiveStaySession(roomNumber);
    await requireFeatureFlag("enable_in_room_wifi_portal");

    const settings = await prisma.hotelSettings.findUnique({
      where: { id: "default" },
      select: {
        wifiSsid: true,
        wifiPasswordEncrypted: true,
      },
    });
    if (!settings) {
      throw new NotFoundError("Hotel Wi-Fi settings not configured");
    }

    const password = decryptSecret(settings.wifiPasswordEncrypted);
    const wifiQrString = buildWifiQrString(settings.wifiSsid, password);
    const qrCodeDataUrl = await generateQrDataUrl(wifiQrString);

    return NextResponse.json({
      ok: true,
      wifi: {
        ssid: settings.wifiSsid,
        password,
        qrCodeDataUrl,
      },
    });
  }
);
