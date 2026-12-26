import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  buildPublicSettingsPayload,
  buildWelcomeSlipUrl,
  canRoleAccessPortal,
  getAllowedStaffFetchTables,
  getDefaultPortalRouteForRole,
  isRenderablePhotoDataUrl,
  mapRoomRow,
  validateCheckInDates,
  type PortalTarget,
  type StaffAuthRole,
} from "../src/services/supabaseStaffHelpers.ts";

const ALL_ROLES: StaffAuthRole[] = [
  "super_admin",
  "manager",
  "reception",
  "kitchen",
  "room_service",
  "housekeeping",
  "maintenance",
];

describe("Staff RBAC & portal authorization", () => {
  it("grants super_admin access to every portal including /super-admin", () => {
    for (const target of ALL_ROLES) {
      assert.equal(canRoleAccessPortal("super_admin", target), true);
    }
    assert.equal(getDefaultPortalRouteForRole("super_admin"), "/super-admin");
  });

  it("grants manager access to all hotel department portals but NOT super_admin", () => {
    for (const target of ALL_ROLES) {
      const expected = target !== "super_admin";
      assert.equal(canRoleAccessPortal("manager", target), expected);
    }
    assert.equal(getDefaultPortalRouteForRole("manager"), "/admin");
  });

  it("strictly isolates each department role to its own portal only", () => {
    const deptRoles: StaffAuthRole[] = [
      "reception",
      "kitchen",
      "room_service",
      "housekeeping",
      "maintenance",
    ];
    for (const role of deptRoles) {
      for (const target of ALL_ROLES as PortalTarget[]) {
        assert.equal(
          canRoleAccessPortal(role, target),
          role === target,
          `${role} -> ${target}`
        );
      }
    }
    assert.equal(getDefaultPortalRouteForRole("kitchen"), "/kitchen");
    assert.equal(getDefaultPortalRouteForRole("room_service"), "/room-service");
  });
});

describe("Role-scoped staff fetch plan", () => {
  it("prevents restricted department roles from querying private Wi-Fi, bookings, stay sessions, or audit logs", () => {
    const restricted: StaffAuthRole[] = [
      "kitchen",
      "room_service",
      "housekeeping",
      "maintenance",
    ];
    for (const role of restricted) {
      const plan = getAllowedStaffFetchTables(role);
      assert.equal(plan.rooms, true);
      assert.equal(plan.guestRequests, true);
      assert.equal(plan.privateConfig, false, `${role} must not query hotel_private_config`);
      assert.equal(plan.directBookings, false, `${role} must not query direct_bookings`);
      assert.equal(plan.staySessions, false, `${role} must not query stay_sessions`);
      assert.equal(plan.auditLogs, false, `${role} must not query audit_logs`);
    }
  });

  it("grants reception access to stay sessions, bookings, and Wi-Fi but NOT audit logs", () => {
    const plan = getAllowedStaffFetchTables("reception");
    assert.equal(plan.rooms, true);
    assert.equal(plan.guestRequests, true);
    assert.equal(plan.staySessions, true);
    assert.equal(plan.directBookings, true);
    assert.equal(plan.privateConfig, true);
    assert.equal(plan.auditLogs, false);
  });

  it("grants manager and super_admin full operational table plan including audit logs", () => {
    for (const role of ["manager", "super_admin"] as StaffAuthRole[]) {
      const plan = getAllowedStaffFetchTables(role);
      assert.deepEqual(plan, {
        rooms: true,
        guestRequests: true,
        staySessions: true,
        directBookings: true,
        privateConfig: true,
        auditLogs: true,
      });
    }
  });
});

describe("Welcome Slip URL, private photo guard & check-in validation", () => {
  it("builds a properly encoded Welcome Slip signed URL", () => {
    const url = buildWelcomeSlipUrl(
      "https://hotel.example.com/",
      "Suite 204",
      "tok+123/abc"
    );
    assert.equal(
      url,
      "https://hotel.example.com/room/Suite%20204?token=tok%2B123%2Fabc"
    );
  });

  it("rejects raw private storage paths and unsafe schemes for guest <img> tags", () => {
    assert.equal(
      isRenderablePhotoDataUrl("11111111-1111-4111-8111-111111111111/maintenance/sess/img.jpg"),
      false
    );
    assert.equal(isRenderablePhotoDataUrl("javascript:alert(1)"), false);
    assert.equal(isRenderablePhotoDataUrl("data:text/html;base64,PHNjcmlwdD4="), false);
    assert.equal(isRenderablePhotoDataUrl(undefined), false);
    assert.equal(isRenderablePhotoDataUrl("data:image/jpeg;base64,/9j/4AAQ"), true);
    assert.equal(isRenderablePhotoDataUrl("https://cdn.example.com/photo.webp"), true);
  });

  it("validates check-in and check-out dates strictly (checkOut > checkIn)", () => {
    assert.equal(validateCheckInDates("2026-12-26", "2026-12-28").valid, true);
    assert.deepEqual(validateCheckInDates("2026-12-26", "2026-12-26"), {
      valid: false,
      errorCode: "invalid_order",
    });
    assert.deepEqual(validateCheckInDates("2026-12-28", "2026-12-26"), {
      valid: false,
      errorCode: "invalid_order",
    });
    assert.deepEqual(validateCheckInDates("", "2026-12-28"), {
      valid: false,
      errorCode: "missing_dates",
    });
    assert.deepEqual(validateCheckInDates("2026-02-30", "2026-03-02"), {
      valid: false,
      errorCode: "missing_dates",
    });
  });

  it("maps room rows with DND override and empty pinCode", () => {
    const room = mapRoomRow({
      id: "55555555-5555-4555-8555-000000000001",
      hotel_id: "11111111-1111-4111-8111-111111111111",
      room_number: "204",
      category_id: "22222222-2222-4222-8222-000000000001",
      floor: 2,
      status: "occupied",
      dnd_enabled: true,
      current_guest_name: "Tariq",
      check_out_date: "2026-12-29",
      notes: "Late arrival",
      created_at: "2026-12-26T00:00:00Z",
      updated_at: "2026-12-26T00:00:00Z",
    });
    assert.equal(room.status, "do_not_disturb");
    assert.equal(room.pinCode, "");
    assert.equal(room.guestName, "Tariq");
  });

  it("strips Wi-Fi credentials and legacy passcodes from public_settings payload", () => {
    const payload = buildPublicSettingsPayload({
      hotelName: { ar: "فندق", en: "Hotel" },
      tagline: { ar: "شعار", en: "Tag" },
      logoText: "VELA",
      logoImageUrl: "",
      themePreset: "clean-white-charcoal",
      accentColor: "#141416",
      highlightColor: "#B08D57",
      cardRadiusStyle: "squircle",
      fontStyle: "editorial",
      currency: "SAR",
      city: { ar: "الرياض", en: "Riyadh" },
      address: { ar: "عنوان", en: "Address" },
      latitude: 24.67,
      longitude: 46.62,
      phone: "+966111",
      whatsapp: "966555",
      wifiSsid: "SECRET_SSID",
      wifiPassword: "SECRET_PASSWORD",
      breakfastMode: "free_buffet",
      buffetAvailable: true,
      breakfastHours: "06:30 – 10:30",
      breakfastLocation: { ar: "الأتريوم", en: "Atrium" },
      breakfastPrice: 0,
      preCheckoutStartHour: 10,
      preCheckoutEndHour: 14,
      slaMinutesThreshold: 10,
      requirePinForPaidOrders: false,
      externalReviewLink: "",
      heroImageUrl: "",
      galleryImages: [],
      superAdminPasscode: "2026",
      staffPasscodeHash: "hash1",
      rolePasscodeHashes: {
        manager: "h",
        reception: "h",
        kitchen: "h",
        room_service: "h",
        housekeeping: "h",
        maintenance: "h",
      },
      superAdminPasscodeHash: "hash2",
    }) as Record<string, unknown>;

    assert.equal("wifiSsid" in payload, false);
    assert.equal("wifiPassword" in payload, false);
    assert.equal("superAdminPasscode" in payload, false);
    assert.equal("staffPasscodeHash" in payload, false);
    assert.equal("rolePasscodeHashes" in payload, false);
    assert.equal("superAdminPasscodeHash" in payload, false);
    assert.equal(payload.logoText, "VELA");
  });
});
