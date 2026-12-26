/**
 * Live Supabase Guest Service (Phase 2A)
 *
 * Strictly used when `isSupabaseConfigured() === true`.
 * NEVER silently falls back to `seedData` if a remote query or RPC fails.
 */

import type {
  GuestRequest,
  LanguageCode,
  LocalizedText,
  OrderCartLine,
  RequestDepartment,
  RequestKind,
  RoomStatus,
  UpsellCategory,
} from "../types/hotel";
import type {
  CreateDirectBookingResult,
  Database,
  GuestStaySessionPayload,
  Json,
  MaintenanceUploadUrlResponse,
} from "../types/supabase";
import { getSupabaseClient, getSupabaseConfig } from "./supabaseClient.ts";
import {
  isUuidString,
  mapCityGuideRow,
  mapFaqRow,
  mapGuestRequestRow,
  mapGuestSessionPayload,
  mapHotelEventRow,
  mapHotelRowToPublicState,
  mapMenuItemRow,
  mapRoomCategoryRow,
  mapUpsellItemRow,
  type HydratedGuestSession,
  type PublicHotelCatalog,
} from "./supabaseGuestMappers.ts";

export const MAX_MAINTENANCE_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_UPLOAD_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return client;
}

export async function fetchPublicHotelCatalog(
  hotelSlug: string
): Promise<PublicHotelCatalog> {
  const client = requireClient();
  const normalizedSlug = hotelSlug.trim().toLowerCase();

  const { data: hotelRow, error: hotelError } = await client
    .from("hotels")
    .select("*")
    .eq("slug", normalizedSlug)
    .eq("is_active", true)
    .single();

  if (hotelError || !hotelRow) {
    throw new Error(hotelError?.message || "HOTEL_NOT_FOUND");
  }

  const hotelMeta = mapHotelRowToPublicState(hotelRow);
  const hotelId = hotelMeta.hotelId;

  const [
    categoriesRes,
    menuRes,
    upsellsRes,
    eventsRes,
    cityGuideRes,
    faqsRes,
  ] = await Promise.all([
    client
      .from("room_categories")
      .select("*")
      .eq("hotel_id", hotelId)
      .order("sort_order", { ascending: true }),
    client
      .from("menu_items")
      .select("*")
      .eq("hotel_id", hotelId)
      .order("sort_order", { ascending: true }),
    client
      .from("upsell_items")
      .select("*")
      .eq("hotel_id", hotelId)
      .order("sort_order", { ascending: true }),
    client
      .from("hotel_events")
      .select("*")
      .eq("hotel_id", hotelId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    client
      .from("city_guide_places")
      .select("*")
      .eq("hotel_id", hotelId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    client
      .from("faq_items")
      .select("*")
      .eq("hotel_id", hotelId)
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
  ]);

  const firstError =
    categoriesRes.error ||
    menuRes.error ||
    upsellsRes.error ||
    eventsRes.error ||
    cityGuideRes.error ||
    faqsRes.error;

  if (firstError) {
    throw new Error(firstError.message);
  }

  return {
    hotelId: hotelMeta.hotelId,
    hotelSlug: hotelMeta.hotelSlug,
    settings: hotelMeta.settings,
    featureFlags: hotelMeta.featureFlags,
    categories: (categoriesRes.data ?? []).map(mapRoomCategoryRow),
    menu: (menuRes.data ?? []).map(mapMenuItemRow),
    upsells: (upsellsRes.data ?? []).map(mapUpsellItemRow),
    events: (eventsRes.data ?? []).map(mapHotelEventRow),
    cityGuide: (cityGuideRes.data ?? []).map(mapCityGuideRow),
    faqs: (faqsRes.data ?? []).map(mapFaqRow),
  };
}

export async function verifyGuestStayPinRemote(
  hotelSlug: string,
  roomNumber: string,
  pin: string
): Promise<HydratedGuestSession> {
  const client = requireClient();
  const { data, error } = await client.rpc("verify_guest_stay_pin", {
    p_hotel_slug: hotelSlug.trim().toLowerCase(),
    p_room_number: roomNumber.trim(),
    p_pin: pin.trim(),
  });

  if (error || !data) {
    throw new Error(error?.message || "INVALID_PIN");
  }

  return mapGuestSessionPayload(data as unknown as GuestStaySessionPayload);
}

export async function getGuestPortalSessionRemote(
  hotelSlug: string,
  roomNumber: string,
  stayToken: string
): Promise<HydratedGuestSession> {
  const client = requireClient();
  const { data, error } = await client.rpc("get_guest_portal_session", {
    p_hotel_slug: hotelSlug.trim().toLowerCase(),
    p_room_number: roomNumber.trim(),
    p_stay_token: stayToken.trim(),
  });

  if (error || !data) {
    throw new Error(error?.message || "STAY_SESSION_UNAUTHORIZED_OR_EXPIRED");
  }

  return mapGuestSessionPayload(data as unknown as GuestStaySessionPayload);
}

export interface SubmitGuestRequestRemoteInput {
  hotelSlug: string;
  roomNumber: string;
  stayToken: string;
  kind: RequestKind;
  department: RequestDepartment;
  title: LocalizedText;
  originalText: string;
  originalLang: LanguageCode;
  translatedLang: "ar" | "en";
  translatedText: string;
  items?: OrderCartLine[];
  maintenanceCategory?: "ac" | "lighting" | "plumbing" | "tv_wifi" | "other";
  photoPath?: string;
  upsellOfferId?: string;
  upsellCategory?: UpsellCategory;
  amount?: number;
  idempotencyKey: string;
}

export async function submitGuestRequestRemote(
  input: SubmitGuestRequestRemoteInput
): Promise<GuestRequest> {
  const client = requireClient();
  const { data, error } = await client.rpc("submit_guest_request", {
    p_hotel_slug: input.hotelSlug.trim().toLowerCase(),
    p_room_number: input.roomNumber.trim(),
    p_stay_token: input.stayToken.trim(),
    p_kind: input.kind,
    p_department: input.department,
    p_title: input.title as unknown as Json,
    p_original_text: input.originalText,
    p_items: input.items ? (input.items as unknown as Json) : null,
    p_photo_path: input.photoPath ?? null,
    p_amount: input.amount ?? null,
    p_idempotency_key: input.idempotencyKey,
    p_original_lang: input.originalLang,
    p_translated_lang: input.translatedLang,
    p_translated_text: input.translatedText,
    p_maintenance_category: input.maintenanceCategory ?? null,
    p_upsell_offer_id: isUuidString(input.upsellOfferId)
      ? input.upsellOfferId
      : null,
    p_upsell_category: input.upsellCategory ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message || "REQUEST_SUBMIT_FAILED");
  }

  return mapGuestRequestRow(
    data as unknown as Database["public"]["Tables"]["guest_requests"]["Row"]
  );
}

export async function toggleGuestDndRemote(
  hotelSlug: string,
  roomNumber: string,
  stayToken: string,
  dnd: boolean
): Promise<{ status: RoomStatus; dndEnabled: boolean }> {
  const client = requireClient();
  const { data, error } = await client.rpc("toggle_guest_dnd", {
    p_hotel_slug: hotelSlug.trim().toLowerCase(),
    p_room_number: roomNumber.trim(),
    p_stay_token: stayToken.trim(),
    p_dnd: dnd,
  });

  if (error || !data || typeof data !== "object") {
    throw new Error(error?.message || "DND_TOGGLE_FAILED");
  }

  const record = data as Record<string, unknown>;
  return {
    status: (record.status as RoomStatus) ?? (dnd ? "do_not_disturb" : "occupied"),
    dndEnabled: Boolean(record.dnd_enabled),
  };
}

export interface UploadMaintenancePhotoInput {
  hotelSlug: string;
  roomNumber: string;
  stayToken: string;
  blob: Blob;
  contentType: string;
}

export async function uploadMaintenancePhotoRemote(
  input: UploadMaintenancePhotoInput
): Promise<string> {
  const client = requireClient();
  const config = getSupabaseConfig();
  const contentType = input.contentType.trim().toLowerCase();

  if (!ALLOWED_UPLOAD_TYPES.has(contentType)) {
    throw new Error("Unsupported image content type");
  }
  if (input.blob.size <= 0 || input.blob.size > MAX_MAINTENANCE_PHOTO_BYTES) {
    throw new Error("File exceeds 5 MB limit");
  }

  const baseUrl = config.url.replace(/\/+$/, "");
  const fnResponse = await fetch(
    `${baseUrl}/functions/v1/create-maintenance-upload-url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: config.anonKey,
      },
      body: JSON.stringify({
        hotelSlug: input.hotelSlug.trim().toLowerCase(),
        roomNumber: input.roomNumber.trim(),
        stayToken: input.stayToken.trim(),
        contentType,
        fileSizeBytes: input.blob.size,
      }),
    }
  );

  let payload: Partial<MaintenanceUploadUrlResponse> & { error?: string } = {};
  try {
    payload = (await fnResponse.json()) as Partial<MaintenanceUploadUrlResponse> & {
      error?: string;
    };
  } catch {
    payload = {};
  }

  if (!fnResponse.ok || !payload.path || !payload.token) {
    throw new Error(payload.error || "Unable to create signed upload URL");
  }

  const { error: uploadError } = await client.storage
    .from("maintenance-photos")
    .uploadToSignedUrl(payload.path, payload.token, input.blob, {
      contentType,
    });

  if (uploadError) {
    throw new Error(uploadError.message || "PHOTO_UPLOAD_FAILED");
  }

  return payload.path;
}

export interface CreateDirectBookingRemoteInput {
  hotelSlug: string;
  categoryId: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  checkInDate: string;
  checkOutDate: string;
  guestsCount: number;
  paymentProvider: "moyasar" | "hyperpay" | "tap" | "stripe" | "pay_at_hotel";
  promoCode?: string;
  policyAccepted: boolean;
  idempotencyKey: string;
}

export async function createDirectBookingRemote(
  input: CreateDirectBookingRemoteInput
): Promise<CreateDirectBookingResult> {
  const client = requireClient();
  const { data, error } = await client.rpc("create_direct_booking", {
    p_hotel_slug: input.hotelSlug.trim().toLowerCase(),
    p_category_id: input.categoryId,
    p_guest_name: input.guestName.trim(),
    p_guest_email: input.guestEmail.trim().toLowerCase(),
    p_guest_phone: input.guestPhone.trim(),
    p_check_in_date: input.checkInDate,
    p_check_out_date: input.checkOutDate,
    p_guests_count: input.guestsCount,
    p_payment_provider: input.paymentProvider,
    p_promo_code: input.promoCode?.trim() || null,
    p_policy_accepted: input.policyAccepted,
    p_idempotency_key: input.idempotencyKey,
  });

  if (error || !data || typeof data !== "object") {
    throw new Error(error?.message || "BOOKING_FAILED");
  }

  const rec = data as Record<string, unknown>;
  return {
    booking_id: String(rec.booking_id ?? ""),
    booking_ref: String(rec.booking_ref ?? ""),
    total_amount: Number(rec.total_amount ?? 0),
    booking_status: String(rec.booking_status ?? "pending"),
    payment_status: String(rec.payment_status ?? "pending_payment"),
  };
}
