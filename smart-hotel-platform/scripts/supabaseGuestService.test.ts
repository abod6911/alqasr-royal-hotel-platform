import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildStayTokenStorageKey,
  clearStoredStayToken,
  generateIdempotencyKey,
  getStoredStayToken,
  parseAndStripStayTokenFromHref,
  setStoredStayToken,
  type MinimalStorage,
} from "../src/services/guestSessionStorage.ts";
import {
  classifySupabaseGuestError,
  createEmptySupabaseShellState,
  isUuidString,
  mapGuestRequestRow,
  mapGuestSessionPayload,
  mapHotelRowToPublicState,
  mapMenuItemRow,
} from "../src/services/supabaseGuestMappers.ts";
import { isSupabaseConfigured } from "../src/services/supabaseClient.ts";

function createMemoryStorage(): MinimalStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe("Guest stay token storage & URL stripping", () => {
  it("isolates stay tokens by normalized (hotelSlug, roomNumber)", () => {
    const storage = createMemoryStorage();
    const tokenA = "a".repeat(64);
    const tokenB = "b".repeat(64);

    assert.equal(
      buildStayTokenStorageKey("Vela-Royal-Suites", "204"),
      "smart_hotel_stay_token:vela-royal-suites:204"
    );

    setStoredStayToken("Vela-Royal-Suites", "204", tokenA, storage);
    setStoredStayToken("other-hotel", "204", tokenB, storage);
    setStoredStayToken("vela-royal-suites", "305", "c".repeat(64), storage);

    assert.equal(getStoredStayToken("vela-royal-suites", "204", storage), tokenA);
    assert.equal(getStoredStayToken("other-hotel", "204", storage), tokenB);
    assert.equal(getStoredStayToken("vela-royal-suites", "305", storage), "c".repeat(64));

    clearStoredStayToken("vela-royal-suites", "204", storage);
    assert.equal(getStoredStayToken("vela-royal-suites", "204", storage), null);
    assert.equal(getStoredStayToken("other-hotel", "204", storage), tokenB);
  });

  it("rejects short malformed tokens", () => {
    const storage = createMemoryStorage();
    setStoredStayToken("vela-royal-suites", "204", "short", storage);
    assert.equal(getStoredStayToken("vela-royal-suites", "204", storage), null);
  });

  it("extracts ?token= and ?t= while preserving unrelated query params and hash", () => {
    const token = "f".repeat(48);

    const r1 = parseAndStripStayTokenFromHref(
      `https://hotel.example/room/204/dining?lang=en&token=${token}&ref=qr#menu`
    );
    assert.equal(r1.token, token);
    assert.equal(r1.cleanedUrl, "/room/204/dining?lang=en&ref=qr#menu");

    const r2 = parseAndStripStayTokenFromHref(
      `https://hotel.example/room/204?t=${token}`
    );
    assert.equal(r2.token, token);
    assert.equal(r2.cleanedUrl, "/room/204");

    const r3 = parseAndStripStayTokenFromHref(
      "https://hotel.example/room/204?lang=ar"
    );
    assert.equal(r3.token, null);
    assert.equal(r3.cleanedUrl, null);
  });

  it("generates unique collision-resistant idempotency keys", () => {
    const k1 = generateIdempotencyKey("dining");
    const k2 = generateIdempotencyKey("dining");
    assert.match(k1, /^dining-.+/);
    assert.notEqual(k1, k2);
  });
});

describe("Supabase row-to-domain mappers", () => {
  it("keeps Supabase shell free of fake demo rooms, requests, or passcodes", () => {
    const shell = createEmptySupabaseShellState();
    assert.equal(shell.rooms.length, 0);
    assert.equal(shell.requests.length, 0);
    assert.equal(shell.settings.wifiPassword, "");
    assert.equal(shell.settings.superAdminPasscode, "");
    assert.equal(shell.featureFlags.enableDemoBar, false);
  });

  it("maps hotels row without leaking Wi-Fi or enabling demo bar", () => {
    const mapped = mapHotelRowToPublicState({
      id: "11111111-1111-4111-8111-111111111111",
      slug: "vela-royal-suites",
      name: { ar: "أجنحة فيلا", en: "Vela Royal Suites" },
      public_settings: {
        logoText: "VELA",
        currency: "SAR",
        wifiPassword: "SHOULD_BE_IGNORED",
        breakfastMode: "paid_buffet",
        breakfastPrice: 120,
        buffetAvailable: true,
      },
      feature_flags: {
        enablePublicBookingWebsite: true,
        enableUpsellsModule: true,
        enableDemoBar: true,
      },
      is_active: true,
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
    });

    assert.equal(mapped.hotelSlug, "vela-royal-suites");
    assert.equal(mapped.settings.logoText, "VELA");
    assert.equal(mapped.settings.wifiPassword, "");
    assert.equal(mapped.settings.breakfastMode, "paid_buffet");
    assert.equal(mapped.settings.breakfastPrice, 120);
    assert.equal(mapped.featureFlags.enablePublicBookingWebsite, true);
    assert.equal(mapped.featureFlags.enableDemoBar, false);
  });

  it("maps menu_items and guest_requests rows cleanly", () => {
    const item = mapMenuItemRow({
      id: "33333333-3333-4333-8333-000000000001",
      hotel_id: "11111111-1111-4111-8111-111111111111",
      category: "breakfast",
      name: { ar: "قهوة عربية", en: "Arabic Coffee" },
      description: { ar: "مع التمر", en: "Served with dates" },
      price: 45,
      prep_minutes: 12,
      dietary_tags: ["Signature"],
      image_url: "https://example.com/coffee.jpg",
      image_path: null,
      available: true,
      sort_order: 1,
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
    });
    assert.equal(item.price, 45);
    assert.equal(item.prepMinutes, 12);
    assert.equal(item.available, true);

    const req = mapGuestRequestRow({
      id: "44444444-4444-4444-8444-000000000001",
      hotel_id: "11111111-1111-4111-8111-111111111111",
      room_id: "55555555-5555-4555-8555-000000000001",
      room_number: "204",
      stay_session_id: "66666666-6666-4666-8666-000000000001",
      kind: "maintenance",
      department: "maintenance",
      status: "in_progress",
      title: { ar: "صيانة التكييف", en: "AC Repair" },
      original_lang: "ar",
      original_text: "التكييف لا يبرد",
      translated_lang: "en",
      translated_text: "AC is not cooling",
      items: null,
      maintenance_category: "ac",
      photo_path: "hotel/maintenance/session/img.jpg",
      upsell_offer_id: null,
      upsell_category: null,
      amount: null,
      idempotency_key: "maint-1",
      accepted_at: "2026-12-26T01:00:00Z",
      completed_at: null,
      created_at: "2026-12-26T00:55:00Z",
      updated_at: "2026-12-26T01:00:00Z",
    });
    assert.equal(req.roomNumber, "204");
    assert.equal(req.maintenanceCategory, "ac");
    assert.equal(req.photoDataUrl, undefined);
    assert.equal(req.acceptedAt, "2026-12-26T01:00:00Z");
  });

  it("maps guest stay session payload with DND override and empty pinCode", () => {
    const hydrated = mapGuestSessionPayload({
      stay_session_id: "66666666-6666-4666-8666-000000000001",
      stay_token: "e".repeat(64),
      hotel_id: "11111111-1111-4111-8111-111111111111",
      guest_name: "Tariq",
      check_in_date: "2026-12-25",
      check_out_date: "2026-12-28",
      expires_at: "2026-12-28T14:00:00Z",
      room: {
        id: "55555555-5555-4555-8555-000000000001",
        room_number: "204",
        floor: 2,
        category_id: "22222222-2222-4222-8222-000000000001",
        status: "occupied",
        dnd_enabled: true,
      },
      wifi_ssid: "VelaRoyal_Guest_5G",
      wifi_password: "secret-wifi-password",
      requests: [],
    });

    assert.equal(hydrated.room.roomNumber, "204");
    assert.equal(hydrated.room.status, "do_not_disturb");
    assert.equal(hydrated.room.pinCode, "");
    assert.equal(hydrated.wifiSsid, "VelaRoyal_Guest_5G");
    assert.equal(hydrated.wifiPassword, "secret-wifi-password");
  });

  it("validates UUID strings for RPC parameters", () => {
    assert.equal(isUuidString("11111111-1111-4111-8111-111111111111"), true);
    assert.equal(isUuidString("up-late-checkout"), false);
    assert.equal(isUuidString(undefined), false);
  });
});

describe("Supabase guest error classification & dual-mode guard", () => {
  it("classifies lockout, wrong PIN attempts, expired sessions, rate limit, and upload errors", () => {
    assert.equal(
      classifySupabaseGuestError(new Error("PIN_LOCKED: Too many failed attempts")).code,
      "pin_locked"
    );

    const wrongPin = classifySupabaseGuestError(
      new Error("INVALID_PIN: 3 attempts remaining")
    );
    assert.equal(wrongPin.code, "invalid_pin");
    assert.equal(wrongPin.remainingAttempts, 3);

    assert.equal(
      classifySupabaseGuestError(new Error("NO_ACTIVE_STAY_SESSION")).code,
      "no_active_session"
    );
    assert.equal(
      classifySupabaseGuestError(new Error("STAY_SESSION_UNAUTHORIZED_OR_EXPIRED")).code,
      "session_expired"
    );
    assert.equal(
      classifySupabaseGuestError(new Error("RATE_LIMIT: max 3 requests per 60s")).code,
      "rate_limit"
    );
    assert.equal(
      classifySupabaseGuestError(new Error("File exceeds 5 MB limit")).code,
      "upload_too_large"
    );
    assert.equal(
      classifySupabaseGuestError(new Error("BOOKING_DISABLED: disabled")).code,
      "booking_disabled"
    );
    assert.equal(
      classifySupabaseGuestError(new Error("Failed to fetch")).code,
      "network"
    );
  });

  it("keeps local demo mode active when Supabase env vars are unset", () => {
    assert.equal(isSupabaseConfigured(), false);
  });
});
