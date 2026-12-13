import { redirect } from "next/navigation";
import { Building2, KeyRound, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/db/prisma";
import { getAllFeatureFlags } from "@/lib/feature-flags";
import { getLocaleFromCookies } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { guardPublicMaintenance } from "@/lib/public/maintenance";
import {
  requireActiveStaySession,
  sanitizeRoomNumber,
  type ActiveStayContext,
} from "@/lib/security";
import { LocaleSwitcher } from "@/components/public/locale-switcher";
import { RoomPinGateForm } from "@/components/room/pin-gate-form";
import {
  RoomGuestHub,
  type InitialRoomHubState,
} from "@/components/room/room-guest-hub";

export const dynamic = "force-dynamic";

export default async function RoomPortalPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomNumber: string }>;
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  await guardPublicMaintenance();

  const [{ roomNumber: rawRoom }, query, locale, flags] = await Promise.all([
    params,
    searchParams,
    getLocaleFromCookies(),
    getAllFeatureFlags(),
  ]);
  const roomNumber = sanitizeRoomNumber(rawRoom);

  // If guest opened a signed Check-In QR URL, hand off to cookie-issuing route handler
  if (query.token && roomNumber) {
    redirect(
      `/api/room/${encodeURIComponent(roomNumber)}/verify-token?token=${encodeURIComponent(
        query.token
      )}`
    );
  }

  const t = getDictionary(locale);

  let stayContext: ActiveStayContext | null = null;
  try {
    stayContext = await requireActiveStaySession(roomNumber);
  } catch {
    stayContext = null;
  }

  if (stayContext) {
    const [hotel, booking, orders, housekeepingRequests] = await Promise.all([
      prisma.hotelSettings.findUnique({
        where: { id: "default" },
        select: {
          nameAr: true,
          nameEn: true,
          currency: true,
          contactPhone: true,
          checkInTime: true,
          checkOutTime: true,
          directoryInfo: true,
        },
      }),
      prisma.booking.findUnique({
        where: { id: stayContext.bookingId },
        select: {
          checkOutDate: true,
          roomType: { select: { nameAr: true, nameEn: true } },
        },
      }),
      prisma.roomServiceOrder.findMany({
        where: { staySessionId: stayContext.staySessionId },
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.housekeepingRequest.findMany({
        where: { staySessionId: stayContext.staySessionId },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const initialState: InitialRoomHubState = {
      stay: {
        roomNumber: stayContext.roomNumber,
        guestFullName: stayContext.guestFullName,
        bookingRef: stayContext.bookingRef,
        roomTypeNameAr: booking?.roomType.nameAr ?? "",
        roomTypeNameEn: booking?.roomType.nameEn ?? "",
        checkOutDate: booking?.checkOutDate.toISOString().slice(0, 10) ?? "",
        expiresAt: stayContext.expiresAt.toISOString(),
      },
      hotel: {
        nameAr: hotel?.nameAr ?? "فندق القصر الملكي",
        nameEn: hotel?.nameEn ?? "Al-Qasr Royal Hotel",
        currency: hotel?.currency ?? "SAR",
        contactPhone: hotel?.contactPhone ?? "+966115550100",
        checkInTime: hotel?.checkInTime ?? "15:00",
        checkOutTime: hotel?.checkOutTime ?? "12:00",
        directoryInfo:
          (hotel?.directoryInfo as Record<string, string> | null) ?? {},
      },
      flags: {
        enable_in_room_wifi_portal: flags.enable_in_room_wifi_portal,
        enable_room_service: flags.enable_room_service,
        enable_housekeeping_requests: flags.enable_housekeeping_requests,
      },
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        notes: o.notes,
        totalAmount: o.totalAmount.toString(),
        createdAt: o.createdAt.toISOString(),
        items: o.items.map((item) => ({
          id: item.id,
          itemNameAr: item.itemNameAr,
          itemNameEn: item.itemNameEn,
          quantity: item.quantity,
          lineTotal: item.lineTotal.toString(),
        })),
      })),
      housekeepingRequests: housekeepingRequests.map((r) => ({
        id: r.id,
        requestType: r.requestType,
        status: r.status,
        notes: r.notes,
        createdAt: r.createdAt.toISOString(),
      })),
    };

    return <RoomGuestHub locale={locale} initialState={initialState} />;
  }

  // Unauthenticated gate: check ONLY boolean whether room has an active stay session
  // (never leak guest name, Wi-Fi password, or booking info to unauthenticated visitors)
  const hasActiveStay = roomNumber
    ? Boolean(
        await prisma.staySession
          .findFirst({
            where: {
              isActive: true,
              revokedAt: null,
              expiresAt: { gt: new Date() },
              room: { roomNumber },
              booking: { bookingStatus: "CHECKED_IN" },
            },
            select: { id: true },
          })
          .catch(() => null)
      )
    : false;

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#FAF8F5] px-5 py-10 text-[#121212]">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-[#C5A059]" />
          <span className="text-xs font-semibold">{t.hotelName}</span>
        </div>
        <LocaleSwitcher currentLocale={locale} />
      </div>

      <section className="space-y-5 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-7 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#C5A059]/40 bg-[#FAF8F5] text-[#C5A059]">
            <KeyRound className="h-4 w-4" />
          </span>
          <div>
            <h1 className="font-editorial text-lg font-semibold text-[#121212]">
              {t.roomGateTitle} — #{roomNumber}
            </h1>
          </div>
        </div>

        {query.error === "invalid_token" ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{t.roomInvalidTokenError}</span>
          </div>
        ) : null}

        {hasActiveStay ? (
          <>
            <p className="text-sm text-[#5A5A5A]">{t.roomGateSubtitle}</p>
            <RoomPinGateForm
              roomNumber={roomNumber}
              labels={{
                pinLabel: t.roomPinLabel,
                submitButton: t.roomPinButton,
                submittingButton: t.verifyingPinButton,
              }}
            />
          </>
        ) : (
          <div className="space-y-2 rounded-xl border border-[#E8E3DC] bg-[#FAF8F5] p-5 text-center">
            <h2 className="font-editorial text-base font-semibold text-[#121212]">
              {t.roomInactiveTitle}
            </h2>
            <p className="text-xs leading-relaxed text-[#5A5A5A]">
              {t.roomInactiveBody}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
