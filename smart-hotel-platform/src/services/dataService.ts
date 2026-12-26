import { createInitialSeedState } from "../data/seedData";
import type { HotelPlatformState } from "../types/hotel";

const STORAGE_KEY = "smart_hotel_platform_state_v1";
const SYNC_CHANNEL = "smart_hotel_platform_sync_v1";

/**
 * HotelDataService
 * Clean abstraction layer backed by localStorage + BroadcastChannel for instant
 * real-time multi-tab sync. Designed so every method maps 1:1 to Supabase
 * PostgreSQL queries + Realtime subscriptions.
 */
class HotelDataService {
  private channel: BroadcastChannel | null = null;

  constructor() {
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      this.channel = new BroadcastChannel(SYNC_CHANNEL);
    }
  }

  loadState(): HotelPlatformState {
    if (typeof window === "undefined") {
      return createInitialSeedState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createInitialSeedState();
        this.saveState(seed, false);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<HotelPlatformState>;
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
    } catch {
      const seed = createInitialSeedState();
      this.saveState(seed, false);
      return seed;
    }
  }

  saveState(state: HotelPlatformState, broadcast = true): HotelPlatformState {
    let next: HotelPlatformState = {
      ...state,
      lastUpdatedAt: new Date().toISOString(),
    };
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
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
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(compacted));
          next = compacted;
        } catch {
          const trimmed: HotelPlatformState = {
            ...compacted,
            requests: compacted.requests.slice(0, 50),
          };
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
            next = trimmed;
          } catch {
            // Storage completely unavailable (e.g., private browsing quota=0)
          }
        }
      }
      if (broadcast && this.channel) {
        this.channel.postMessage({ type: "STATE_UPDATED", payload: next });
      }
    }
    return next;
  }

  resetDemoState(): HotelPlatformState {
    const fresh = createInitialSeedState();
    return this.saveState(fresh, true);
  }

  subscribe(onUpdate: (state: HotelPlatformState) => void): () => void {
    if (typeof window === "undefined") {
      return () => undefined;
    }

    const handleChannel = (event: MessageEvent) => {
      if (event.data?.type === "STATE_UPDATED" && event.data?.payload) {
        onUpdate(event.data.payload as HotelPlatformState);
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          onUpdate(JSON.parse(event.newValue) as HotelPlatformState);
        } catch {
          // Ignore malformed external writes
        }
      }
    };

    this.channel?.addEventListener("message", handleChannel);
    window.addEventListener("storage", handleStorage);

    return () => {
      this.channel?.removeEventListener("message", handleChannel);
      window.removeEventListener("storage", handleStorage);
    };
  }
}

export const dataService = new HotelDataService();
