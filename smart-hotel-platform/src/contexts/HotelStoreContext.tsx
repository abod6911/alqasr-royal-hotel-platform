import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dataService } from "../services/dataService";
import {
  getActiveHotelSlug,
  isSupabaseConfigured,
} from "../services/supabaseClient";
import { createEmptySupabaseShellState } from "../services/supabaseGuestMappers";
import { fetchPublicHotelCatalog } from "../services/supabaseGuestService";
import {
  checkRequestRateLimit,
  clearRateLimitsForDemo,
  isValidHexColor,
  sanitizePlainText,
  sanitizeSafeUrl,
} from "../services/securityService";
import { translateSynchronously } from "../services/translationService";
import type {
  CityGuidePlace,
  DirectBooking,
  FaqItem,
  FeatureFlagKey,
  GuestRequest,
  HotelEvent,
  HotelPlatformState,
  HotelSettings,
  LanguageCode,
  LocalizedText,
  MenuItem,
  OrderCartLine,
  RequestDepartment,
  RequestKind,
  RequestStatus,
  Room,
  RoomCategory,
  RoomStatus,
  UpsellCategory,
  UpsellOffer,
} from "../types/hotel";

interface SubmitRequestInput {
  roomNumber: string;
  kind: RequestKind;
  department: RequestDepartment;
  title: LocalizedText;
  originalLang: LanguageCode;
  originalText: string;
  targetStaffLang?: "ar" | "en";
  items?: OrderCartLine[];
  maintenanceCategory?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other";
  photoDataUrl?: string;
  upsellOfferId?: string;
  upsellCategory?: UpsellCategory;
  amount?: number;
}

export type SubmitRequestOutcome =
  | { ok: true; request: GuestRequest }
  | {
      ok: false;
      errorCode: "rate_limit_burst" | "rate_limit_duplicate" | "out_of_stock" | "empty_input";
      retryAfterSeconds?: number;
    };

export type DataMode = "local" | "supabase";

interface HotelStoreContextValue {
  state: HotelPlatformState;
  dataMode: DataMode;
  hotelSlug: string;
  hotelId: string | null;
  catalogLoading: boolean;
  catalogError: string | null;
  retryCatalogLoad: () => void;
  submitRequest: (input: SubmitRequestInput) => SubmitRequestOutcome;
  updateRequestStatus: (requestId: string, status: RequestStatus) => void;
  setRoomStatus: (roomNumber: string, status: RoomStatus, notes?: string) => void;
  toggleRoomDnd: (roomNumber: string) => void;
  updateRoomPin: (roomNumber: string, pinCode: string) => void;
  updateSettings: (partial: Partial<HotelSettings>) => void;
  setFeatureFlag: (key: FeatureFlagKey, value: boolean) => void;
  upsertMenuItem: (item: MenuItem) => void;
  deleteMenuItem: (id: string) => void;
  upsertUpsell: (offer: UpsellOffer) => void;
  upsertCityPlace: (place: CityGuidePlace) => void;
  deleteCityPlace: (id: string) => void;
  upsertFaq: (faq: FaqItem) => void;
  deleteFaq: (id: string) => void;
  upsertEvent: (ev: HotelEvent) => void;
  deleteEvent: (id: string) => void;
  upsertRoomCategory: (category: RoomCategory) => void;
  createDirectBooking: (
    booking: Omit<DirectBooking, "id" | "bookingRef" | "createdAt">
  ) => DirectBooking;
  resetDemoData: () => void;
}

const HotelStoreContext = createContext<HotelStoreContextValue | null>(null);

function applyDynamicDesignTokens(settings: HotelSettings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.fontStyle = settings.fontStyle || "editorial";

  if (settings.highlightColor && isValidHexColor(settings.highlightColor)) {
    root.style.setProperty("--accent-gold", settings.highlightColor);
  } else {
    root.style.removeProperty("--accent-gold");
  }

  const radiusMap = {
    sharp: { card: "12px", lg: "16px" },
    squircle: { card: "22px", lg: "26px" },
    pill: { card: "28px", lg: "34px" },
  };
  const r = radiusMap[settings.cardRadiusStyle] ?? radiusMap.squircle;
  root.style.setProperty("--radius-card", r.card);
  root.style.setProperty("--radius-lg", r.lg);
}

export function HotelStoreProvider({ children }: { children: React.ReactNode }) {
  const dataMode: DataMode = isSupabaseConfigured() ? "supabase" : "local";
  const hotelSlug = getActiveHotelSlug();

  const [state, setState] = useState<HotelPlatformState>(() =>
    dataMode === "supabase"
      ? createEmptySupabaseShellState()
      : dataService.loadState()
  );
  const [hotelId, setHotelId] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    dataMode === "supabase"
  );
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);

  const retryCatalogLoad = useCallback(() => {
    setCatalogAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    applyDynamicDesignTokens(state.settings);
  }, [state.settings]);

  useEffect(() => {
    if (dataMode === "supabase") {
      let cancelled = false;
      setCatalogLoading(true);
      setCatalogError(null);

      fetchPublicHotelCatalog(hotelSlug)
        .then((catalog) => {
          if (cancelled) return;
          setHotelId(catalog.hotelId);
          setState((prev) => ({
            ...prev,
            featureFlags: catalog.featureFlags,
            settings: catalog.settings,
            categories: catalog.categories,
            menu: catalog.menu,
            upsells: catalog.upsells,
            events: catalog.events,
            cityGuide: catalog.cityGuide,
            faqs: catalog.faqs,
            lastUpdatedAt: new Date().toISOString(),
          }));
          setCatalogLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          const message =
            err instanceof Error ? err.message : "CATALOG_LOAD_FAILED";
          // Never silently fall back to fake seedData when Supabase is configured
          setHotelId(null);
          setCatalogError(message);
          setCatalogLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }

    const unsubscribe = dataService.subscribe((incoming) => {
      setState(incoming);
    });
    return unsubscribe;
  }, [dataMode, hotelSlug, catalogAttempt]);

  const commit = useCallback(
    (updater: (prev: HotelPlatformState) => HotelPlatformState) => {
      setState((prev) => {
        const next = updater(prev);
        if (dataMode === "supabase") {
          return next;
        }
        return dataService.saveState(next, true);
      });
    },
    [dataMode]
  );

  const submitRequest = useCallback(
    (input: SubmitRequestInput): SubmitRequestOutcome => {
      const cleanedText = sanitizePlainText(input.originalText, 450);
      if (!cleanedText) {
        return { ok: false, errorCode: "empty_input" };
      }

      // Stock validation + authoritative price recomputation for menu orders
      let computedAmount = input.amount;
      let sanitizedItems = input.items;
      if (input.items && input.items.length > 0) {
        const verifiedLines: OrderCartLine[] = [];
        let authoritativeTotal = 0;

        for (const line of input.items) {
          const menuItem = state.menu.find((m) => m.id === line.itemId);
          if (!menuItem || !menuItem.available) {
            return { ok: false, errorCode: "out_of_stock" };
          }
          const safeQty = Math.max(1, Math.min(20, Math.floor(line.quantity)));
          verifiedLines.push({
            itemId: menuItem.id,
            name: menuItem.name,
            quantity: safeQty,
            unitPrice: menuItem.price,
            notes: line.notes ? sanitizePlainText(line.notes, 120) : undefined,
          });
          authoritativeTotal += menuItem.price * safeQty;
        }
        sanitizedItems = verifiedLines;
        computedAmount = authoritativeTotal;
      }

      // Authoritative price check for upsells
      if (input.upsellOfferId) {
        const offer = state.upsells.find((u) => u.id === input.upsellOfferId);
        if (!offer || !offer.available) {
          return { ok: false, errorCode: "out_of_stock" };
        }
        computedAmount = offer.price;
      }

      // Anti-spam / flood sliding-window rate limiter
      const actionSig = `${input.kind}:${input.department}:${cleanedText.toLowerCase()}`;
      const limit = checkRequestRateLimit(input.roomNumber, actionSig, true);
      if (!limit.allowed) {
        return {
          ok: false,
          errorCode:
            limit.reason === "duplicate"
              ? "rate_limit_duplicate"
              : "rate_limit_burst",
          retryAfterSeconds: limit.retryAfterSeconds,
        };
      }

      const targetLang =
        input.targetStaffLang ?? (input.originalLang === "ar" ? "en" : "ar");
      const autoTranslate = state.featureFlags.enableAutoTranslation;
      const translation = autoTranslate
        ? translateSynchronously(cleanedText, input.originalLang, targetLang)
        : {
            translatedText: cleanedText,
            targetLang,
            provider: "passthrough" as const,
          };

      const created: GuestRequest = {
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomNumber: sanitizePlainText(input.roomNumber, 12),
        kind: input.kind,
        department: input.department,
        status: "received",
        title: {
          ar: sanitizePlainText(input.title.ar, 120),
          en: sanitizePlainText(input.title.en, 120),
          fr: input.title.fr ? sanitizePlainText(input.title.fr, 120) : undefined,
          tr: input.title.tr ? sanitizePlainText(input.title.tr, 120) : undefined,
        },
        originalLang: input.originalLang,
        originalText: cleanedText,
        translatedLang: translation.targetLang,
        translatedText: translation.translatedText,
        items: sanitizedItems,
        maintenanceCategory: input.maintenanceCategory,
        photoDataUrl:
          input.photoDataUrl && input.photoDataUrl.startsWith("data:image/")
            ? input.photoDataUrl
            : undefined,
        upsellOfferId: input.upsellOfferId,
        upsellCategory: input.upsellCategory,
        amount: computedAmount,
        createdAt: new Date().toISOString(),
      };

      commit((prev) => ({
        ...prev,
        requests: [created, ...prev.requests],
      }));

      return { ok: true, request: created };
    },
    [commit, state.featureFlags.enableAutoTranslation, state.menu, state.upsells]
  );

  const updateRequestStatus = useCallback(
    (requestId: string, status: RequestStatus) => {
      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        requests: prev.requests.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            status,
            acceptedAt: req.acceptedAt ?? (status !== "received" ? now : undefined),
            completedAt:
              status === "completed" || status === "approved" || status === "declined"
                ? now
                : req.completedAt,
          };
        }),
      }));
    },
    [commit]
  );

  const setRoomStatus = useCallback(
    (roomNumber: string, status: RoomStatus, notes?: string) => {
      commit((prev) => ({
        ...prev,
        rooms: prev.rooms.map((room: Room) =>
          room.roomNumber === roomNumber
            ? {
                ...room,
                status,
                notes:
                  notes !== undefined ? sanitizePlainText(notes, 200) : room.notes,
              }
            : room
        ),
      }));
    },
    [commit]
  );

  const toggleRoomDnd = useCallback(
    (roomNumber: string) => {
      commit((prev) => ({
        ...prev,
        rooms: prev.rooms.map((room) => {
          if (room.roomNumber !== roomNumber) return room;
          const isDnd = room.status === "do_not_disturb";
          return {
            ...room,
            status: isDnd ? "occupied" : "do_not_disturb",
          };
        }),
      }));
    },
    [commit]
  );

  const updateRoomPin = useCallback(
    (roomNumber: string, pinCode: string) => {
      const cleanPin = pinCode.replace(/\D/g, "").slice(0, 4);
      commit((prev) => ({
        ...prev,
        rooms: prev.rooms.map((room) =>
          room.roomNumber === roomNumber ? { ...room, pinCode: cleanPin } : room
        ),
      }));
    },
    [commit]
  );

  const updateSettings = useCallback(
    (partial: Partial<HotelSettings>) => {
      const safePartial: Partial<HotelSettings> = { ...partial };
      if (typeof safePartial.externalReviewLink === "string") {
        safePartial.externalReviewLink = sanitizeSafeUrl(
          safePartial.externalReviewLink
        );
      }
      if (typeof safePartial.heroImageUrl === "string") {
        safePartial.heroImageUrl = sanitizeSafeUrl(safePartial.heroImageUrl);
      }
      if (typeof safePartial.logoImageUrl === "string") {
        safePartial.logoImageUrl = sanitizeSafeUrl(safePartial.logoImageUrl);
      }
      if (typeof safePartial.accentColor === "string" && safePartial.accentColor !== "") {
        if (!isValidHexColor(safePartial.accentColor)) delete safePartial.accentColor;
      }
      if (typeof safePartial.highlightColor === "string" && safePartial.highlightColor !== "") {
        if (!isValidHexColor(safePartial.highlightColor)) delete safePartial.highlightColor;
      }
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...safePartial },
      }));
    },
    [commit]
  );

  const setFeatureFlag = useCallback(
    (key: FeatureFlagKey, value: boolean) => {
      commit((prev) => ({
        ...prev,
        featureFlags: {
          ...prev.featureFlags,
          [key]: value,
        },
      }));
    },
    [commit]
  );

  const upsertMenuItem = useCallback(
    (item: MenuItem) => {
      const safeItem: MenuItem = {
        ...item,
        price: Math.max(0, Number(item.price) || 0),
        imageUrl: sanitizeSafeUrl(item.imageUrl) || item.imageUrl,
      };
      commit((prev) => {
        const exists = prev.menu.some((m) => m.id === safeItem.id);
        return {
          ...prev,
          menu: exists
            ? prev.menu.map((m) => (m.id === safeItem.id ? safeItem : m))
            : [safeItem, ...prev.menu],
        };
      });
    },
    [commit]
  );

  const deleteMenuItem = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        menu: prev.menu.filter((m) => m.id !== id),
      }));
    },
    [commit]
  );

  const upsertUpsell = useCallback(
    (offer: UpsellOffer) => {
      commit((prev) => {
        const exists = prev.upsells.some((u) => u.id === offer.id);
        return {
          ...prev,
          upsells: exists
            ? prev.upsells.map((u) => (u.id === offer.id ? offer : u))
            : [offer, ...prev.upsells],
        };
      });
    },
    [commit]
  );

  const upsertCityPlace = useCallback(
    (place: CityGuidePlace) => {
      commit((prev) => {
        const exists = prev.cityGuide.some((c) => c.id === place.id);
        return {
          ...prev,
          cityGuide: exists
            ? prev.cityGuide.map((c) => (c.id === place.id ? place : c))
            : [place, ...prev.cityGuide],
        };
      });
    },
    [commit]
  );

  const deleteCityPlace = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        cityGuide: prev.cityGuide.filter((c) => c.id !== id),
      }));
    },
    [commit]
  );

  const upsertFaq = useCallback(
    (faq: FaqItem) => {
      commit((prev) => {
        const exists = prev.faqs.some((f) => f.id === faq.id);
        return {
          ...prev,
          faqs: exists
            ? prev.faqs.map((f) => (f.id === faq.id ? faq : f))
            : [faq, ...prev.faqs],
        };
      });
    },
    [commit]
  );

  const deleteFaq = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        faqs: prev.faqs.filter((f) => f.id !== id),
      }));
    },
    [commit]
  );

  const upsertEvent = useCallback(
    (ev: HotelEvent) => {
      commit((prev) => {
        const exists = prev.events.some((e) => e.id === ev.id);
        return {
          ...prev,
          events: exists
            ? prev.events.map((e) => (e.id === ev.id ? ev : e))
            : [ev, ...prev.events],
        };
      });
    },
    [commit]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));
    },
    [commit]
  );

  const upsertRoomCategory = useCallback(
    (category: RoomCategory) => {
      const safeCat: RoomCategory = {
        ...category,
        nightlyRate: Math.max(0, Number(category.nightlyRate) || 0),
        imageUrl: sanitizeSafeUrl(category.imageUrl) || category.imageUrl,
      };
      commit((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === safeCat.id ? safeCat : c)),
      }));
    },
    [commit]
  );

  const createDirectBooking = useCallback(
    (
      bookingInput: Omit<DirectBooking, "id" | "bookingRef" | "createdAt">
    ): DirectBooking => {
      const booking: DirectBooking = {
        ...bookingInput,
        id: `bk-${Date.now()}`,
        bookingRef: `VELA-${Math.floor(1000 + Math.random() * 9000)}`,
        guestName: sanitizePlainText(bookingInput.guestName, 80),
        guestEmail: sanitizePlainText(bookingInput.guestEmail, 100),
        guestPhone: sanitizePlainText(bookingInput.guestPhone, 30),
        createdAt: new Date().toISOString(),
      };

      const nextRoomStatus: RoomStatus =
        booking.paymentStatus === "paid" ? "occupied" : "pending_payment";

      commit((prev) => ({
        ...prev,
        bookings: [booking, ...prev.bookings],
        rooms: prev.rooms.map((rm) =>
          rm.roomNumber === booking.assignedRoomNumber
            ? {
                ...rm,
                status: nextRoomStatus,
                guestName: booking.guestName,
                guestPhoneLast4: booking.guestPhone.slice(-4),
                checkInDate: booking.checkIn,
                checkOutDate: booking.checkOut,
              }
            : rm
        ),
      }));

      return booking;
    },
    [commit]
  );

  const resetDemoData = useCallback(() => {
    if (dataMode === "supabase") {
      retryCatalogLoad();
      return;
    }
    clearRateLimitsForDemo();
    const fresh = dataService.resetDemoState();
    setState(fresh);
  }, [dataMode, retryCatalogLoad]);

  return (
    <HotelStoreContext.Provider
      value={{
        state,
        dataMode,
        hotelSlug,
        hotelId,
        catalogLoading,
        catalogError,
        retryCatalogLoad,
        submitRequest,
        updateRequestStatus,
        setRoomStatus,
        toggleRoomDnd,
        updateRoomPin,
        updateSettings,
        setFeatureFlag,
        upsertMenuItem,
        deleteMenuItem,
        upsertUpsell,
        upsertCityPlace,
        deleteCityPlace,
        upsertFaq,
        deleteFaq,
        upsertEvent,
        deleteEvent,
        upsertRoomCategory,
        createDirectBooking,
        resetDemoData,
      }}
    >
      {children}
    </HotelStoreContext.Provider>
  );
}

export function useHotelStore(): HotelStoreContextValue {
  const ctx = useContext(HotelStoreContext);
  if (!ctx) {
    throw new Error("useHotelStore must be used inside HotelStoreProvider");
  }
  return ctx;
}
