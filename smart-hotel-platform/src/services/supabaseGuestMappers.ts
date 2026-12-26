/**
 * Pure Supabase Row-to-Domain Mappers & Error Classifier
 *
 * Kept DOM-free and Vite-free so Node's native test runner can unit test every
 * mapper and error branch directly.
 */

import type {
  BreakfastMode,
  CardRadiusStyle,
  CityGuidePlace,
  FaqItem,
  FeatureFlags,
  FontStylePreset,
  GuestRequest,
  HotelEvent,
  HotelPlatformState,
  HotelSettings,
  LocalizedText,
  MenuItem,
  OrderCartLine,
  Room,
  RoomCategory,
  RoomStatus,
  ThemePreset,
  UpsellCategory,
  UpsellOffer,
} from "../types/hotel";
import type { Database, GuestStaySessionPayload, Json } from "../types/supabase";

type HotelRow = Database["public"]["Tables"]["hotels"]["Row"];
type RoomCategoryRow = Database["public"]["Tables"]["room_categories"]["Row"];
type MenuItemRow = Database["public"]["Tables"]["menu_items"]["Row"];
type UpsellItemRow = Database["public"]["Tables"]["upsell_items"]["Row"];
type HotelEventRow = Database["public"]["Tables"]["hotel_events"]["Row"];
type CityGuideRow = Database["public"]["Tables"]["city_guide_places"]["Row"];
type FaqRow = Database["public"]["Tables"]["faq_items"]["Row"];
type GuestRequestRow = Database["public"]["Tables"]["guest_requests"]["Row"];

export interface HydratedGuestSession {
  staySessionId: string;
  stayToken?: string;
  hotelId: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  expiresAt: string;
  room: Room;
  wifiSsid: string;
  wifiPassword: string;
  requests: GuestRequest[];
}

export interface PublicHotelCatalog {
  hotelId: string;
  hotelSlug: string;
  settings: HotelSettings;
  featureFlags: FeatureFlags;
  categories: RoomCategory[];
  menu: MenuItem[];
  upsells: UpsellOffer[];
  events: HotelEvent[];
  cityGuide: CityGuidePlace[];
  faqs: FaqItem[];
}

export type SupabaseGuestErrorCode =
  | "pin_locked"
  | "invalid_pin"
  | "invalid_pin_format"
  | "no_active_session"
  | "session_expired"
  | "room_not_found"
  | "hotel_not_found"
  | "rate_limit"
  | "upload_too_large"
  | "unsupported_image"
  | "booking_disabled"
  | "invalid_dates"
  | "room_overlap"
  | "invalid_guests"
  | "policy_required"
  | "network"
  | "unknown";

export interface ClassifiedSupabaseGuestError {
  code: SupabaseGuestErrorCode;
  remainingAttempts?: number;
  rawMessage: string;
}

const VALID_PANORAMA_PRESETS = new Set<RoomCategory["panoramaPreset"]>([
  "royal-suite",
  "executive-king",
  "deluxe-twin",
  "family-residence",
]);

const VALID_THEME_PRESETS = new Set<ThemePreset>([
  "clean-white-charcoal",
  "royal-black-gold",
]);

const VALID_RADIUS_STYLES = new Set<CardRadiusStyle>([
  "sharp",
  "squircle",
  "pill",
]);

const VALID_FONT_STYLES = new Set<FontStylePreset>(["editorial", "modern"]);

const VALID_BREAKFAST_MODES = new Set<BreakfastMode>([
  "free_buffet",
  "paid_buffet",
  "none",
]);

const VALID_UPSELL_CATEGORIES = new Set<UpsellCategory>([
  "late_checkout",
  "stay_extension",
  "room_upgrade",
  "occasion_package",
  "paid_service",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidString(value: string | undefined | null): value is string {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

function asRecord(value: Json | unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function toLocalizedText(
  value: Json | unknown,
  fallback = ""
): LocalizedText {
  const obj = asRecord(value);
  const ar = asString(obj.ar, asString(obj.en, fallback));
  const en = asString(obj.en, asString(obj.ar, fallback));
  const fr = typeof obj.fr === "string" && obj.fr ? obj.fr : undefined;
  const tr = typeof obj.tr === "string" && obj.tr ? obj.tr : undefined;
  return { ar, en, ...(fr ? { fr } : {}), ...(tr ? { tr } : {}) };
}

function toStringArray(value: Json | unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toLocalizedArray(value: Json | unknown): LocalizedText[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) =>
    typeof entry === "string"
      ? { ar: entry, en: entry }
      : toLocalizedText(entry)
  );
}

function toOrderCartLines(value: Json | null): OrderCartLine[] | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const lines: OrderCartLine[] = [];
  for (const entry of value) {
    const rec = asRecord(entry);
    const itemId = asString(rec.itemId, asString(rec.item_id));
    if (!itemId) continue;
    lines.push({
      itemId,
      name: toLocalizedText(rec.name),
      quantity: Math.max(1, asNumber(rec.quantity, 1)),
      unitPrice: asNumber(rec.unitPrice ?? rec.unit_price, 0),
      notes: typeof rec.notes === "string" && rec.notes ? rec.notes : undefined,
    });
  }
  return lines.length > 0 ? lines : undefined;
}

export function createEmptySupabaseShellState(): HotelPlatformState {
  return {
    version: 1,
    featureFlags: {
      enablePublicBookingWebsite: false,
      enableUpsellsModule: true,
      enableAutoTranslation: true,
      enableRoomPinSecurity: true,
      enableDemoBar: false,
    },
    settings: {
      hotelName: { ar: "", en: "" },
      tagline: { ar: "", en: "" },
      logoText: "",
      logoImageUrl: "",
      themePreset: "clean-white-charcoal",
      accentColor: "#141416",
      highlightColor: "#B08D57",
      cardRadiusStyle: "squircle",
      fontStyle: "editorial",
      currency: "SAR",
      city: { ar: "", en: "" },
      address: { ar: "", en: "" },
      latitude: 24.6776,
      longitude: 46.6253,
      phone: "",
      whatsapp: "",
      wifiSsid: "",
      wifiPassword: "",
      breakfastMode: "none",
      buffetAvailable: false,
      breakfastHours: "",
      breakfastLocation: { ar: "", en: "" },
      breakfastPrice: 0,
      preCheckoutStartHour: 10,
      preCheckoutEndHour: 14,
      slaMinutesThreshold: 10,
      requirePinForPaidOrders: false,
      externalReviewLink: "",
      heroImageUrl: "",
      galleryImages: [],
      superAdminPasscode: "",
      staffPasscodeHash: "",
      rolePasscodeHashes: {
        manager: "",
        reception: "",
        kitchen: "",
        room_service: "",
        housekeeping: "",
        maintenance: "",
      },
      superAdminPasscodeHash: "",
    },
    categories: [],
    rooms: [],
    menu: [],
    upsells: [],
    requests: [],
    events: [],
    faqs: [],
    cityGuide: [],
    bookings: [],
    lastUpdatedAt: new Date(0).toISOString(),
  };
}

export function mapHotelRowToPublicState(row: HotelRow): {
  hotelId: string;
  hotelSlug: string;
  settings: HotelSettings;
  featureFlags: FeatureFlags;
} {
  const empty = createEmptySupabaseShellState();
  const s = asRecord(row.public_settings);
  const f = asRecord(row.feature_flags);

  const rawTheme = asString(s.themePreset, empty.settings.themePreset);
  const rawRadius = asString(s.cardRadiusStyle, empty.settings.cardRadiusStyle);
  const rawFont = asString(s.fontStyle, empty.settings.fontStyle);
  const rawBreakfast = asString(s.breakfastMode, "free_buffet");

  const featureFlags: FeatureFlags = {
    enablePublicBookingWebsite: asBoolean(f.enablePublicBookingWebsite, false),
    enableUpsellsModule: asBoolean(f.enableUpsellsModule, true),
    enableAutoTranslation: asBoolean(f.enableAutoTranslation, true),
    enableRoomPinSecurity: asBoolean(f.enableRoomPinSecurity, true),
    // Never enable demo helper bar against a live Supabase backend
    enableDemoBar: false,
  };

  const settings: HotelSettings = {
    ...empty.settings,
    hotelName: toLocalizedText(row.name, row.slug),
    tagline: toLocalizedText(s.tagline),
    logoText: asString(s.logoText, row.slug.slice(0, 6).toUpperCase()),
    logoImageUrl: asString(s.logoImageUrl),
    themePreset: VALID_THEME_PRESETS.has(rawTheme as ThemePreset)
      ? (rawTheme as ThemePreset)
      : "clean-white-charcoal",
    accentColor: asString(s.accentColor, empty.settings.accentColor),
    highlightColor: asString(s.highlightColor, empty.settings.highlightColor),
    cardRadiusStyle: VALID_RADIUS_STYLES.has(rawRadius as CardRadiusStyle)
      ? (rawRadius as CardRadiusStyle)
      : "squircle",
    fontStyle: VALID_FONT_STYLES.has(rawFont as FontStylePreset)
      ? (rawFont as FontStylePreset)
      : "editorial",
    currency: asString(s.currency, "SAR"),
    city: toLocalizedText(s.city),
    address: toLocalizedText(s.address, asString(asRecord(s.city).en)),
    latitude: asNumber(s.latitude, empty.settings.latitude),
    longitude: asNumber(s.longitude, empty.settings.longitude),
    phone: asString(s.phone),
    whatsapp: asString(s.whatsapp),
    // Private Wi-Fi credentials are NEVER read from public `hotels` rows
    wifiSsid: "",
    wifiPassword: "",
    breakfastMode: VALID_BREAKFAST_MODES.has(rawBreakfast as BreakfastMode)
      ? (rawBreakfast as BreakfastMode)
      : "none",
    buffetAvailable: asBoolean(s.buffetAvailable, false),
    breakfastHours: asString(s.breakfastHours),
    breakfastLocation: toLocalizedText(s.breakfastLocation),
    breakfastPrice: asNumber(s.breakfastPrice, 0),
    preCheckoutStartHour: asNumber(s.preCheckoutStartHour, 10),
    preCheckoutEndHour: asNumber(s.preCheckoutEndHour, 14),
    slaMinutesThreshold: asNumber(s.slaMinutesThreshold, 10),
    requirePinForPaidOrders: asBoolean(s.requirePinForPaidOrders, false),
    externalReviewLink: asString(s.externalReviewLink),
    heroImageUrl: asString(s.heroImageUrl),
    galleryImages: toStringArray(s.galleryImages),
    // Zero client-side passcodes/hashes in Supabase mode
    superAdminPasscode: "",
    staffPasscodeHash: "",
    rolePasscodeHashes: {
      manager: "",
      reception: "",
      kitchen: "",
      room_service: "",
      housekeeping: "",
      maintenance: "",
    },
    superAdminPasscodeHash: "",
  };

  return {
    hotelId: row.id,
    hotelSlug: row.slug,
    settings,
    featureFlags,
  };
}

export function mapRoomCategoryRow(row: RoomCategoryRow): RoomCategory {
  const preset = VALID_PANORAMA_PRESETS.has(
    row.panorama_preset as RoomCategory["panoramaPreset"]
  )
    ? (row.panorama_preset as RoomCategory["panoramaPreset"])
    : "executive-king";

  return {
    id: row.id,
    slug: row.slug,
    name: toLocalizedText(row.name, row.slug),
    description: toLocalizedText(row.description),
    bedType: toLocalizedText(row.bed_type),
    capacity: Math.max(1, asNumber(row.capacity, 2)),
    sizeSqm: Math.max(1, asNumber(row.size_sqm, 32)),
    nightlyRate: Math.max(0, asNumber(row.nightly_rate, 0)),
    amenities: toLocalizedArray(row.amenities),
    imageUrl: row.image_url,
    panoramaTitle: toLocalizedText(row.panorama_title),
    panoramaPreset: preset,
  };
}

export function mapMenuItemRow(row: MenuItemRow): MenuItem {
  return {
    id: row.id,
    category: row.category,
    name: toLocalizedText(row.name),
    description: toLocalizedText(row.description),
    price: Math.max(0, asNumber(row.price, 0)),
    prepMinutes: Math.max(1, asNumber(row.prep_minutes, 15)),
    dietaryTags: toStringArray(row.dietary_tags),
    imageUrl: row.image_url,
    available: Boolean(row.available),
  };
}

export function mapUpsellItemRow(row: UpsellItemRow): UpsellOffer {
  const category = VALID_UPSELL_CATEGORIES.has(row.category as UpsellCategory)
    ? (row.category as UpsellCategory)
    : "paid_service";

  return {
    id: row.id,
    category,
    title: toLocalizedText(row.title),
    description: toLocalizedText(row.description),
    price: Math.max(0, asNumber(row.price, 0)),
    originalPrice:
      row.original_price !== null && row.original_price !== undefined
        ? asNumber(row.original_price, 0)
        : undefined,
    badge: row.badge ? toLocalizedText(row.badge) : undefined,
    imageUrl: row.image_url ?? undefined,
    available: Boolean(row.available),
    requiresApproval: Boolean(row.requires_approval),
  };
}

export function mapHotelEventRow(row: HotelEventRow): HotelEvent {
  return {
    id: row.id,
    title: toLocalizedText(row.title),
    timeLabel: row.time_label,
    location: toLocalizedText(row.location),
    description: toLocalizedText(row.description),
    dayTag: toLocalizedText(row.day_tag),
  };
}

export function mapCityGuideRow(row: CityGuideRow): CityGuidePlace {
  return {
    id: row.id,
    category: row.category,
    name: toLocalizedText(row.name),
    description: toLocalizedText(row.description),
    distanceLabel: row.distance_label,
    rating: asNumber(row.rating, 4.5),
    mapQuery: row.map_query,
    isFeaturedPartner: Boolean(row.is_featured_partner),
  };
}

export function mapFaqRow(row: FaqRow): FaqItem {
  return {
    id: row.id,
    question: toLocalizedText(row.question),
    answer: toLocalizedText(row.answer),
  };
}

export function mapGuestRequestRow(row: GuestRequestRow): GuestRequest {
  const upsellCategory =
    row.upsell_category &&
    VALID_UPSELL_CATEGORIES.has(row.upsell_category as UpsellCategory)
      ? (row.upsell_category as UpsellCategory)
      : undefined;

  return {
    id: row.id,
    roomNumber: row.room_number,
    kind: row.kind,
    department: row.department,
    status: row.status,
    title: toLocalizedText(row.title),
    originalLang: row.original_lang,
    originalText: row.original_text,
    translatedLang: row.translated_lang,
    translatedText: row.translated_text,
    items: toOrderCartLines(row.items),
    maintenanceCategory: row.maintenance_category ?? undefined,
    // Private maintenance photos are stored as Storage object paths (never Base64)
    photoDataUrl: undefined,
    photoPath: row.photo_path ?? undefined,
    upsellOfferId: row.upsell_offer_id ?? undefined,
    upsellCategory,
    amount:
      row.amount !== null && row.amount !== undefined
        ? asNumber(row.amount, 0)
        : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? undefined,
    acceptedAt: row.accepted_at ?? undefined,
    completedAt: row.completed_at ?? undefined,
  };
}

export function mapGuestSessionPayload(
  raw: GuestStaySessionPayload | Record<string, unknown>
): HydratedGuestSession {
  const payload = raw as unknown as GuestStaySessionPayload;
  if (!payload || !payload.stay_session_id || !payload.room) {
    throw new Error("INVALID_SESSION_PAYLOAD");
  }

  const effectiveStatus: RoomStatus = payload.room.dnd_enabled
    ? "do_not_disturb"
    : payload.room.status;

  const room: Room = {
    id: payload.room.id,
    roomNumber: payload.room.room_number,
    floor: asNumber(payload.room.floor, 1),
    categoryId: payload.room.category_id,
    status: effectiveStatus,
    // Plaintext PIN is NEVER stored or hydrated to client state
    pinCode: "",
    guestName: payload.guest_name || undefined,
    checkInDate: payload.check_in_date || undefined,
    checkOutDate: payload.check_out_date || undefined,
  };

  const requests = Array.isArray(payload.requests)
    ? payload.requests.map((r) => mapGuestRequestRow(r))
    : [];

  return {
    staySessionId: payload.stay_session_id,
    stayToken: payload.stay_token,
    hotelId: payload.hotel_id,
    guestName: payload.guest_name,
    checkInDate: payload.check_in_date,
    checkOutDate: payload.check_out_date,
    expiresAt: payload.expires_at,
    room,
    wifiSsid: asString(payload.wifi_ssid),
    wifiPassword: asString(payload.wifi_password),
    requests,
  };
}

export function classifySupabaseGuestError(
  error: unknown
): ClassifiedSupabaseGuestError {
  const rawMessage =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
        error !== null &&
        "message" in error &&
        typeof (error as { message: unknown }).message === "string"
      ? (error as { message: string }).message
      : String(error ?? "");

  const upper = rawMessage.toUpperCase();

  if (upper.includes("PIN_LOCKED")) {
    return { code: "pin_locked", rawMessage };
  }
  if (upper.includes("INVALID_PIN_FORMAT")) {
    return { code: "invalid_pin_format", rawMessage };
  }
  if (upper.includes("INVALID_PIN")) {
    const match = rawMessage.match(/(\d+)\s+attempts?\s+remaining/i);
    return {
      code: "invalid_pin",
      remainingAttempts: match ? Number(match[1]) : undefined,
      rawMessage,
    };
  }
  if (upper.includes("NO_ACTIVE_STAY_SESSION")) {
    return { code: "no_active_session", rawMessage };
  }
  if (
    upper.includes("STAY_SESSION_UNAUTHORIZED_OR_EXPIRED") ||
    upper.includes("INVALID_STAY_TOKEN") ||
    upper.includes("UNAUTHORIZED OR EXPIRED STAY SESSION")
  ) {
    return { code: "session_expired", rawMessage };
  }
  if (upper.includes("ROOM_NOT_FOUND")) {
    return { code: "room_not_found", rawMessage };
  }
  if (upper.includes("HOTEL_NOT_FOUND")) {
    return { code: "hotel_not_found", rawMessage };
  }
  if (
    upper.includes("RATE_LIMIT") ||
    upper.includes("TOO MANY REQUESTS") ||
    upper.includes("MAX 3 REQUESTS") ||
    upper.includes("FLOOD")
  ) {
    return { code: "rate_limit", rawMessage };
  }
  if (upper.includes("EXCEEDS 5 MB") || upper.includes("FILE_TOO_LARGE")) {
    return { code: "upload_too_large", rawMessage };
  }
  if (upper.includes("UNSUPPORTED IMAGE")) {
    return { code: "unsupported_image", rawMessage };
  }
  if (upper.includes("BOOKING_DISABLED")) {
    return { code: "booking_disabled", rawMessage };
  }
  if (upper.includes("INVALID_DATES")) {
    return { code: "invalid_dates", rawMessage };
  }
  if (upper.includes("OVERLAP") || upper.includes("EXCLUSION")) {
    return { code: "room_overlap", rawMessage };
  }
  if (upper.includes("INVALID_GUESTS_COUNT")) {
    return { code: "invalid_guests", rawMessage };
  }
  if (upper.includes("POLICY_REQUIRED")) {
    return { code: "policy_required", rawMessage };
  }
  if (
    upper.includes("FAILED TO FETCH") ||
    upper.includes("NETWORKERROR") ||
    upper.includes("FETCH FAILED") ||
    upper.includes("LOAD FAILED")
  ) {
    return { code: "network", rawMessage };
  }

  return { code: "unknown", rawMessage };
}
