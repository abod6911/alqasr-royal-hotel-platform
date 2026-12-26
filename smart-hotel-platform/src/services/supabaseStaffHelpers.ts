/**
 * Pure Staff RBAC, Fetch-Plan, Validation & Row-Mapper Helpers (Phase 2B)
 *
 * Kept DOM-free and Vite-free so Node's native test runner can unit test every
 * authorization rule, table fetch plan, Welcome Slip builder, and mapper directly.
 */

import { STAFF_ROLE_CONFIG } from "../config/staffRoles.ts";
import type {
  ActiveStaySessionSummary,
  AuditLogEntry,
  DirectBooking,
  HotelSettings,
  Room,
  RoomStatus,
  StaffRole,
} from "../types/hotel";
import type { Database, Json } from "../types/supabase";

export type StaffAuthRole = StaffRole | "super_admin";
export type PortalTarget = StaffRole | "super_admin";

export interface StaffMembership {
  id: string;
  userId: string;
  hotelId: string | null;
  role: StaffAuthRole;
  displayName: string;
  email?: string;
}

export interface StaffFetchPlan {
  rooms: boolean;
  guestRequests: boolean;
  staySessions: boolean;
  directBookings: boolean;
  privateConfig: boolean;
  auditLogs: boolean;
}

type RoomRow = Database["public"]["Tables"]["rooms"]["Row"];
type DirectBookingRow = Database["public"]["Tables"]["direct_bookings"]["Row"];
type AuditLogRow = Database["public"]["Tables"]["audit_logs"]["Row"];
type StaySessionRow = Database["public"]["Tables"]["stay_sessions"]["Row"];

/**
 * Enforces role-to-portal access matching src/config/staffRoles.ts and RLS.
 */
export function canRoleAccessPortal(
  role: StaffAuthRole,
  target: PortalTarget
): boolean {
  if (role === "super_admin") {
    return true;
  }
  if (role === "manager") {
    return target !== "super_admin";
  }
  return role === target;
}

export function getDefaultPortalRouteForRole(role: StaffAuthRole): string {
  if (role === "super_admin") {
    return "/super-admin";
  }
  return STAFF_ROLE_CONFIG[role].route;
}

/**
 * Strictly mirrors RLS SELECT rules in 0002_rls_and_security_rpcs.sql so
 * restricted staff roles NEVER issue unauthorized table queries.
 */
export function getAllowedStaffFetchTables(
  role: StaffAuthRole
): StaffFetchPlan {
  const isAdminOrReception =
    role === "super_admin" || role === "manager" || role === "reception";
  const isManagerOrSuper = role === "super_admin" || role === "manager";

  return {
    rooms: true,
    guestRequests: true,
    staySessions: isAdminOrReception,
    directBookings: isAdminOrReception,
    privateConfig: isAdminOrReception,
    auditLogs: isManagerOrSuper,
  };
}

/**
 * Builds the one-time direct signed Guest Portal URL for the Welcome Slip QR.
 */
export function buildWelcomeSlipUrl(
  origin: string,
  roomNumber: string,
  stayToken: string
): string {
  const cleanOrigin = origin.trim().replace(/\/+$/, "");
  const cleanRoom = encodeURIComponent(roomNumber.trim());
  const cleanToken = encodeURIComponent(stayToken.trim());
  return `${cleanOrigin}/room/${cleanRoom}?token=${cleanToken}`;
}

/**
 * Guards <img> tags from ever attempting to render raw private storage paths
 * (e.g., "{hotelId}/maintenance/...") or unsafe URL schemes.
 */
export function isRenderablePhotoDataUrl(
  value: string | undefined | null
): boolean {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) {
    return true;
  }
  if (/^https:\/\//i.test(trimmed)) {
    return true;
  }
  return false;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDateUtc(value: string): number | null {
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ms;
}

export function validateCheckInDates(
  checkInDate: string,
  checkOutDate: string
): { valid: boolean; errorCode?: "missing_dates" | "invalid_order" } {
  const inMs = parseIsoDateUtc(checkInDate);
  const outMs = parseIsoDateUtc(checkOutDate);
  if (inMs === null || outMs === null) {
    return { valid: false, errorCode: "missing_dates" };
  }
  if (outMs <= inMs) {
    return { valid: false, errorCode: "invalid_order" };
  }
  return { valid: true };
}

export function mapRoomRow(row: RoomRow): Room {
  const effectiveStatus: RoomStatus = row.dnd_enabled
    ? "do_not_disturb"
    : row.status;

  return {
    id: row.id,
    roomNumber: row.room_number,
    floor: row.floor,
    categoryId: row.category_id,
    status: effectiveStatus,
    // Plaintext PIN is NEVER persisted or loaded from Supabase rooms table
    pinCode: "",
    guestName: row.current_guest_name ?? undefined,
    checkOutDate: row.check_out_date ?? undefined,
    notes: row.notes ?? undefined,
  };
}

export function mapDirectBookingRow(row: DirectBookingRow): DirectBooking {
  return {
    id: row.id,
    bookingRef: row.booking_ref,
    categoryId: row.category_id,
    assignedRoomNumber: row.assigned_room_number ?? "",
    guestName: row.guest_name,
    guestEmail: row.guest_email,
    guestPhone: row.guest_phone,
    checkIn: row.check_in_date,
    checkOut: row.check_out_date,
    nights: row.nights,
    guestsCount: row.guests_count,
    promoCode: row.promo_code ?? undefined,
    subtotal: Number(row.subtotal),
    discountAmount: Number(row.discount_amount),
    vatAmount: Number(row.vat_amount),
    totalAmount: Number(row.total_amount),
    paymentProvider: row.payment_provider,
    paymentStatus: row.payment_status,
    bookingStatus: row.booking_status,
    policyAccepted: row.policy_accepted,
    createdAt: row.created_at,
  };
}

export function mapAuditLogRow(row: AuditLogRow): AuditLogEntry {
  const metadata =
    row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    hotelId: row.hotel_id,
    actorUserId: row.actor_user_id,
    actorRole: row.actor_role,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    metadata,
    createdAt: row.created_at,
  };
}

export function mapStaySessionRow(row: StaySessionRow): ActiveStaySessionSummary {
  return {
    id: row.id,
    roomId: row.room_id,
    guestName: row.guest_name,
    checkInDate: row.check_in_date,
    checkOutDate: row.check_out_date,
    expiresAt: row.expires_at,
  };
}

/**
 * Strips private Wi-Fi credentials and all legacy client-side passcode/hash
 * fields so secrets can NEVER leak into `public.hotels.public_settings`.
 */
export function buildPublicSettingsPayload(settings: HotelSettings): Json {
  return {
    tagline: settings.tagline,
    logoText: settings.logoText,
    logoImageUrl: settings.logoImageUrl,
    themePreset: settings.themePreset,
    accentColor: settings.accentColor,
    highlightColor: settings.highlightColor,
    cardRadiusStyle: settings.cardRadiusStyle,
    fontStyle: settings.fontStyle,
    currency: settings.currency,
    city: settings.city,
    address: settings.address,
    latitude: settings.latitude,
    longitude: settings.longitude,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    breakfastMode: settings.breakfastMode,
    buffetAvailable: settings.buffetAvailable,
    breakfastHours: settings.breakfastHours,
    breakfastLocation: settings.breakfastLocation,
    breakfastPrice: settings.breakfastPrice,
    preCheckoutStartHour: settings.preCheckoutStartHour,
    preCheckoutEndHour: settings.preCheckoutEndHour,
    slaMinutesThreshold: settings.slaMinutesThreshold,
    requirePinForPaidOrders: settings.requirePinForPaidOrders,
    externalReviewLink: settings.externalReviewLink,
    heroImageUrl: settings.heroImageUrl,
    galleryImages: settings.galleryImages,
  } as unknown as Json;
}
