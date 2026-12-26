/**
 * Live Supabase Staff Operations, Check-In/Out, Signed Media & CMS Service (Phase 2B)
 *
 * Strictly scoped by `hotel_id` and role permissions from `0002_rls_and_security_rpcs.sql`.
 */

import type {
  ActiveStaySessionSummary,
  AuditLogEntry,
  CityGuidePlace,
  DirectBooking,
  FaqItem,
  FeatureFlags,
  GuestRequest,
  HotelEvent,
  HotelSettings,
  MenuItem,
  RequestStatus,
  Room,
  RoomCategory,
  RoomStatus,
  UpsellOffer,
} from "../types/hotel";
import type {
  CheckinRoomSessionResult,
  CheckoutRoomSessionResult,
  Database,
  Json,
} from "../types/supabase";
import { getSupabaseClient } from "./supabaseClient.ts";
import {
  isUuidString,
  mapCityGuideRow,
  mapFaqRow,
  mapGuestRequestRow,
  mapHotelEventRow,
  mapMenuItemRow,
  mapRoomCategoryRow,
  mapUpsellItemRow,
} from "./supabaseGuestMappers.ts";
import {
  buildPublicSettingsPayload,
  getAllowedStaffFetchTables,
  mapAuditLogRow,
  mapDirectBookingRow,
  mapRoomRow,
  mapStaySessionRow,
  validateCheckInDates,
  type StaffAuthRole,
} from "./supabaseStaffHelpers.ts";

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return client;
}

export interface StaffOperationalData {
  rooms: Room[];
  requests: GuestRequest[];
  staySessions: ActiveStaySessionSummary[];
  bookings: DirectBooking[];
  privateWifi: { wifiSsid: string; wifiPassword: string } | null;
  auditLogs: AuditLogEntry[];
}

export async function fetchStaffOperationalData(
  hotelId: string,
  role: StaffAuthRole
): Promise<StaffOperationalData> {
  const client = requireClient();
  const plan = getAllowedStaffFetchTables(role);

  const [
    roomsRes,
    requestsRes,
    staySessionsRes,
    bookingsRes,
    privateConfigRes,
    auditLogsRes,
  ] = await Promise.all([
    plan.rooms
      ? client
          .from("rooms")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("room_number", { ascending: true })
      : Promise.resolve({ data: [], error: null }),
    plan.guestRequests
      ? client
          .from("guest_requests")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("created_at", { ascending: false })
          .limit(250)
      : Promise.resolve({ data: [], error: null }),
    plan.staySessions
      ? client
          .from("stay_sessions")
          .select("*")
          .eq("hotel_id", hotelId)
          .eq("is_active", true)
      : Promise.resolve({ data: [], error: null }),
    plan.directBookings
      ? client
          .from("direct_bookings")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [], error: null }),
    plan.privateConfig
      ? client
          .from("hotel_private_config")
          .select("wifi_ssid, wifi_password")
          .eq("hotel_id", hotelId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    plan.auditLogs
      ? client
          .from("audit_logs")
          .select("*")
          .eq("hotel_id", hotelId)
          .order("created_at", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const firstError =
    roomsRes.error ||
    requestsRes.error ||
    staySessionsRes.error ||
    bookingsRes.error ||
    privateConfigRes.error ||
    auditLogsRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  return {
    rooms: (roomsRes.data ?? []).map(mapRoomRow),
    requests: (requestsRes.data ?? []).map(mapGuestRequestRow),
    staySessions: (staySessionsRes.data ?? []).map(mapStaySessionRow),
    bookings: (bookingsRes.data ?? []).map(mapDirectBookingRow),
    privateWifi: privateConfigRes.data
      ? {
          wifiSsid: privateConfigRes.data.wifi_ssid ?? "",
          wifiPassword: privateConfigRes.data.wifi_password ?? "",
        }
      : null,
    auditLogs: (auditLogsRes.data ?? []).map(mapAuditLogRow),
  };
}

export async function updateGuestRequestRemote(
  hotelId: string,
  requestId: string,
  patch: {
    status?: RequestStatus;
    translatedText?: string;
    acceptedAt?: string;
    completedAt?: string;
  }
): Promise<GuestRequest> {
  const client = requireClient();
  const payload: Database["public"]["Tables"]["guest_requests"]["Update"] = {};

  if (patch.status !== undefined) payload.status = patch.status;
  if (patch.translatedText !== undefined) {
    payload.translated_text = patch.translatedText;
  }
  if (patch.acceptedAt !== undefined) payload.accepted_at = patch.acceptedAt;
  if (patch.completedAt !== undefined) payload.completed_at = patch.completedAt;

  const { data, error } = await client
    .from("guest_requests")
    .update(payload)
    .eq("hotel_id", hotelId)
    .eq("id", requestId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "REQUEST_UPDATE_FAILED");
  }

  return mapGuestRequestRow(data);
}

// Short-lived in-memory cache for signed maintenance photo URLs (45 min TTL < 60 min expiry)
const SIGNED_URL_CACHE_TTL_MS = 45 * 60 * 1000;
const signedPhotoUrlCache = new Map<string, { url: string; expiresAt: number }>();

export function clearSignedPhotoUrlCache(): void {
  signedPhotoUrlCache.clear();
}

export async function createSignedMaintenancePhotoUrl(
  photoPath: string
): Promise<string> {
  const trimmed = photoPath.trim();
  if (!trimmed) {
    throw new Error("INVALID_PHOTO_PATH");
  }

  const cached = signedPhotoUrlCache.get(trimmed);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.url;
  }

  const client = requireClient();
  const { data, error } = await client.storage
    .from("maintenance-photos")
    .createSignedUrl(trimmed, 3600);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "SIGNED_URL_FAILED");
  }

  signedPhotoUrlCache.set(trimmed, {
    url: data.signedUrl,
    expiresAt: Date.now() + SIGNED_URL_CACHE_TTL_MS,
  });

  return data.signedUrl;
}

export async function checkinRoomSessionRemote(
  hotelId: string,
  roomId: string,
  guestName: string,
  checkInDate: string,
  checkOutDate: string
): Promise<CheckinRoomSessionResult> {
  const dateCheck = validateCheckInDates(checkInDate, checkOutDate);
  if (!dateCheck.valid) {
    throw new Error(
      dateCheck.errorCode === "invalid_order"
        ? "INVALID_DATES: check_out_date must be after check_in_date"
        : "INVALID_DATES: valid check-in and check-out dates are required"
    );
  }

  const cleanedGuest = guestName.trim();
  if (!cleanedGuest) {
    throw new Error("GUEST_NAME_REQUIRED");
  }

  const client = requireClient();
  const { data, error } = await client.rpc("checkin_room_session", {
    p_hotel_id: hotelId,
    p_room_id: roomId,
    p_guest_name: cleanedGuest,
    p_check_in_date: checkInDate.trim(),
    p_check_out_date: checkOutDate.trim(),
  });

  if (error || !data || typeof data !== "object") {
    throw new Error(error?.message || "CHECKIN_FAILED");
  }

  const rec = data as Record<string, unknown>;
  return {
    stay_session_id: String(rec.stay_session_id ?? ""),
    room_id: String(rec.room_id ?? roomId),
    room_number: String(rec.room_number ?? ""),
    pin: String(rec.pin ?? ""),
    stay_token: String(rec.stay_token ?? ""),
    expires_at: String(rec.expires_at ?? ""),
  };
}

export async function checkoutRoomSessionRemote(
  hotelId: string,
  roomId: string
): Promise<CheckoutRoomSessionResult> {
  const client = requireClient();
  const { data, error } = await client.rpc("checkout_room_session", {
    p_hotel_id: hotelId,
    p_room_id: roomId,
  });

  if (error || !data || typeof data !== "object") {
    throw new Error(error?.message || "CHECKOUT_FAILED");
  }

  const rec = data as Record<string, unknown>;
  return {
    room_id: String(rec.room_id ?? roomId),
    room_number: String(rec.room_number ?? ""),
    status: (rec.status as RoomStatus) ?? "needs_cleaning",
    revoked_sessions: Number(rec.revoked_sessions ?? 0),
  };
}

export async function updateRoomStatusRemote(
  hotelId: string,
  roomId: string,
  status: RoomStatus,
  notes?: string
): Promise<Room> {
  const client = requireClient();
  const patch: Database["public"]["Tables"]["rooms"]["Update"] = {
    status,
    dnd_enabled: status === "do_not_disturb",
  };
  if (notes !== undefined) {
    patch.notes = notes;
  }

  const { data, error } = await client
    .from("rooms")
    .update(patch)
    .eq("hotel_id", hotelId)
    .eq("id", roomId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "ROOM_UPDATE_FAILED");
  }

  return mapRoomRow(data);
}

export async function updateHotelPublicSettingsRemote(
  hotelId: string,
  settings: HotelSettings
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("hotels")
    .update({
      name: settings.hotelName as unknown as Json,
      public_settings: buildPublicSettingsPayload(settings),
    })
    .eq("id", hotelId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateHotelFeatureFlagsRemote(
  hotelId: string,
  flags: FeatureFlags
): Promise<void> {
  const client = requireClient();
  const { error } = await client
    .from("hotels")
    .update({
      feature_flags: flags as unknown as Json,
    })
    .eq("id", hotelId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateHotelPrivateWifiRemote(
  hotelId: string,
  wifiSsid: string,
  wifiPassword: string,
  role: StaffAuthRole
): Promise<void> {
  const client = requireClient();
  if (role === "manager" || role === "super_admin") {
    const { error } = await client.from("hotel_private_config").upsert(
      {
        hotel_id: hotelId,
        wifi_ssid: wifiSsid,
        wifi_password: wifiPassword,
      },
      { onConflict: "hotel_id" }
    );
    if (error) throw new Error(error.message);
    return;
  }

  // Reception has UPDATE-only RLS on hotel_private_config (no INSERT)
  const { error } = await client
    .from("hotel_private_config")
    .update({
      wifi_ssid: wifiSsid,
      wifi_password: wifiPassword,
    })
    .eq("hotel_id", hotelId);

  if (error) throw new Error(error.message);
}

export async function upsertMenuItemRemote(
  hotelId: string,
  item: MenuItem
): Promise<MenuItem> {
  const client = requireClient();
  const payload = {
    category: item.category,
    name: item.name as unknown as Json,
    description: item.description as unknown as Json,
    price: Math.max(0, Number(item.price) || 0),
    prep_minutes: Math.max(1, Math.round(item.prepMinutes || 15)),
    dietary_tags: item.dietaryTags as unknown as Json,
    image_url: item.imageUrl,
    available: Boolean(item.available),
  };

  const { data, error } = isUuidString(item.id)
    ? await client
        .from("menu_items")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", item.id)
        .select("*")
        .single()
    : await client
        .from("menu_items")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "MENU_UPSERT_FAILED");
  }

  return mapMenuItemRow(data);
}

export async function deleteMenuItemRemote(
  hotelId: string,
  id: string
): Promise<void> {
  if (!isUuidString(id)) return;
  const client = requireClient();
  const { error } = await client
    .from("menu_items")
    .delete()
    .eq("hotel_id", hotelId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function upsertUpsellRemote(
  hotelId: string,
  offer: UpsellOffer
): Promise<UpsellOffer> {
  const client = requireClient();
  const payload = {
    category: offer.category,
    title: offer.title as unknown as Json,
    description: offer.description as unknown as Json,
    price: Math.max(0, Number(offer.price) || 0),
    original_price: offer.originalPrice ?? null,
    badge: offer.badge ? (offer.badge as unknown as Json) : null,
    image_url: offer.imageUrl ?? null,
    available: Boolean(offer.available),
    requires_approval: Boolean(offer.requiresApproval),
  };

  const { data, error } = isUuidString(offer.id)
    ? await client
        .from("upsell_items")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", offer.id)
        .select("*")
        .single()
    : await client
        .from("upsell_items")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "UPSELL_UPSERT_FAILED");
  }

  return mapUpsellItemRow(data);
}

export async function upsertHotelEventRemote(
  hotelId: string,
  ev: HotelEvent
): Promise<HotelEvent> {
  const client = requireClient();
  const payload = {
    title: ev.title as unknown as Json,
    time_label: ev.timeLabel,
    location: ev.location as unknown as Json,
    description: ev.description as unknown as Json,
    day_tag: ev.dayTag as unknown as Json,
    is_active: true,
  };

  const { data, error } = isUuidString(ev.id)
    ? await client
        .from("hotel_events")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", ev.id)
        .select("*")
        .single()
    : await client
        .from("hotel_events")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "EVENT_UPSERT_FAILED");
  }

  return mapHotelEventRow(data);
}

export async function deleteHotelEventRemote(
  hotelId: string,
  id: string
): Promise<void> {
  if (!isUuidString(id)) return;
  const client = requireClient();
  const { error } = await client
    .from("hotel_events")
    .delete()
    .eq("hotel_id", hotelId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function upsertCityPlaceRemote(
  hotelId: string,
  place: CityGuidePlace
): Promise<CityGuidePlace> {
  const client = requireClient();
  const payload = {
    category: place.category,
    name: place.name as unknown as Json,
    description: place.description as unknown as Json,
    distance_label: place.distanceLabel,
    rating: Number(place.rating) || 4.5,
    map_query: place.mapQuery,
    is_featured_partner: Boolean(place.isFeaturedPartner),
    is_active: true,
  };

  const { data, error } = isUuidString(place.id)
    ? await client
        .from("city_guide_places")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", place.id)
        .select("*")
        .single()
    : await client
        .from("city_guide_places")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "CITY_PLACE_UPSERT_FAILED");
  }

  return mapCityGuideRow(data);
}

export async function deleteCityPlaceRemote(
  hotelId: string,
  id: string
): Promise<void> {
  if (!isUuidString(id)) return;
  const client = requireClient();
  const { error } = await client
    .from("city_guide_places")
    .delete()
    .eq("hotel_id", hotelId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function upsertFaqRemote(
  hotelId: string,
  faq: FaqItem
): Promise<FaqItem> {
  const client = requireClient();
  const payload = {
    question: faq.question as unknown as Json,
    answer: faq.answer as unknown as Json,
    is_active: true,
  };

  const { data, error } = isUuidString(faq.id)
    ? await client
        .from("faq_items")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", faq.id)
        .select("*")
        .single()
    : await client
        .from("faq_items")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "FAQ_UPSERT_FAILED");
  }

  return mapFaqRow(data);
}

export async function deleteFaqRemote(
  hotelId: string,
  id: string
): Promise<void> {
  if (!isUuidString(id)) return;
  const client = requireClient();
  const { error } = await client
    .from("faq_items")
    .delete()
    .eq("hotel_id", hotelId)
    .eq("id", id);
  if (error) throw new Error(error.message);
}

export async function upsertRoomCategoryRemote(
  hotelId: string,
  category: RoomCategory
): Promise<RoomCategory> {
  const client = requireClient();
  const payload = {
    slug: category.slug,
    name: category.name as unknown as Json,
    description: category.description as unknown as Json,
    bed_type: category.bedType as unknown as Json,
    capacity: Math.max(1, Math.round(category.capacity || 2)),
    size_sqm: Math.max(1, Math.round(category.sizeSqm || 32)),
    nightly_rate: Math.max(0, Number(category.nightlyRate) || 0),
    amenities: category.amenities as unknown as Json,
    image_url: category.imageUrl,
    panorama_title: category.panoramaTitle as unknown as Json,
    panorama_preset: category.panoramaPreset,
  };

  const { data, error } = isUuidString(category.id)
    ? await client
        .from("room_categories")
        .update(payload)
        .eq("hotel_id", hotelId)
        .eq("id", category.id)
        .select("*")
        .single()
    : await client
        .from("room_categories")
        .insert({ ...payload, hotel_id: hotelId })
        .select("*")
        .single();

  if (error || !data) {
    throw new Error(error?.message || "ROOM_CATEGORY_UPSERT_FAILED");
  }

  return mapRoomCategoryRow(data);
}

export async function updateDirectBookingRemote(
  hotelId: string,
  bookingId: string,
  patch: {
    bookingStatus?: DirectBooking["bookingStatus"];
    paymentStatus?: DirectBooking["paymentStatus"];
  }
): Promise<DirectBooking> {
  const client = requireClient();
  const payload: Database["public"]["Tables"]["direct_bookings"]["Update"] = {};
  if (patch.bookingStatus !== undefined) {
    payload.booking_status = patch.bookingStatus;
  }
  if (patch.paymentStatus !== undefined) {
    payload.payment_status = patch.paymentStatus;
  }

  const { data, error } = await client
    .from("direct_bookings")
    .update(payload)
    .eq("hotel_id", hotelId)
    .eq("id", bookingId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "BOOKING_UPDATE_FAILED");
  }

  return mapDirectBookingRow(data);
}
