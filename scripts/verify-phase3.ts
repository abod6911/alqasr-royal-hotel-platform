import assert from "node:assert/strict";
import { getOperationalBadgeKey } from "../components/reception/status-badges";
import { getDictionary } from "../lib/i18n/dictionaries";
import {
  emitRealtimeEvent,
  subscribeRealtimeChannel,
  type RealtimeEventPayload,
} from "../lib/realtime/events";
import {
  buildWifiQrString,
  escapeWifiQrValue,
  generateQrDataUrl,
} from "../lib/security/qr";
import {
  createSignedStayToken,
  verifySignedStayToken,
} from "../lib/security/tokens";

async function runPhase3Verification() {
  console.log("Running Phase 3 Reception & In-Room Portal Checks...");

  // 1. Wi-Fi QR Escaping & Data URL Generation
  assert.equal(escapeWifiQrValue("Al;Qasr:Royal\\2026"), "Al\\;Qasr\\:Royal\\\\2026");
  const wifiPayload = buildWifiQrString("AlQasr-Royal-Guest-5G", "AlQasr@Royal2026!");
  assert.equal(
    wifiPayload,
    "WIFI:T:WPA;S:AlQasr-Royal-Guest-5G;P:AlQasr@Royal2026!;;"
  );
  const wifiQr = await generateQrDataUrl(wifiPayload);
  assert.ok(wifiQr.startsWith("data:image/png;base64,"));

  // 2. Signed Check-In QR Token Room Binding
  const expiresAt = new Date(Date.now() + 3600_000);
  const { token } = createSignedStayToken({
    staySessionId: "session-204",
    roomId: "room-204",
    roomNumber: "204",
    expiresAt,
  });
  const checkInQr = await generateQrDataUrl(
    `http://localhost:3000/room/204?token=${encodeURIComponent(token)}`
  );
  assert.ok(checkInQr.startsWith("data:image/png;base64,"));

  const verified = verifySignedStayToken(token);
  assert.ok(verified !== null && verified.rm === "204");
  assert.notEqual(verified.rm, "205");
  assert.equal(verifySignedStayToken(`${token}tamper`), null);

  // 3. Realtime Event Bus Delivery & Unsubscribe Cleanup
  const receivedRoomEvents: RealtimeEventPayload[] = [];
  const unsubRoom = subscribeRealtimeChannel("room:204", (ev) => {
    receivedRoomEvents.push(ev);
  });
  emitRealtimeEvent("room:204", {
    type: "ORDER_UPDATED",
    roomNumber: "204",
    status: "PREPARING",
  });
  emitRealtimeEvent("room:204", {
    type: "SESSION_REVOKED",
    roomNumber: "204",
  });
  assert.equal(receivedRoomEvents.length, 2);
  assert.equal(receivedRoomEvents[0]?.status, "PREPARING");
  assert.equal(receivedRoomEvents[1]?.type, "SESSION_REVOKED");
  unsubRoom();

  emitRealtimeEvent("room:204", { type: "ORDER_UPDATED", roomNumber: "204" });
  assert.equal(receivedRoomEvents.length, 2);

  // 4. All 6 Reception Operational Badge States
  assert.equal(getOperationalBadgeKey("PENDING", "UNPAID"), "BOOKED_UNPAID");
  assert.equal(
    getOperationalBadgeKey("CONFIRMED", "PAID_ONLINE"),
    "PAID_ONLINE_CONFIRMED"
  );
  assert.equal(
    getOperationalBadgeKey("CONFIRMED", "PAID_AT_RECEPTION"),
    "PAID_AT_RECEPTION"
  );
  assert.equal(getOperationalBadgeKey("CHECKED_IN", "UNPAID"), "CHECKED_IN");
  assert.equal(
    getOperationalBadgeKey("CHECKED_OUT", "PAID_AT_RECEPTION"),
    "CHECKED_OUT"
  );
  assert.equal(getOperationalBadgeKey("CANCELLED", "UNPAID"), "CANCELLED");

  // 5. Bilingual Dictionary Parity (Phase 1 + Phase 2 + Phase 3)
  const ar = getDictionary("ar");
  const en = getDictionary("en");
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());

  console.log("All Phase 3 QR, Realtime, Badge, and Bilingual checks PASSED.");
}

runPhase3Verification().catch((err) => {
  console.error("Phase 3 verification FAILED:", err);
  process.exit(1);
});
