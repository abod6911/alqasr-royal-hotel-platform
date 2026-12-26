/**
 * Hotel-Scoped Supabase Realtime Channel Manager (Phase 2B)
 *
 * Opens a single authenticated channel per staff view filtered by `hotel_id`,
 * automatically triggering a clean background resync after reconnects or when
 * the tab regains visibility so no guest orders are missed during Wi-Fi drops.
 */

import type {
  ActiveStaySessionSummary,
  GuestRequest,
  Room,
} from "../types/hotel";
import type { Database } from "../types/supabase";
import { getSupabaseClient } from "./supabaseClient.ts";
import { mapGuestRequestRow } from "./supabaseGuestMappers.ts";
import {
  getAllowedStaffFetchTables,
  mapRoomRow,
  mapStaySessionRow,
  type StaffAuthRole,
} from "./supabaseStaffHelpers.ts";

export type RealtimeConnectionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "reconnecting";

export interface SubscribeToHotelRealtimeOptions {
  hotelId: string;
  role: StaffAuthRole;
  onRequestChange: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: GuestRequest | null,
    deletedId?: string
  ) => void;
  onRoomChange: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: Room | null,
    deletedId?: string
  ) => void;
  onStaySessionChange?: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: ActiveStaySessionSummary | null,
    isActive: boolean,
    deletedId?: string
  ) => void;
  onStatusChange: (status: RealtimeConnectionStatus) => void;
  onResyncNeeded: () => void;
}

export function subscribeToHotelRealtime(
  options: SubscribeToHotelRealtimeOptions
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    options.onStatusChange("idle");
    return () => undefined;
  }

  const plan = getAllowedStaffFetchTables(options.role);
  const channelName = `hotel-ops:${options.hotelId}:${options.role}`;
  let hasSubscribedOnce = false;
  let disposed = false;

  options.onStatusChange("connecting");

  const channel = client
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "guest_requests",
        filter: `hotel_id=eq.${options.hotelId}`,
      },
      (payload) => {
        if (disposed) return;
        if (payload.eventType === "DELETE") {
          const oldRec = payload.old as Partial<{ id: string }>;
          options.onRequestChange("DELETE", null, oldRec?.id);
          return;
        }
        const row =
          payload.new as Database["public"]["Tables"]["guest_requests"]["Row"];
        if (row?.id) {
          options.onRequestChange(
            payload.eventType,
            mapGuestRequestRow(row)
          );
        }
      }
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "rooms",
        filter: `hotel_id=eq.${options.hotelId}`,
      },
      (payload) => {
        if (disposed) return;
        if (payload.eventType === "DELETE") {
          const oldRec = payload.old as Partial<{ id: string }>;
          options.onRoomChange("DELETE", null, oldRec?.id);
          return;
        }
        const row = payload.new as Database["public"]["Tables"]["rooms"]["Row"];
        if (row?.id) {
          options.onRoomChange(payload.eventType, mapRoomRow(row));
        }
      }
    );

  if (plan.staySessions && options.onStaySessionChange) {
    const stayHandler = options.onStaySessionChange;
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "stay_sessions",
        filter: `hotel_id=eq.${options.hotelId}`,
      },
      (payload) => {
        if (disposed) return;
        if (payload.eventType === "DELETE") {
          const oldRec = payload.old as Partial<{ id: string }>;
          stayHandler("DELETE", null, false, oldRec?.id);
          return;
        }
        const row =
          payload.new as Database["public"]["Tables"]["stay_sessions"]["Row"];
        if (row?.id) {
          stayHandler(
            payload.eventType,
            mapStaySessionRow(row),
            Boolean(row.is_active && !row.revoked_at)
          );
        }
      }
    );
  }

  channel.subscribe((status) => {
    if (disposed) return;
    if (status === "SUBSCRIBED") {
      options.onStatusChange("live");
      if (hasSubscribedOnce) {
        options.onResyncNeeded();
      }
      hasSubscribedOnce = true;
    } else if (
      status === "CHANNEL_ERROR" ||
      status === "TIMED_OUT" ||
      status === "CLOSED"
    ) {
      options.onStatusChange("reconnecting");
    }
  });

  const handleVisibilityChange = () => {
    if (
      !disposed &&
      typeof document !== "undefined" &&
      document.visibilityState === "visible"
    ) {
      options.onResyncNeeded();
    }
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  return () => {
    disposed = true;
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    }
    void client.removeChannel(channel);
    options.onStatusChange("idle");
  };
}
