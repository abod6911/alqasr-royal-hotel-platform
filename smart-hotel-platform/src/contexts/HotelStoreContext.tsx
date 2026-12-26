import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { dataService, demoDataService } from "../services/dataService";
import {
  getActiveHotelSlug,
  isSupabaseConfigured,
} from "../services/supabaseClient";
import { createEmptySupabaseShellState } from "../services/supabaseGuestMappers";
import { fetchPublicHotelCatalog } from "../services/supabaseGuestService";
import type { RealtimeConnectionStatus } from "../services/supabaseRealtime";
import type { StaffAuthRole } from "../services/supabaseStaffHelpers";
import {
  checkinRoomSessionRemote,
  checkoutRoomSessionRemote,
  deleteCityPlaceRemote,
  deleteFaqRemote,
  deleteHotelEventRemote,
  deleteMenuItemRemote,
  updateDirectBookingRemote,
  updateGuestRequestRemote,
  updateHotelFeatureFlagsRemote,
  updateHotelPrivateWifiRemote,
  updateHotelPublicSettingsRemote,
  updateRoomStatusRemote,
  upsertCityPlaceRemote,
  upsertFaqRemote,
  upsertHotelEventRemote,
  upsertMenuItemRemote,
  upsertRoomCategoryRemote,
  upsertUpsellRemote,
  type StaffOperationalData,
} from "../services/supabaseStaffService";
import {
  checkRequestRateLimit,
  clearRateLimitsForDemo,
  isValidHexColor,
  sanitizePlainText,
  sanitizeSafeUrl,
} from "../services/securityService";
import { translateSynchronously } from "../services/translationService";
import { getDefaultEstimatedMinutes } from "../utils/requestEta";
import type {
  ActiveStaySessionSummary,
  AuditLogEntry,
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
import type { CheckinRoomSessionResult, CheckoutRoomSessionResult } from "../types/supabase";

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
  isSandboxDemo: boolean;
  routePrefix: string;
  hotelSlug: string;
  hotelId: string | null;
  catalogLoading: boolean;
  catalogError: string | null;
  retryCatalogLoad: () => void;
  activeStaySessions: ActiveStaySessionSummary[];
  auditLogs: AuditLogEntry[];
  activeStaffRole: StaffAuthRole | null;
  setActiveStaffRole: (role: StaffAuthRole | null) => void;
  realtimeStatus: RealtimeConnectionStatus;
  setRealtimeStatus: (status: RealtimeConnectionStatus) => void;
  staffMutationError: string | null;
  clearStaffMutationError: () => void;
  hydrateStaffOperationalState: (data: StaffOperationalData) => void;
  clearStaffOperationalState: () => void;
  applyRealtimeRequestChange: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: GuestRequest | null,
    deletedId?: string
  ) => void;
  applyRealtimeRoomChange: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: Room | null,
    deletedId?: string
  ) => void;
  applyRealtimeStaySessionChange: (
    eventType: "INSERT" | "UPDATE" | "DELETE",
    record: ActiveStaySessionSummary | null,
    isActive: boolean,
    deletedId?: string
  ) => void;
  checkinRoom: (
    roomId: string,
    guestName: string,
    checkInDate: string,
    checkOutDate: string
  ) => Promise<CheckinRoomSessionResult>;
  checkoutRoom: (roomId: string) => Promise<CheckoutRoomSessionResult>;
  updateDirectBookingStatus: (
    bookingId: string,
    patch: {
      bookingStatus?: DirectBooking["bookingStatus"];
      paymentStatus?: DirectBooking["paymentStatus"];
    }
  ) => Promise<void>;
  submitRequest: (input: SubmitRequestInput) => SubmitRequestOutcome;
  updateRequestStatus: (
    requestId: string,
    status: RequestStatus,
    translatedText?: string
  ) => void;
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

export function HotelStoreProvider({
  children,
  sandboxDemo = false,
}: {
  children: React.ReactNode;
  sandboxDemo?: boolean;
}) {
  const isSandboxDemo = sandboxDemo;
  const routePrefix = sandboxDemo ? "/demo" : "";
  const activeLocalService = sandboxDemo ? demoDataService : dataService;
  const dataMode: DataMode = sandboxDemo
    ? "local"
    : isSupabaseConfigured()
    ? "supabase"
    : "local";
  const hotelSlug = getActiveHotelSlug();

  const [state, setState] = useState<HotelPlatformState>(() =>
    dataMode === "supabase"
      ? createEmptySupabaseShellState()
      : activeLocalService.loadState()
  );
  const [hotelId, setHotelId] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    dataMode === "supabase"
  );
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [activeStaySessions, setActiveStaySessions] = useState<ActiveStaySessionSummary[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [activeStaffRole, setActiveStaffRole] = useState<StaffAuthRole | null>(null);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeConnectionStatus>("idle");
  const [staffMutationError, setStaffMutationError] = useState<string | null>(null);

  const settingsTimerRef = useRef<number | null>(null);
  const wifiTimerRef = useRef<number | null>(null);

  const clearStaffMutationError = useCallback(() => {
    setStaffMutationError(null);
  }, []);

  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    return () => {
      if (settingsTimerRef.current !== null) {
        window.clearTimeout(settingsTimerRef.current);
      }
      if (wifiTimerRef.current !== null) {
        window.clearTimeout(wifiTimerRef.current);
      }
    };
  }, []);

  const hydrateStaffOperationalState = useCallback((data: StaffOperationalData) => {
    setActiveStaySessions(data.staySessions);
    setAuditLogs(data.auditLogs);
    setState((prev) => ({
      ...prev,
      rooms: data.rooms,
      requests: data.requests,
      bookings: data.bookings,
      settings: data.privateWifi
        ? {
            ...prev.settings,
            wifiSsid: data.privateWifi.wifiSsid,
            wifiPassword: data.privateWifi.wifiPassword,
          }
        : prev.settings,
      lastUpdatedAt: new Date().toISOString(),
    }));
  }, []);

  const clearStaffOperationalState = useCallback(() => {
    setActiveStaySessions([]);
    setAuditLogs([]);
    setActiveStaffRole(null);
    setRealtimeStatus("idle");
    setStaffMutationError(null);
    setState((prev) => ({
      ...prev,
      rooms: [],
      requests: [],
      bookings: [],
      settings: {
        ...prev.settings,
        wifiSsid: "",
        wifiPassword: "",
      },
    }));
  }, []);

  const applyRealtimeRequestChange = useCallback(
    (
      eventType: "INSERT" | "UPDATE" | "DELETE",
      record: GuestRequest | null,
      deletedId?: string
    ) => {
      setState((prev) => {
        if (eventType === "DELETE" && deletedId) {
          return {
            ...prev,
            requests: prev.requests.filter((r) => r.id !== deletedId),
          };
        }
        if (!record) return prev;
        const exists = prev.requests.some((r) => r.id === record.id);
        return {
          ...prev,
          requests: exists
            ? prev.requests.map((r) => (r.id === record.id ? record : r))
            : [record, ...prev.requests],
        };
      });
    },
    []
  );

  const applyRealtimeRoomChange = useCallback(
    (
      eventType: "INSERT" | "UPDATE" | "DELETE",
      record: Room | null,
      deletedId?: string
    ) => {
      setState((prev) => {
        if (eventType === "DELETE" && deletedId) {
          return {
            ...prev,
            rooms: prev.rooms.filter((rm) => rm.id !== deletedId),
          };
        }
        if (!record) return prev;
        const exists = prev.rooms.some((rm) => rm.id === record.id);
        const nextRooms = exists
          ? prev.rooms.map((rm) => (rm.id === record.id ? record : rm))
          : [...prev.rooms, record].sort((a, b) =>
              a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true })
            );
        return { ...prev, rooms: nextRooms };
      });
    },
    []
  );

  const applyRealtimeStaySessionChange = useCallback(
    (
      eventType: "INSERT" | "UPDATE" | "DELETE",
      record: ActiveStaySessionSummary | null,
      isActive: boolean,
      deletedId?: string
    ) => {
      setActiveStaySessions((prev) => {
        if (eventType === "DELETE" && deletedId) {
          return prev.filter((s) => s.id !== deletedId);
        }
        if (!record) return prev;
        if (!isActive) {
          return prev.filter((s) => s.id !== record.id);
        }
        const withoutRoom = prev.filter(
          (s) => s.id !== record.id && s.roomId !== record.roomId
        );
        return [record, ...withoutRoom];
      });
    },
    []
  );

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

    const unsubscribe = activeLocalService.subscribe((incoming) => {
      stateRef.current = incoming;
      setState(incoming);
    });
    return unsubscribe;
  }, [dataMode, hotelSlug, catalogAttempt, activeLocalService]);

  const commit = useCallback(
    (updater: (prev: HotelPlatformState) => HotelPlatformState) => {
      const nextRaw = updater(stateRef.current);
      const next =
        dataMode === "supabase"
          ? nextRaw
          : activeLocalService.saveState(nextRaw, true);
      stateRef.current = next;
      setState(next);
    },
    [dataMode, activeLocalService]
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

      const nowIso = new Date().toISOString();
      const createdTitle = {
        ar: sanitizePlainText(input.title.ar, 120),
        en: sanitizePlainText(input.title.en, 120),
        fr: input.title.fr ? sanitizePlainText(input.title.fr, 120) : undefined,
        tr: input.title.tr ? sanitizePlainText(input.title.tr, 120) : undefined,
      };
      const created: GuestRequest = {
        id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        roomNumber: sanitizePlainText(input.roomNumber, 12),
        kind: input.kind,
        department: input.department,
        status: "received",
        title: createdTitle,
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
        estimatedMinutes: getDefaultEstimatedMinutes({
          kind: input.kind,
          department: input.department,
          title: createdTitle,
        }),
        createdAt: nowIso,
        updatedAt: nowIso,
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
    (requestId: string, status: RequestStatus, translatedText?: string) => {
      const now = new Date().toISOString();
      const prevRequests = stateRef.current.requests;
      const target = prevRequests.find((r) => r.id === requestId);
      const nextAcceptedAt = target?.acceptedAt ?? (status !== "received" ? now : undefined);
      const nextCompletedAt =
        status === "completed" || status === "approved" || status === "declined"
          ? now
          : target?.completedAt;

      commit((prev) => ({
        ...prev,
        requests: prev.requests.map((req) => {
          if (req.id !== requestId) return req;
          return {
            ...req,
            status,
            updatedAt: now,
            ...(translatedText !== undefined ? { translatedText } : {}),
            acceptedAt: req.acceptedAt ?? (status !== "received" ? now : undefined),
            completedAt:
              status === "completed" || status === "approved" || status === "declined"
                ? now
                : req.completedAt,
          };
        }),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void updateGuestRequestRemote(hotelId, requestId, {
          status,
          translatedText,
          acceptedAt: nextAcceptedAt,
          completedAt: nextCompletedAt,
        })
          .then((updated) => {
            setState((prev) => ({
              ...prev,
              requests: prev.requests.map((r) => (r.id === updated.id ? updated : r)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, requests: prevRequests }));
            setStaffMutationError(err instanceof Error ? err.message : "REQUEST_UPDATE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const setRoomStatus = useCallback(
    (roomNumber: string, status: RoomStatus, notes?: string) => {
      const prevRooms = stateRef.current.rooms;
      const target = prevRooms.find((r) => r.roomNumber === roomNumber);
      const cleanedNotes =
        notes !== undefined ? sanitizePlainText(notes, 200) : undefined;

      commit((prev) => ({
        ...prev,
        rooms: prev.rooms.map((room: Room) =>
          room.roomNumber === roomNumber
            ? {
                ...room,
                status,
                notes: cleanedNotes !== undefined ? cleanedNotes : room.notes,
              }
            : room
        ),
      }));

      if (dataMode === "supabase" && hotelId && target) {
        setStaffMutationError(null);
        void updateRoomStatusRemote(hotelId, target.id, status, cleanedNotes)
          .then((updated) => {
            setState((prev) => ({
              ...prev,
              rooms: prev.rooms.map((rm) => (rm.id === updated.id ? updated : rm)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, rooms: prevRooms }));
            setStaffMutationError(err instanceof Error ? err.message : "ROOM_UPDATE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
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
      const nextSettings: HotelSettings = { ...stateRef.current.settings, ...safePartial };
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...safePartial },
      }));

      if (dataMode === "supabase" && hotelId) {
        const touchedWifi =
          "wifiSsid" in safePartial || "wifiPassword" in safePartial;
        const touchedPublic = Object.keys(safePartial).some(
          (k) =>
            k !== "wifiSsid" &&
            k !== "wifiPassword" &&
            k !== "superAdminPasscode" &&
            k !== "staffPasscodeHash" &&
            k !== "rolePasscodeHashes" &&
            k !== "superAdminPasscodeHash"
        );

        if (touchedPublic) {
          if (settingsTimerRef.current !== null) {
            window.clearTimeout(settingsTimerRef.current);
          }
          settingsTimerRef.current = window.setTimeout(() => {
            settingsTimerRef.current = null;
            setStaffMutationError(null);
            void updateHotelPublicSettingsRemote(hotelId, stateRef.current.settings).catch(
              (err) => {
                setStaffMutationError(
                  err instanceof Error ? err.message : "SETTINGS_UPDATE_FAILED"
                );
              }
            );
          }, 450);
        }

        if (touchedWifi) {
          if (wifiTimerRef.current !== null) {
            window.clearTimeout(wifiTimerRef.current);
          }
          const roleForWrite = activeStaffRole ?? "reception";
          const ssid = nextSettings.wifiSsid;
          const password = nextSettings.wifiPassword;
          wifiTimerRef.current = window.setTimeout(() => {
            wifiTimerRef.current = null;
            setStaffMutationError(null);
            void updateHotelPrivateWifiRemote(hotelId, ssid, password, roleForWrite).catch(
              (err) => {
                setStaffMutationError(
                  err instanceof Error ? err.message : "WIFI_UPDATE_FAILED"
                );
              }
            );
          }, 450);
        }
      }
    },
    [commit, dataMode, hotelId, activeStaffRole]
  );

  const setFeatureFlag = useCallback(
    (key: FeatureFlagKey, value: boolean) => {
      const prevFlags = stateRef.current.featureFlags;
      const nextFlags = { ...prevFlags, [key]: value };
      commit((prev) => ({
        ...prev,
        featureFlags: nextFlags,
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void updateHotelFeatureFlagsRemote(hotelId, nextFlags).catch((err) => {
          setState((prev) => ({ ...prev, featureFlags: prevFlags }));
          setStaffMutationError(err instanceof Error ? err.message : "FLAGS_UPDATE_FAILED");
        });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertMenuItem = useCallback(
    (item: MenuItem) => {
      const prevMenu = stateRef.current.menu;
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

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertMenuItemRemote(hotelId, safeItem)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              menu: prev.menu.map((m) => (m.id === safeItem.id ? saved : m)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, menu: prevMenu }));
            setStaffMutationError(err instanceof Error ? err.message : "MENU_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const deleteMenuItem = useCallback(
    (id: string) => {
      const prevMenu = stateRef.current.menu;
      commit((prev) => ({
        ...prev,
        menu: prev.menu.filter((m) => m.id !== id),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void deleteMenuItemRemote(hotelId, id).catch((err) => {
          setState((prev) => ({ ...prev, menu: prevMenu }));
          setStaffMutationError(err instanceof Error ? err.message : "MENU_DELETE_FAILED");
        });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertUpsell = useCallback(
    (offer: UpsellOffer) => {
      const prevUpsells = stateRef.current.upsells;
      commit((prev) => {
        const exists = prev.upsells.some((u) => u.id === offer.id);
        return {
          ...prev,
          upsells: exists
            ? prev.upsells.map((u) => (u.id === offer.id ? offer : u))
            : [offer, ...prev.upsells],
        };
      });

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertUpsellRemote(hotelId, offer)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              upsells: prev.upsells.map((u) => (u.id === offer.id ? saved : u)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, upsells: prevUpsells }));
            setStaffMutationError(err instanceof Error ? err.message : "UPSELL_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertCityPlace = useCallback(
    (place: CityGuidePlace) => {
      const prevPlaces = stateRef.current.cityGuide;
      commit((prev) => {
        const exists = prev.cityGuide.some((c) => c.id === place.id);
        return {
          ...prev,
          cityGuide: exists
            ? prev.cityGuide.map((c) => (c.id === place.id ? place : c))
            : [place, ...prev.cityGuide],
        };
      });

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertCityPlaceRemote(hotelId, place)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              cityGuide: prev.cityGuide.map((c) => (c.id === place.id ? saved : c)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, cityGuide: prevPlaces }));
            setStaffMutationError(err instanceof Error ? err.message : "CITY_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const deleteCityPlace = useCallback(
    (id: string) => {
      const prevPlaces = stateRef.current.cityGuide;
      commit((prev) => ({
        ...prev,
        cityGuide: prev.cityGuide.filter((c) => c.id !== id),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void deleteCityPlaceRemote(hotelId, id).catch((err) => {
          setState((prev) => ({ ...prev, cityGuide: prevPlaces }));
          setStaffMutationError(err instanceof Error ? err.message : "CITY_DELETE_FAILED");
        });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertFaq = useCallback(
    (faq: FaqItem) => {
      const prevFaqs = stateRef.current.faqs;
      commit((prev) => {
        const exists = prev.faqs.some((f) => f.id === faq.id);
        return {
          ...prev,
          faqs: exists
            ? prev.faqs.map((f) => (f.id === faq.id ? faq : f))
            : [faq, ...prev.faqs],
        };
      });

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertFaqRemote(hotelId, faq)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              faqs: prev.faqs.map((f) => (f.id === faq.id ? saved : f)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, faqs: prevFaqs }));
            setStaffMutationError(err instanceof Error ? err.message : "FAQ_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const deleteFaq = useCallback(
    (id: string) => {
      const prevFaqs = stateRef.current.faqs;
      commit((prev) => ({
        ...prev,
        faqs: prev.faqs.filter((f) => f.id !== id),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void deleteFaqRemote(hotelId, id).catch((err) => {
          setState((prev) => ({ ...prev, faqs: prevFaqs }));
          setStaffMutationError(err instanceof Error ? err.message : "FAQ_DELETE_FAILED");
        });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertEvent = useCallback(
    (ev: HotelEvent) => {
      const prevEvents = stateRef.current.events;
      commit((prev) => {
        const exists = prev.events.some((e) => e.id === ev.id);
        return {
          ...prev,
          events: exists
            ? prev.events.map((e) => (e.id === ev.id ? ev : e))
            : [ev, ...prev.events],
        };
      });

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertHotelEventRemote(hotelId, ev)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              events: prev.events.map((e) => (e.id === ev.id ? saved : e)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, events: prevEvents }));
            setStaffMutationError(err instanceof Error ? err.message : "EVENT_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      const prevEvents = stateRef.current.events;
      commit((prev) => ({
        ...prev,
        events: prev.events.filter((e) => e.id !== id),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void deleteHotelEventRemote(hotelId, id).catch((err) => {
          setState((prev) => ({ ...prev, events: prevEvents }));
          setStaffMutationError(err instanceof Error ? err.message : "EVENT_DELETE_FAILED");
        });
      }
    },
    [commit, dataMode, hotelId]
  );

  const upsertRoomCategory = useCallback(
    (category: RoomCategory) => {
      const prevCats = stateRef.current.categories;
      const safeCat: RoomCategory = {
        ...category,
        nightlyRate: Math.max(0, Number(category.nightlyRate) || 0),
        imageUrl: sanitizeSafeUrl(category.imageUrl) || category.imageUrl,
      };
      commit((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === safeCat.id ? safeCat : c)),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        void upsertRoomCategoryRemote(hotelId, safeCat)
          .then((saved) => {
            setState((prev) => ({
              ...prev,
              categories: prev.categories.map((c) => (c.id === safeCat.id ? saved : c)),
            }));
          })
          .catch((err) => {
            setState((prev) => ({ ...prev, categories: prevCats }));
            setStaffMutationError(err instanceof Error ? err.message : "CATEGORY_SAVE_FAILED");
          });
      }
    },
    [commit, dataMode, hotelId]
  );

  const checkinRoom = useCallback(
    async (
      roomId: string,
      guestName: string,
      checkInDate: string,
      checkOutDate: string
    ): Promise<CheckinRoomSessionResult> => {
      if (dataMode !== "supabase" || !hotelId) {
        throw new Error("CHECKIN_REQUIRES_SUPABASE");
      }
      const res = await checkinRoomSessionRemote(
        hotelId,
        roomId,
        guestName,
        checkInDate,
        checkOutDate
      );
      setActiveStaySessions((prev) => [
        {
          id: res.stay_session_id,
          roomId: res.room_id,
          guestName: guestName.trim(),
          checkInDate,
          checkOutDate,
          expiresAt: res.expires_at,
        },
        ...prev.filter((s) => s.roomId !== res.room_id),
      ]);
      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((rm) =>
          rm.id === res.room_id
            ? {
                ...rm,
                status: "occupied",
                guestName: guestName.trim(),
                checkOutDate,
              }
            : rm
        ),
      }));
      return res;
    },
    [dataMode, hotelId]
  );

  const checkoutRoom = useCallback(
    async (roomId: string): Promise<CheckoutRoomSessionResult> => {
      if (dataMode !== "supabase" || !hotelId) {
        throw new Error("CHECKOUT_REQUIRES_SUPABASE");
      }
      const res = await checkoutRoomSessionRemote(hotelId, roomId);
      setActiveStaySessions((prev) => prev.filter((s) => s.roomId !== roomId));
      setState((prev) => ({
        ...prev,
        rooms: prev.rooms.map((rm) =>
          rm.id === roomId
            ? {
                ...rm,
                status: res.status,
                guestName: undefined,
                checkOutDate: undefined,
              }
            : rm
        ),
      }));
      return res;
    },
    [dataMode, hotelId]
  );

  const updateDirectBookingStatus = useCallback(
    async (
      bookingId: string,
      patch: {
        bookingStatus?: DirectBooking["bookingStatus"];
        paymentStatus?: DirectBooking["paymentStatus"];
      }
    ): Promise<void> => {
      const prevBookings = stateRef.current.bookings;
      commit((prev) => ({
        ...prev,
        bookings: prev.bookings.map((bk) =>
          bk.id === bookingId
            ? {
                ...bk,
                ...(patch.bookingStatus !== undefined
                  ? { bookingStatus: patch.bookingStatus }
                  : {}),
                ...(patch.paymentStatus !== undefined
                  ? { paymentStatus: patch.paymentStatus }
                  : {}),
              }
            : bk
        ),
      }));

      if (dataMode === "supabase" && hotelId) {
        setStaffMutationError(null);
        try {
          const updated = await updateDirectBookingRemote(hotelId, bookingId, patch);
          setState((prev) => ({
            ...prev,
            bookings: prev.bookings.map((bk) => (bk.id === updated.id ? updated : bk)),
          }));
        } catch (err) {
          setState((prev) => ({ ...prev, bookings: prevBookings }));
          const msg = err instanceof Error ? err.message : "BOOKING_UPDATE_FAILED";
          setStaffMutationError(msg);
          throw err;
        }
      }
    },
    [commit, dataMode, hotelId]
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
    const fresh = activeLocalService.resetDemoState();
    stateRef.current = fresh;
    setState(fresh);
  }, [dataMode, retryCatalogLoad, activeLocalService]);

  return (
    <HotelStoreContext.Provider
      value={{
        state,
        dataMode,
        isSandboxDemo,
        routePrefix,
        hotelSlug,
        hotelId,
        catalogLoading,
        catalogError,
        retryCatalogLoad,
        activeStaySessions,
        auditLogs,
        activeStaffRole,
        setActiveStaffRole,
        realtimeStatus,
        setRealtimeStatus,
        staffMutationError,
        clearStaffMutationError,
        hydrateStaffOperationalState,
        clearStaffOperationalState,
        applyRealtimeRequestChange,
        applyRealtimeRoomChange,
        applyRealtimeStaySessionChange,
        checkinRoom,
        checkoutRoom,
        updateDirectBookingStatus,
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
