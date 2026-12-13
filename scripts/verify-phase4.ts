import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getDictionary } from "../lib/i18n/dictionaries";
import { hasPermission } from "../lib/security/rbac";

function readSource(relPath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relPath), "utf8");
}

function listRouteFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listRouteFiles(full));
    } else if (entry.isFile() && entry.name === "route.ts") {
      results.push(full);
    }
  }
  return results;
}

async function runPhase4SecurityAudit() {
  console.log("Running Phase 4 Security Audit & QA Verification...");

  const apiRoot = path.join(process.cwd(), "app", "api");
  const routeFiles = listRouteFiles(apiRoot);
  assert.ok(routeFiles.length >= 30, `Expected >=30 API routes, found ${routeFiles.length}`);

  for (const absPath of routeFiles) {
    const rel = path.relative(process.cwd(), absPath).replace(/\\/g, "/");
    const content = fs.readFileSync(absPath, "utf8");

    // 1. RBAC Verification across all protected route namespaces
    const roleMatch = content.match(/requireRole\(\s*\[([^\]]+)\]/);
    const guardedRoles = roleMatch?.[1] ?? "";

    if (rel.startsWith("app/api/admin/")) {
      assert.ok(
        guardedRoles.includes('"PLATFORM_OWNER"') &&
          !guardedRoles.includes('"HOTEL_OWNER"') &&
          !guardedRoles.includes('"RECEPTIONIST"'),
        `${rel} MUST enforce strictly requireRole(["PLATFORM_OWNER"])`
      );
    } else if (rel.startsWith("app/api/feature-flags/[key]/")) {
      assert.ok(
        guardedRoles.includes('"PLATFORM_OWNER"') &&
          !guardedRoles.includes('"HOTEL_OWNER"') &&
          !guardedRoles.includes('"RECEPTIONIST"'),
        `${rel} MUST enforce strictly requireRole(["PLATFORM_OWNER"])`
      );
    } else if (rel.startsWith("app/api/owner/")) {
      assert.ok(
        guardedRoles.includes('"HOTEL_OWNER"') &&
          guardedRoles.includes('"PLATFORM_OWNER"') &&
          !guardedRoles.includes('"RECEPTIONIST"'),
        `${rel} MUST enforce requireRole(["HOTEL_OWNER", "PLATFORM_OWNER"])`
      );
    } else if (rel.startsWith("app/api/reception/")) {
      assert.ok(
        content.includes("requireRole(") &&
          content.includes("RECEPTIONIST") &&
          content.includes("HOTEL_OWNER") &&
          content.includes("PLATFORM_OWNER"),
        `${rel} MUST enforce requireRole(["RECEPTIONIST", "HOTEL_OWNER", "PLATFORM_OWNER"])`
      );
    } else if (
      rel.startsWith("app/api/room/[roomNumber]/") &&
      !rel.endsWith("verify-pin/route.ts") &&
      !rel.endsWith("verify-token/route.ts")
    ) {
      assert.ok(
        content.includes("requireActiveStaySession("),
        `${rel} MUST enforce requireActiveStaySession()`
      );
    }

    // 2. Ensure no route selects/returns raw passwordHash or wifiPasswordEncrypted
    // (Only /api/room/[roomNumber]/wifi decrypts wifiPasswordEncrypted after stay-session + flag guard)
    if (!rel.endsWith("app/api/room/[roomNumber]/wifi/route.ts")) {
      assert.ok(
        !content.includes("wifiPasswordEncrypted: true") &&
          !content.includes("passwordHash: true"),
        `${rel} must never select/return sensitive hash or encrypted Wi-Fi column`
      );
    }
  }

  // 3. Feature Flag Enforcement Audit on sensitive endpoints
  const flagChecks: Array<[string, string]> = [
    ["app/api/room/[roomNumber]/wifi/route.ts", 'requireFeatureFlag("enable_in_room_wifi_portal")'],
    ["app/api/room/[roomNumber]/menu/route.ts", "getRoomServiceMenu"],
    ["app/api/room/[roomNumber]/orders/route.ts", "createRoomServiceOrder"],
    ["app/api/room/[roomNumber]/housekeeping/route.ts", "createHousekeepingRequest"],
    ["app/api/payments/sandbox/complete/route.ts", 'requireFeatureFlag("enable_online_payments")'],
    ["services/payments/webhook.service.ts", 'requireFeatureFlag("enable_online_payments")'],
    ["services/booking.service.ts", 'requireFeatureFlag("enable_online_payments")'],
    ["services/booking.service.ts", 'requireFeatureFlag("enable_promo_codes")'],
  ];
  for (const [file, token] of flagChecks) {
    assert.ok(
      readSource(file).includes(token),
      `${file} must enforce feature flag token: ${token}`
    );
  }

  // 4. Anti-Privilege-Escalation & Production Sandbox Guard
  const ownerStaffPost = readSource("app/api/owner/staff/route.ts");
  assert.ok(ownerStaffPost.includes("PRIVILEGE_ESCALATION_BLOCKED"));
  assert.ok(ownerStaffPost.includes('role: "RECEPTIONIST"'));

  const sandboxRoute = readSource("app/api/payments/sandbox/complete/route.ts");
  assert.ok(sandboxRoute.includes('process.env.NODE_ENV !== "development"'));

  // 5. Security Headers Audit in next.config.ts
  const nextConfig = readSource("next.config.ts");
  for (const requiredHeader of [
    "poweredByHeader: false",
    "X-Frame-Options",
    "DENY",
    "X-Content-Type-Options",
    "nosniff",
    "Referrer-Policy",
    "Content-Security-Policy",
    "Strict-Transport-Security",
  ]) {
    assert.ok(
      nextConfig.includes(requiredHeader),
      `next.config.ts missing required security config: ${requiredHeader}`
    );
  }

  // 6. RBAC Matrix Checks
  assert.equal(hasPermission("PLATFORM_OWNER", "audit_logs:read"), true);
  assert.equal(hasPermission("HOTEL_OWNER", "audit_logs:read"), false);
  assert.equal(hasPermission("HOTEL_OWNER", "feature_flags:write"), false);
  assert.equal(hasPermission("RECEPTIONIST", "users:manage"), false);

  // 7. Full Phase 1-4 Bilingual Dictionary Parity
  const ar = getDictionary("ar");
  const en = getDictionary("en");
  assert.deepEqual(Object.keys(ar).sort(), Object.keys(en).sort());

  console.log(
    `Phase 4 Security Audit PASSED (${routeFiles.length} API routes verified, headers & RBAC enforced).`
  );
}

runPhase4SecurityAudit().catch((err) => {
  console.error("Phase 4 Security Audit FAILED:", err);
  process.exit(1);
});
