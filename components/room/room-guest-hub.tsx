"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Phone, ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { formatDateLocalized, getDictionary } from "@/lib/i18n/dictionaries";
import { LocaleSwitcher } from "@/components/public/locale-switcher";
import { HotelDirectoryCard } from "./directory-card";
import {
  HousekeepingSection,
  type RoomHousekeepingDto,
} from "./housekeeping-section";
import { RoomServiceSection, type RoomOrderDto } from "./room-service-section";
import { WifiAccessCard } from "./wifi-card";

export interface InitialRoomHubState {
  stay: {
    roomNumber: string;
    guestFullName: string;
    bookingRef: string;
    roomTypeNameAr: string;
    roomTypeNameEn: string;
    checkOutDate: string;
    expiresAt: string;
  };
  hotel: {
    nameAr: string;
    nameEn: string;
    currency: string;
    contactPhone: string;
    checkInTime: string;
    checkOutTime: string;
    directoryInfo: Record<string, string>;
  };
  flags: {
    enable_in_room_wifi_portal: boolean;
    enable_room_service: boolean;
    enable_housekeeping_requests: boolean;
  };
  orders: RoomOrderDto[];
  housekeepingRequests: RoomHousekeepingDto[];
}

export function RoomGuestHub({
  locale,
  initialState,
}: {
  locale: Locale;
  initialState: InitialRoomHubState;
}) {
  const router = useRouter();
  const t = getDictionary(locale);
  const [state, setState] = useState<InitialRoomHubState>(initialState);
  const [revoked, setRevoked] = useState(false);

  const handleSessionRevoked = useCallback(() => {
    setRevoked(true);
    setTimeout(() => {
      router.refresh();
    }, 1200);
  }, [router]);

  const refreshState = useCallback(async () => {
    const res = await fetch(
      `/api/room/${encodeURIComponent(state.stay.roomNumber)}/state`,
      { cache: "no-store" }
    );
    if (res.status === 401) {
      handleSessionRevoked();
      return;
    }
    if (!res.ok) return;
    const data = (await res.json()) as {
      ok?: boolean;
    } & Partial<InitialRoomHubState>;
    if (data.ok && data.stay && data.hotel && data.flags) {
      setState({
        stay: data.stay,
        hotel: data.hotel,
        flags: data.flags,
        orders: data.orders ?? [],
        housekeepingRequests: data.housekeepingRequests ?? [],
      });
    }
  }, [state.stay.roomNumber, handleSessionRevoked]);

  useEffect(() => {
    const es = new EventSource(
      `/api/room/${encodeURIComponent(state.stay.roomNumber)}/stream`
    );
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as { type?: string };
        if (parsed.type === "SESSION_REVOKED") {
          handleSessionRevoked();
          return;
        }
      } catch {
        // Ignore malformed SSE frame
      }
      void refreshState();
    };

    const poll = setInterval(() => void refreshState(), 6000);
    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [state.stay.roomNumber, refreshState, handleSessionRevoked]);

  if (revoked) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
        <div className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#FFFFFF] p-7 text-center shadow-sm">
          <Lock className="mx-auto h-8 w-8 text-[#C5A059]" />
          <p className="text-sm font-medium text-[#121212]">
            {t.roomSessionRevokedNotice}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-4 bg-[#FAF8F5] px-4 pb-24 pt-5 text-[#121212]">
      {/* Personalized Welcome Header */}
      <header className="space-y-4 rounded-2xl border border-[#E8E3DC] bg-[#121212] p-5 text-[#FAF8F5] shadow-md">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/50 bg-[#FFFFFF]/10 px-3 py-1 text-xs font-semibold text-[#C5A059]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>
              {t.recRoomBadge} #{state.stay.roomNumber}
            </span>
          </span>
          <LocaleSwitcher currentLocale={locale} />
        </div>

        <div className="space-y-1">
          <p className="text-xs text-[#C5A059]">
            {locale === "ar" ? state.hotel.nameAr : state.hotel.nameEn}
          </p>
          <h1 className="font-editorial text-2xl font-semibold">
            {t.roomWelcomePrefix}، {state.stay.guestFullName}
          </h1>
          <p className="text-xs text-[#FAF8F5]/75 tabular-nums">
            {locale === "ar"
              ? state.stay.roomTypeNameAr
              : state.stay.roomTypeNameEn}{" "}
            · {t.searchCheckOut}:{" "}
            {formatDateLocalized(state.stay.checkOutDate, locale)} (
            {state.hotel.checkOutTime})
          </p>
        </div>

        <a
          href={`tel:${state.hotel.contactPhone}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#C5A059] px-4 py-2.5 text-xs font-semibold text-[#121212] transition-opacity hover:opacity-90"
        >
          <Phone className="h-3.5 w-3.5" />
          <span>{t.roomCallReception}</span>
        </a>
      </header>

      {state.flags.enable_in_room_wifi_portal ? (
        <WifiAccessCard
          roomNumber={state.stay.roomNumber}
          locale={locale}
          onSessionRevoked={handleSessionRevoked}
        />
      ) : null}

      <HotelDirectoryCard
        locale={locale}
        checkInTime={state.hotel.checkInTime}
        checkOutTime={state.hotel.checkOutTime}
        directoryInfo={state.hotel.directoryInfo}
      />

      {state.flags.enable_room_service ? (
        <RoomServiceSection
          roomNumber={state.stay.roomNumber}
          currency={state.hotel.currency}
          locale={locale}
          orders={state.orders}
          onOrderPlaced={refreshState}
          onSessionRevoked={handleSessionRevoked}
        />
      ) : null}

      {state.flags.enable_housekeeping_requests ? (
        <HousekeepingSection
          roomNumber={state.stay.roomNumber}
          locale={locale}
          requests={state.housekeepingRequests}
          onRequestCreated={refreshState}
          onSessionRevoked={handleSessionRevoked}
        />
      ) : null}
    </main>
  );
}
