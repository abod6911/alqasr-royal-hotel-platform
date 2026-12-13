import { EventEmitter } from "node:events";

export type RealtimeChannel =
  | "reception:bookings"
  | "reception:requests"
  | `room:${string}`;

export interface RealtimeEventPayload {
  type:
    | "BOOKINGS_CHANGED"
    | "NEW_ORDER"
    | "ORDER_UPDATED"
    | "NEW_HOUSEKEEPING"
    | "HOUSEKEEPING_UPDATED"
    | "SESSION_REVOKED";
  roomNumber?: string;
  targetId?: string;
  status?: string;
  at: string;
}

const globalForRealtime = globalThis as unknown as {
  hotelRealtimeBus?: EventEmitter;
};

function getRealtimeBus(): EventEmitter {
  if (!globalForRealtime.hotelRealtimeBus) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalForRealtime.hotelRealtimeBus = emitter;
  }
  return globalForRealtime.hotelRealtimeBus;
}

export function emitRealtimeEvent(
  channel: RealtimeChannel,
  payload: Omit<RealtimeEventPayload, "at">
): void {
  const fullPayload: RealtimeEventPayload = {
    ...payload,
    at: new Date().toISOString(),
  };
  getRealtimeBus().emit(channel, fullPayload);
}

export function subscribeRealtimeChannel(
  channel: RealtimeChannel,
  listener: (payload: RealtimeEventPayload) => void
): () => void {
  const bus = getRealtimeBus();
  bus.on(channel, listener);
  return () => {
    bus.off(channel, listener);
  };
}
