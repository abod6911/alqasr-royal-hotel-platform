import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_ETA_MINUTES,
  computeRequestEta,
  formatMmSs,
  getDefaultEstimatedMinutes,
  normalizeRequestStatus,
} from "../src/utils/requestEta.ts";
import { isRequestVisibleToRole } from "../src/config/staffRoles.ts";
import { parseCrossTabSyncPayload } from "../src/services/dataService.ts";
import {
  resolveHospitalityIconKind,
  resolveOrderTrackState,
} from "../src/modules/guest-portal/order-tracking/orderTrackingMeta.ts";
import type { GuestRequest, HotelPlatformState } from "../src/types/hotel.ts";

const T0 = Date.parse("2026-12-26T05:00:00.000Z");

function makeReq(overrides: Partial<GuestRequest> = {}): GuestRequest {
  return {
    id: "req-1",
    roomNumber: "204",
    kind: "room_service",
    department: "kitchen",
    status: "received",
    title: { ar: "طلب طعام للغرفة #204", en: "Room Service #204" },
    originalLang: "ar",
    originalText: "قهوة عربية",
    translatedLang: "en",
    translatedText: "Arabic Coffee",
    createdAt: new Date(T0).toISOString(),
    ...overrides,
  };
}

describe("Stage-aware live ETA countdown engine", () => {
  it("computes default estimated durations by request kind/department", () => {
    assert.equal(getDefaultEstimatedMinutes(makeReq()), DEFAULT_ETA_MINUTES.kitchenDining);
    assert.equal(
      getDefaultEstimatedMinutes(
        makeReq({ title: { ar: "حجز طاولة في البوفيه", en: "Buffet Table Booking (2)" } })
      ),
      DEFAULT_ETA_MINUTES.buffetTable
    );
    assert.equal(
      getDefaultEstimatedMinutes(makeReq({ department: "room_service", kind: "quick_request" })),
      DEFAULT_ETA_MINUTES.roomServiceDirect
    );
    assert.equal(
      getDefaultEstimatedMinutes(makeReq({ department: "housekeeping", kind: "quick_request" })),
      DEFAULT_ETA_MINUTES.housekeeping
    );
    assert.equal(
      getDefaultEstimatedMinutes(makeReq({ department: "maintenance", kind: "maintenance" })),
      DEFAULT_ETA_MINUTES.maintenance
    );
    assert.equal(
      getDefaultEstimatedMinutes(makeReq({ department: "reception", kind: "upsell" })),
      DEFAULT_ETA_MINUTES.conciergeUpsell
    );
    assert.equal(getDefaultEstimatedMinutes(makeReq({ estimatedMinutes: 14 })), 14);
  });

  it("normalizes external status aliases cleanly", () => {
    assert.equal(normalizeRequestStatus("pending"), "received");
    assert.equal(normalizeRequestStatus("cancelled"), "declined");
    assert.equal(normalizeRequestStatus("in_progress"), "in_progress");
    assert.equal(normalizeRequestStatus("ready_for_delivery"), "ready_for_delivery");
    assert.equal(normalizeRequestStatus("on_the_way"), "on_the_way");
    assert.equal(normalizeRequestStatus("completed"), "completed");
  });

  it("computes ticking MM:SS countdown across every active stage", () => {
    const received = computeRequestEta(makeReq(), T0 + 2 * 60_000);
    assert.equal(received.isTerminal, false);
    assert.equal(received.isDelayed, false);
    assert.equal(received.formattedCountdown, "20:00");
    assert.equal(received.remainingMinutesCeil, 20);

    const preparing = computeRequestEta(
      makeReq({
        status: "in_progress",
        acceptedAt: new Date(T0 + 60_000).toISOString(),
        estimatedMinutes: 10,
      }),
      T0 + 3 * 60_000
    );
    assert.equal(preparing.formattedCountdown, "08:00");

    const ready = computeRequestEta(
      makeReq({
        status: "ready_for_delivery",
        updatedAt: new Date(T0 + 10 * 60_000).toISOString(),
      }),
      T0 + 11 * 60_000 + 30_000
    );
    assert.equal(ready.formattedCountdown, "03:30");

    const onTheWay = computeRequestEta(
      makeReq({
        status: "on_the_way",
        updatedAt: new Date(T0 + 12 * 60_000).toISOString(),
      }),
      T0 + 13 * 60_000 + 15_000
    );
    assert.equal(onTheWay.formattedCountdown, "01:45");
  });

  it("clamps delayed requests at 00:00 without ever returning negative times", () => {
    const delayed = computeRequestEta(makeReq(), T0 + 45 * 60_000);
    assert.equal(delayed.isTerminal, false);
    assert.equal(delayed.isDelayed, true);
    assert.equal(delayed.remainingSeconds, 0);
    assert.equal(delayed.formattedCountdown, "00:00");
    assert.equal(formatMmSs(-125), "00:00");
  });

  it("stops countdown cleanly on completed, approved, and declined/cancelled", () => {
    for (const status of ["completed", "approved", "declined"] as const) {
      const res = computeRequestEta(
        makeReq({ status, completedAt: new Date(T0 + 5 * 60_000).toISOString() }),
        T0 + 99 * 60_000
      );
      assert.equal(res.isTerminal, true);
      assert.equal(res.isDelayed, false);
      assert.equal(res.remainingSeconds, 0);
      assert.equal(res.formattedCountdown, "00:00");
    }
  });
});

describe("End-to-end department routing matrix", () => {
  it("routes dining orders through kitchen -> room_service handoff and keeps buffet out of room_service", () => {
    const diningNew = makeReq({ status: "received" });
    const diningReady = makeReq({ status: "ready_for_delivery" });
    const buffetTable = makeReq({
      title: { ar: "حجز طاولة في البوفيه", en: "Buffet Table Booking (2)" },
      status: "ready_for_delivery",
    });
    const directRs = makeReq({
      id: "rs-1",
      kind: "quick_request",
      department: "room_service",
      status: "received",
    });

    // Kitchen & Reception & Manager see new dining orders immediately
    assert.equal(isRequestVisibleToRole(diningNew, "kitchen"), true);
    assert.equal(isRequestVisibleToRole(diningNew, "reception"), true);
    assert.equal(isRequestVisibleToRole(diningNew, "manager"), true);
    assert.equal(isRequestVisibleToRole(diningNew, "room_service"), false);

    // When ready_for_delivery, Room Service picks it up immediately
    assert.equal(isRequestVisibleToRole(diningReady, "room_service"), true);
    // Buffet table bookings never clutter Room Service delivery
    assert.equal(isRequestVisibleToRole(buffetTable, "room_service"), false);
    assert.equal(isRequestVisibleToRole(buffetTable, "kitchen"), true);
    assert.equal(isRequestVisibleToRole(buffetTable, "reception"), true);

    // Direct room service requests go straight to Room Service
    assert.equal(isRequestVisibleToRole(directRs, "room_service"), true);
    assert.equal(isRequestVisibleToRole(directRs, "kitchen"), false);
    assert.equal(isRequestVisibleToRole(directRs, "manager"), true);
  });
});

describe("Cross-tab sync payload validation & echo prevention", () => {
  const sampleState = {
    version: 1,
    rooms: [],
    requests: [makeReq()],
    lastUpdatedAt: "2026-12-26T05:10:00.000Z",
  } as unknown as HotelPlatformState;

  it("rejects echoed messages from the same tab senderId", () => {
    const parsed = parseCrossTabSyncPayload(
      { type: "STATE_UPDATED", senderId: "tab-A", payload: sampleState },
      "tab-A",
      "2026-12-26T05:00:00.000Z"
    );
    assert.equal(parsed, null);
  });

  it("accepts newer payloads from a different tab senderId", () => {
    const parsed = parseCrossTabSyncPayload(
      { type: "STATE_UPDATED", senderId: "tab-B", payload: sampleState },
      "tab-A",
      "2026-12-26T05:00:00.000Z"
    );
    assert.ok(parsed);
    assert.equal(parsed.requests.length, 1);
  });

  it("rejects stale payloads older than lastSeenUpdatedAt", () => {
    const parsed = parseCrossTabSyncPayload(
      JSON.stringify(sampleState),
      "tab-A",
      "2026-12-26T05:20:00.000Z"
    );
    assert.equal(parsed, null);
  });

  it("ignores malformed JSON safely", () => {
    assert.equal(parseCrossTabSyncPayload("{bad json", "tab-A"), null);
    assert.equal(parseCrossTabSyncPayload(null, "tab-A"), null);
  });
});

describe("Live Concierge Track status-to-stepper sync & hospitality icon mapping", () => {
  it("maps all 7 RequestStatus values truthfully without ready/on_the_way mismatch", () => {
    const received = resolveOrderTrackState("received", false, 50, false);
    assert.equal(received.activeStepIndex, 0);
    assert.equal(received.passedUpToIndex, -1);
    assert.deepEqual(received.segments, [0, 0, 0]);
    assert.equal(received.tone, "emerald");
    assert.ok(received.journeyPercent >= 10 && received.journeyPercent <= 24);

    const preparing = resolveOrderTrackState("in_progress", false, 50, false);
    assert.equal(preparing.activeStepIndex, 1);
    assert.equal(preparing.passedUpToIndex, 0);
    assert.deepEqual(preparing.segments, [1, 0, 0]);
    assert.equal(preparing.tone, "emerald");
    assert.ok(preparing.journeyPercent >= 28 && preparing.journeyPercent <= 56);

    const ready = resolveOrderTrackState("ready_for_delivery", false, 50, false);
    assert.equal(ready.activeStepIndex, 2);
    assert.equal(ready.passedUpToIndex, 1);
    assert.equal(ready.step2LabelKey, "tracker.ready_step");
    assert.equal(ready.pillLabelKey, "tracker.ready_for_delivery");
    assert.equal(ready.stageHintKey, "eta.readyForPickup");
    assert.equal(ready.tone, "amber");
    assert.deepEqual(ready.segments, [1, 1, 0]);
    assert.ok(ready.journeyPercent >= 60 && ready.journeyPercent <= 72);

    const onTheWay = resolveOrderTrackState("on_the_way", false, 50, false);
    assert.equal(onTheWay.activeStepIndex, 2);
    assert.equal(onTheWay.passedUpToIndex, 1);
    assert.equal(onTheWay.step2LabelKey, "tracker.on_the_way");
    assert.equal(onTheWay.pillLabelKey, "tracker.on_the_way");
    assert.equal(onTheWay.stageHintKey, "eta.onTheWaySoon");
    assert.equal(onTheWay.tone, "emerald");
    assert.deepEqual(onTheWay.segments, [1, 1, 0]);
    assert.ok(onTheWay.journeyPercent >= 76 && onTheWay.journeyPercent <= 95);

    const completed = resolveOrderTrackState("completed", false, 100, false);
    assert.equal(completed.activeStepIndex, 3);
    assert.equal(completed.passedUpToIndex, 3);
    assert.equal(completed.journeyPercent, 100);
    assert.deepEqual(completed.segments, [1, 1, 1]);
    assert.equal(completed.isComplete, true);

    const approved = resolveOrderTrackState("approved", false, 100, false);
    assert.equal(approved.pillLabelKey, "tracker.approved");
    assert.equal(approved.isComplete, true);

    const declined = resolveOrderTrackState("declined", false, 0, false);
    assert.equal(declined.activeStepIndex, -1);
    assert.equal(declined.isTerminal, true);
    assert.equal(declined.isComplete, false);
    assert.equal(declined.journeyPercent, 0);

    // Strictly monotonic journey progression across active stages
    assert.ok(received.journeyPercent < preparing.journeyPercent);
    assert.ok(preparing.journeyPercent < ready.journeyPercent);
    assert.ok(ready.journeyPercent < onTheWay.journeyPercent);
    assert.ok(onTheWay.journeyPercent < completed.journeyPercent);
  });

  it("maps hotel departments and kinds to bespoke hospitality icons", () => {
    assert.equal(resolveHospitalityIconKind("kitchen", "room_service"), "cloche");
    assert.equal(resolveHospitalityIconKind("room_service", "quick_request"), "cloche");
    assert.equal(resolveHospitalityIconKind("housekeeping", "quick_request"), "linens");
    assert.equal(resolveHospitalityIconKind("reception", "upsell"), "bell");
    assert.equal(resolveHospitalityIconKind("maintenance", "maintenance"), "bell");
  });
});
