import { createInitialSeedState } from "../data/seedData.ts";
import type { HotelPlatformState } from "../types/hotel";

export const STORAGE_KEY = "smart_hotel_platform_state_v1";
export const SYNC_CHANNEL = "smart_hotel_platform_sync_v1";
export const DEMO_STORAGE_KEY = "smart_hotel_demo_sandbox_v1";
export const DEMO_SYNC_CHANNEL = "smart_hotel_demo_sandbox_sync_v1";

interface SyncEnvelope {
  type: "STATE_UPDATED";
  senderId?: string;
  payload: HotelPlatformState;
}

function createTabSenderId(): string {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return globalThis.crypto.randomUUID();
  }
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Pure validator for incoming cross-tab BroadcastChannel / storage payloads.
 * - Prevents echo loops by rejecting messages originated from the current tab.
 * - Prevents stale state overwrites by comparing `lastUpdatedAt` timestamps.
 */
export function parseCrossTabSyncPayload(
  raw: unknown,
  currentSenderId: string,
  lastSeenUpdatedAt?: string
): HotelPlatformState | null {
  let candidate: unknown = raw;

  if (typeof raw === "string") {
    try {
      candidate = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!candidate || typeof candidate !== "object") {
    return null;
  }

  let stateCandidate: unknown = candidate;
  const envelope = candidate as Partial<SyncEnvelope>;
  if (envelope.type === "STATE_UPDATED" && envelope.payload) {
    if (envelope.senderId && envelope.senderId === currentSenderId) {
      return null;
    }
    stateCandidate = envelope.payload;
  }

  if (
    !stateCandidate ||
    typeof stateCandidate !== "object" ||
    !Array.isArray((stateCandidate as Partial<HotelPlatformState>).requests) ||
    !Array.isArray((stateCandidate as Partial<HotelPlatformState>).rooms)
  ) {
    return null;
  }

  const parsed = stateCandidate as HotelPlatformState;

  if (lastSeenUpdatedAt && parsed.lastUpdatedAt) {
    const seenMs = Date.parse(lastSeenUpdatedAt);
    const incomingMs = Date.parse(parsed.lastUpdatedAt);
    if (Number.isFinite(seenMs) && Number.isFinite(incomingMs) && incomingMs < seenMs) {
      return null;
    }
  }

  return parsed;
}

/**
 * HotelDataService
 * Backed by localStorage + BroadcastChannel + storage/focus/visibility listeners
 * for reliable instant cross-tab sync within the same browser origin.
 */
class HotelDataService {
  private channel: BroadcastChannel | null = null;
  private senderId: string = createTabSenderId();
  private lastKnownUpdatedAt: string | undefined = undefined;
  private storageKey: string;
  private syncChannel: string;
  private seedOverride?: (seed: HotelPlatformState) => HotelPlatformState;

  constructor(
    storageKey = STORAGE_KEY,
    syncChannel = SYNC_CHANNEL,
    seedOverride?: (seed: HotelPlatformState) => HotelPlatformState
  ) {
    this.storageKey = storageKey;
    this.syncChannel = syncChannel;
    this.seedOverride = seedOverride;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        this.channel = new BroadcastChannel(this.syncChannel);
      } catch {
        this.channel = null;
      }
    }
  }

  private buildSeedState(): HotelPlatformState {
    const seed = createInitialSeedState();
    return this.seedOverride ? this.seedOverride(seed) : seed;
  }

  getSenderId(): string {
    return this.senderId;
  }

  private normalizeLoaded(parsed: Partial<HotelPlatformState>): HotelPlatformState {
    const fallback = createInitialSeedState();
    return {
      ...fallback,
      ...parsed,
      categories: Array.isArray(parsed.categories)
        ? parsed.categories
        : fallback.categories,
      rooms: Array.isArray(parsed.rooms) ? parsed.rooms : fallback.rooms,
      menu: Array.isArray(parsed.menu) ? parsed.menu : fallback.menu,
      upsells: Array.isArray(parsed.upsells) ? parsed.upsells : fallback.upsells,
      requests: Array.isArray(parsed.requests) ? parsed.requests : fallback.requests,
      events: Array.isArray(parsed.events) ? parsed.events : fallback.events,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : fallback.faqs,
      cityGuide: Array.isArray(parsed.cityGuide)
        ? parsed.cityGuide
        : fallback.cityGuide,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : fallback.bookings,
      featureFlags: {
        ...fallback.featureFlags,
        ...(parsed.featureFlags ?? {}),
      },
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        rolePasscodeHashes: {
          ...fallback.settings.rolePasscodeHashes,
          ...(parsed.settings?.rolePasscodeHashes ?? {}),
        },
      },
    };
  }

  loadState(): HotelPlatformState {
    if (typeof window === "undefined") {
      return this.buildSeedState();
    }
    try {
      const raw = window.localStorage.getItem(this.storageKey);
      if (!raw) {
        const seed = this.buildSeedState();
        this.saveState(seed, false);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<HotelPlatformState>;
      const normalized = this.normalizeLoaded(parsed);
      this.lastKnownUpdatedAt = normalized.lastUpdatedAt;
      return normalized;
    } catch {
      const seed = this.buildSeedState();
      this.saveState(seed, false);
      return seed;
    }
  }

  saveState(state: HotelPlatformState, broadcast = true): HotelPlatformState {
    const prevMs = this.lastKnownUpdatedAt ? Date.parse(this.lastKnownUpdatedAt) : 0;
    const nowMs = Math.max(Date.now(), Number.isFinite(prevMs) ? prevMs + 1 : 0);
    let next: HotelPlatformState = {
      ...state,
      lastUpdatedAt: new Date(nowMs).toISOString(),
    };

    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(this.storageKey, JSON.stringify(next));
      } catch {
        // QuotaExceededError recovery: strip photos from finished requests first,
        // then trim oldest requests if still overflowing so active orders stay saved.
        const prunedRequests = next.requests.map((req) =>
          req.photoDataUrl &&
          (req.status === "completed" ||
            req.status === "approved" ||
            req.status === "declined")
            ? { ...req, photoDataUrl: undefined }
            : req
        );
        const compacted: HotelPlatformState = {
          ...next,
          requests: prunedRequests,
        };
        try {
          window.localStorage.setItem(this.storageKey, JSON.stringify(compacted));
          next = compacted;
        } catch {
          const trimmed: HotelPlatformState = {
            ...compacted,
            requests: compacted.requests.slice(0, 50),
          };
          try {
            window.localStorage.setItem(this.storageKey, JSON.stringify(trimmed));
            next = trimmed;
          } catch {
            // Storage completely unavailable
          }
        }
      }

      this.lastKnownUpdatedAt = next.lastUpdatedAt;

      if (broadcast && this.channel) {
        try {
          const envelope: SyncEnvelope = {
            type: "STATE_UPDATED",
            senderId: this.senderId,
            payload: next,
          };
          this.channel.postMessage(envelope);
        } catch {
          // Ignore BroadcastChannel errors; localStorage 'storage' event still fires
        }
      }
    }
    return next;
  }

  resetDemoState(): HotelPlatformState {
    const fresh = this.buildSeedState();
    return this.saveState(fresh, true);
  }

  subscribe(onUpdate: (state: HotelPlatformState) => void): () => void {
    if (typeof window === "undefined") {
      return () => undefined;
    }

    const emitIfNewer = (incoming: HotelPlatformState | null) => {
      if (!incoming) return;
      if (
        this.lastKnownUpdatedAt &&
        incoming.lastUpdatedAt === this.lastKnownUpdatedAt
      ) {
        return;
      }
      this.lastKnownUpdatedAt = incoming.lastUpdatedAt;
      onUpdate(this.normalizeLoaded(incoming));
    };

    const handleChannel = (event: MessageEvent) => {
      const parsed = parseCrossTabSyncPayload(
        event.data,
        this.senderId,
        this.lastKnownUpdatedAt
      );
      emitIfNewer(parsed);
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== this.storageKey || !event.newValue) return;
      const parsed = parseCrossTabSyncPayload(
        event.newValue,
        this.senderId,
        this.lastKnownUpdatedAt
      );
      emitIfNewer(parsed);
    };

    const reloadFromStorage = () => {
      try {
        const raw = window.localStorage.getItem(this.storageKey);
        if (!raw) return;
        const parsed = parseCrossTabSyncPayload(
          raw,
          this.senderId,
          this.lastKnownUpdatedAt
        );
        emitIfNewer(parsed);
      } catch {
        // Ignore storage read failures
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        reloadFromStorage();
      }
    };

    const handleFocus = () => {
      reloadFromStorage();
    };

    this.channel?.addEventListener("message", handleChannel);
    window.addEventListener("storage", handleStorage);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      this.channel?.removeEventListener("message", handleChannel);
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }
}

export const dataService = new HotelDataService();
export const demoDataService = new HotelDataService(
  DEMO_STORAGE_KEY,
  DEMO_SYNC_CHANNEL,
  (seed) => ({
    ...seed,
    featureFlags: {
      ...seed.featureFlags,
      enablePublicBookingWebsite: true,
      enableUpsellsModule: true,
      enableAutoTranslation: true,
      enableRoomPinSecurity: false,
      enableDemoBar: false,
    },
  })
);
