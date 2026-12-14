import assert from "node:assert/strict";
import {
  CORE_FEATURE_FLAG_KEYS,
  DEFAULT_FEATURE_FLAGS,
} from "../lib/feature-flags/constants";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from "../lib/security/crypto";
import { RateLimiter } from "../lib/security/rate-limit";
import { hasPermission } from "../lib/security/rbac";
import {
  redactSensitiveMetadata,
  sanitizeEmail,
  sanitizePlainText,
  sanitizeRoomNumber,
} from "../lib/security/sanitize";
import {
  signRoomSessionJwt,
  signStaffSessionJwt,
  verifyRoomSessionJwt,
  verifyStaffSessionJwt,
} from "../lib/security/session-edge";
import {
  createSignedStayToken,
  generateBookingRef,
  generateOrderNumber,
  generateStayPin,
  verifySignedStayToken,
} from "../lib/security/tokens";

async function runPhase1Verification() {
  console.log("Running Phase 1 Security & Architecture Self-Checks...");

  // 1. AES-256-GCM encryption round-trip for Wi-Fi secrets
  const wifiSecret = "AlQasr@Royal2026!";
  const encrypted = encryptSecret(wifiSecret);
  assert.ok(encrypted.startsWith("v1:"), "Encrypted secret must include v1 prefix");
  assert.notEqual(encrypted, wifiSecret);
  assert.equal(decryptSecret(encrypted), wifiSecret);

  // 2. Bcrypt password & PIN hashing
  const pin = generateStayPin();
  assert.match(pin, /^\d{6}$/, "Generated PIN must be 6 digits");
  const pinHash = await hashPassword(pin);
  assert.equal(await verifyPassword(pin, pinHash), true);
  assert.equal(await verifyPassword("000000", pinHash), false);

  // 3. Signed QR Stay Token + tamper rejection
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  const { token, tokenHash } = createSignedStayToken({
    staySessionId: "00000000-0000-4000-8000-000000000001",
    roomId: "00000000-0000-4000-8000-000000000201",
    roomNumber: "201",
    expiresAt,
  });
  assert.equal(sha256Hex(token), tokenHash);
  const verifiedStay = verifySignedStayToken(token);
  assert.ok(verifiedStay !== null && verifiedStay.rm === "201");
  const tamperedToken = `${token.slice(0, -4)}XXXX`;
  assert.equal(verifySignedStayToken(tamperedToken), null);

  // 4. Edge JWT Staff & Room session round-trip
  const staffJwt = await signStaffSessionJwt({
    sub: "user-1",
    role: "PLATFORM_OWNER",
    email: "platform@alqasr-hotel.sa",
    fullName: "Platform Owner",
    sv: 1,
  });
  const staffClaims = await verifyStaffSessionJwt(staffJwt);
  assert.ok(staffClaims !== null && staffClaims.role === "PLATFORM_OWNER");

  const roomJwt = await signRoomSessionJwt(
    { sid: "s1", rid: "r1", rm: "201", bid: "b1" },
    expiresAt
  );
  const roomClaims = await verifyRoomSessionJwt(roomJwt);
  assert.ok(roomClaims !== null && roomClaims.rm === "201");

  // 5. Rate Limiter sliding window enforcement
  const testLimiter = new RateLimiter({
    namespace: "test_verify",
    maxRequests: 3,
    windowMs: 60_000,
  });
  assert.equal((await testLimiter.check("127.0.0.1")).allowed, true);
  assert.equal((await testLimiter.check("127.0.0.1")).allowed, true);
  assert.equal((await testLimiter.check("127.0.0.1")).allowed, true);
  const fourth = await testLimiter.check("127.0.0.1");
  assert.equal(fourth.allowed, false);
  assert.ok(fourth.retryAfterSeconds >= 1);

  // 6. Sanitization & Audit Log secret redaction
  assert.equal(sanitizePlainText("<script>alert(1)</script>Hello "), "alert(1)Hello");
  assert.equal(sanitizeEmail("  Admin@AlQasr-Hotel.SA "), "admin@alqasr-hotel.sa");
  assert.equal(sanitizeRoomNumber(" 201! "), "201");

  const redacted = redactSensitiveMetadata({
    email: "test@example.com",
    password: "secret-password",
    nested: {
      accessPin: "482910",
      wifiPasswordEncrypted: "v1:abc",
      safeField: "ok",
    },
  }) as Record<string, unknown>;
  assert.equal(redacted.password, "[REDACTED]");
  assert.equal(
    (redacted.nested as Record<string, unknown>).accessPin,
    "[REDACTED]"
  );
  assert.equal(
    (redacted.nested as Record<string, unknown>).wifiPasswordEncrypted,
    "[REDACTED]"
  );
  assert.equal((redacted.nested as Record<string, unknown>).safeField, "ok");

  // 7. RBAC Matrix Invariants
  assert.equal(hasPermission("PLATFORM_OWNER", "feature_flags:write"), true);
  assert.equal(hasPermission("HOTEL_OWNER", "feature_flags:write"), false);
  assert.equal(hasPermission("HOTEL_OWNER", "payments:refund"), true);
  assert.equal(hasPermission("RECEPTIONIST", "payments:refund"), false);
  assert.equal(hasPermission("RECEPTIONIST", "bookings:check_in_out"), true);
  assert.equal(hasPermission("RECEPTIONIST", "audit_logs:read"), false);

  // 8. Feature Flags defaults & reference generators
  assert.equal(CORE_FEATURE_FLAG_KEYS.length, 10);
  assert.equal(DEFAULT_FEATURE_FLAGS.maintenance_mode, false);
  assert.equal(DEFAULT_FEATURE_FLAGS.enable_online_payments, true);
  assert.match(generateBookingRef(), /^QSR-\d{4}-[0-9A-F]{6}$/);
  assert.match(generateOrderNumber(), /^ORD-\d{8}-[0-9A-F]{4}$/);

  console.log("All Phase 1 security, RBAC, and crypto checks PASSED.");
}

runPhase1Verification().catch((err) => {
  console.error("Phase 1 verification FAILED:", err);
  process.exit(1);
});
