import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { buildWifiQrPayload, escapeWifiField } from "../src/utils/wifi.ts";
import {
  buildIosWifiProfile,
  constantTimeEqual,
  isValidHexColor,
  sanitizePlainText,
  sanitizeSafeUrl,
  sha256Hex,
  verifyPasscodeHash,
} from "../src/services/securityService.ts";
import {
  calculateDistanceToMakkahKm,
  calculateQiblaBearing,
  computeAstronomicalPrayerTimes,
  getNextPrayer,
} from "../src/utils/prayerQibla.ts";
import { translateSynchronously } from "../src/services/translationService.ts";
import { isRequestVisibleToRole } from "../src/config/staffRoles.ts";
import type { GuestRequest } from "../src/types/hotel.ts";

describe("Wi-Fi QR utilities", () => {
  it("escapes special characters per ZXing Wi-Fi QR spec", () => {
    assert.equal(escapeWifiField('My;Net:Name,\\"1"'), 'My\\;Net\\:Name\\,\\\\\\"1\\"');
  });

  it("builds WPA payload with escaped SSID and password", () => {
    const payload = buildWifiQrPayload("Hotel;VIP", "Pass:12,34\\x");
    assert.equal(payload, "WIFI:T:WPA;S:Hotel\\;VIP;P:Pass\\:12\\,34\\\\x;;");
  });

  it("uses nopass when password is empty", () => {
    assert.equal(buildWifiQrPayload("OpenLobby", ""), "WIFI:T:nopass;S:OpenLobby;;");
  });
});

describe("Security service", () => {
  it("sanitizes plain text by stripping scripts, HTML, control chars, and enforcing maxLen", () => {
    const dirty = "  <script>alert(1)</script><b>Hello</b>\u0007 World!  ";
    assert.equal(sanitizePlainText(dirty), "Hello World!");
    assert.equal(sanitizePlainText("abcdefghij", 5), "abcde");
  });

  it("allows only http/https URLs and blocks javascript/data schemes", () => {
    assert.equal(sanitizeSafeUrl("https://maps.google.com/?q=hotel"), "https://maps.google.com/?q=hotel");
    assert.equal(sanitizeSafeUrl("http://example.com"), "http://example.com/");
    assert.equal(sanitizeSafeUrl("javascript:alert(1)"), "");
    assert.equal(sanitizeSafeUrl("data:text/html,<script>alert(1)</script>"), "");
    assert.equal(sanitizeSafeUrl("not-a-url"), "");
  });

  it("validates hex colors strictly", () => {
    assert.equal(isValidHexColor("#FFF"), true);
    assert.equal(isValidHexColor("#D4AF37"), true);
    assert.equal(isValidHexColor("#GGGGGG"), false);
    assert.equal(isValidHexColor("red"), false);
  });

  it("escapes XML entities in iOS Wi-Fi profile", () => {
    const xml = buildIosWifiProfile('Vela & "Suites"', "P@ss<1>&2", "Hotel <One>");
    assert.ok(xml.includes("Vela &amp; &quot;Suites&quot;"));
    assert.ok(xml.includes("P@ss&lt;1&gt;&amp;2"));
    assert.ok(xml.includes("Hotel &lt;One&gt;"));
    assert.ok(!xml.includes("P@ss<1>"));
  });

  it("hashes and verifies passcodes with SHA-256 and constant-time equality", async () => {
    const hash = await sha256Hex("1234");
    assert.equal(hash.length, 64);
    assert.equal(await verifyPasscodeHash("1234", hash), true);
    assert.equal(await verifyPasscodeHash("9999", hash), false);
    assert.equal(constantTimeEqual("abc", "abc"), true);
    assert.equal(constantTimeEqual("abc", "abd"), false);
    assert.equal(constantTimeEqual("abc", "ab"), false);
  });
});

describe("Prayer times & Qibla calculation", () => {
  it("calculates Riyadh Qibla bearing and distance accurately", () => {
    const bearing = calculateQiblaBearing(24.6776, 46.6253);
    const distKm = calculateDistanceToMakkahKm(24.6776, 46.6253);
    assert.ok(bearing >= 242 && bearing <= 248, `Expected bearing 242-248, got ${bearing}`);
    assert.ok(distKm >= 780 && distKm <= 830, `Expected distance 780-830 km, got ${distKm}`);
  });

  it("computes 5 valid HH:MM astronomical prayer times", () => {
    const schedule = computeAstronomicalPrayerTimes(24.6776, 46.6253, new Date("2026-12-26T12:00:00Z"));
    const timeRegex = /^\d{2}:\d{2}$/;
    assert.match(schedule.fajr, timeRegex);
    assert.match(schedule.dhuhr, timeRegex);
    assert.match(schedule.asr, timeRegex);
    assert.match(schedule.maghrib, timeRegex);
    assert.match(schedule.isha, timeRegex);
  });

  it("handles valid and malformed schedules in getNextPrayer without NaN", () => {
    const valid = getNextPrayer({
      fajr: "05:10",
      dhuhr: "12:00",
      asr: "15:15",
      maghrib: "17:30",
      isha: "19:00",
      source: "astronomical_local",
      dateLabel: "2026-12-26",
    });
    assert.match(valid.countdown, /^\d{2}:\d{2}:\d{2}$/);
    assert.ok(!valid.countdown.includes("NaN"));

    const malformed = getNextPrayer({
      fajr: "bad",
      dhuhr: "--:--",
      asr: "",
      maghrib: "xx:yy",
      isha: "99:zz",
      source: "astronomical_local",
      dateLabel: "2026-12-26",
    });
    assert.match(malformed.countdown, /^\d{2}:\d{2}:\d{2}$/);
    assert.ok(!malformed.countdown.includes("NaN"));
  });
});

describe("Translation bridge", () => {
  it("translates exact phrases across AR, EN, FR, TR", () => {
    assert.equal(translateSynchronously("مناشف نظيفة", "ar", "en").translatedText, "Fresh Towels");
    assert.equal(translateSynchronously("Fresh Towels", "en", "ar").translatedText, "مناشف نظيفة");
    assert.equal(translateSynchronously("Oreillers supplémentaires", "fr", "ar").translatedText, "وسائد إضافية");
    assert.equal(translateSynchronously("İçme Suyu", "tr", "en").translatedText, "Drinking Water");
  });

  it("applies glossary replacement for mixed guest notes", () => {
    const res = translateSynchronously("Please send cold water no ice", "en", "ar");
    assert.ok(res.translatedText.includes("مياه شرب"));
    assert.ok(res.translatedText.includes("بدون ثلج"));
  });
});

describe("RBAC department request visibility", () => {
  const baseReq: GuestRequest = {
    id: "r1",
    roomNumber: "204",
    kind: "room_service",
    department: "kitchen",
    status: "received",
    title: { ar: "طلب طعام", en: "Room Service Order" },
    originalLang: "ar",
    originalText: "قهوة",
    translatedLang: "en",
    translatedText: "Coffee",
    createdAt: new Date().toISOString(),
  };

  const buffetReq: GuestRequest = {
    ...baseReq,
    id: "r2",
    title: { ar: "حجز طاولة في البوفيه", en: "Buffet Table Booking (2)" },
    status: "ready_for_delivery",
  };

  const readyKitchenOrder: GuestRequest = {
    ...baseReq,
    id: "r3",
    status: "ready_for_delivery",
  };

  const directRoomService: GuestRequest = {
    ...baseReq,
    id: "r4",
    kind: "quick_request",
    department: "room_service",
    status: "received",
  };

  const maintReq: GuestRequest = {
    ...baseReq,
    id: "r5",
    kind: "maintenance",
    department: "maintenance",
  };

  const housekeepingReq: GuestRequest = {
    ...baseReq,
    id: "r6",
    kind: "quick_request",
    department: "housekeeping",
  };

  it("scopes kitchen strictly to kitchen requests", () => {
    assert.equal(isRequestVisibleToRole(baseReq, "kitchen"), true);
    assert.equal(isRequestVisibleToRole(directRoomService, "kitchen"), false);
    assert.equal(isRequestVisibleToRole(maintReq, "kitchen"), false);
    assert.equal(isRequestVisibleToRole(housekeepingReq, "kitchen"), false);
  });

  it("scopes housekeeping strictly away from kitchen and maintenance", () => {
    assert.equal(isRequestVisibleToRole(housekeepingReq, "housekeeping"), true);
    assert.equal(isRequestVisibleToRole(baseReq, "housekeeping"), false);
    assert.equal(isRequestVisibleToRole(maintReq, "housekeeping"), false);
  });

  it("shows room_service direct requests and kitchen handoffs, excluding dine-in buffet bookings", () => {
    assert.equal(isRequestVisibleToRole(directRoomService, "room_service"), true);
    assert.equal(isRequestVisibleToRole(readyKitchenOrder, "room_service"), true);
    assert.equal(isRequestVisibleToRole(baseReq, "room_service"), false);
    assert.equal(isRequestVisibleToRole(buffetReq, "room_service"), false);
  });

  it("gives manager visibility into all departments", () => {
    for (const r of [baseReq, buffetReq, readyKitchenOrder, directRoomService, maintReq, housekeepingReq]) {
      assert.equal(isRequestVisibleToRole(r, "manager"), true);
    }
  });
});
