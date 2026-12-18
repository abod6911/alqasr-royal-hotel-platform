/**
 * High-Security Service Layer
 * - Persistent sliding-window request rate limiting (blocks rapid spam/floods even across reloads)
 * - Brute-force authentication lockout (5 failed attempts -> 5 minute lockout)
 * - Web Crypto SHA-256 passcode verification with constant-time comparison
 * - Session tokens with 30-minute expiration in sessionStorage
 * - Strict XSS & URL protocol sanitization
 */

import type { StaffRole } from "../types/hotel";

const RATE_LIMIT_KEY = "smart_hotel_rate_limits_v1";
const LOCKOUT_KEY = "smart_hotel_auth_lockouts_v1";
const SESSION_PREFIX = "smart_hotel_session_v1_";

const MAX_REQUESTS_PER_WINDOW = 3;
const WINDOW_MS = 60_000;
const DUPLICATE_COOLDOWN_MS = 10_000;

const MAX_AUTH_FAILURES = 5;
const LOCKOUT_DURATION_MS = 5 * 60_000;
const SESSION_TTL_MS = 30 * 60_000;

interface RoomRateBucket {
  timestamps: number[];
  lastSignature: string;
  lastSignatureAt: number;
}

interface LockoutRecord {
  failures: number;
  lockedUntil: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: "burst" | "duplicate";
}

function readJson<T>(storage: Storage | undefined, key: string, fallback: T): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: Storage | undefined, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function checkRequestRateLimit(
  roomNumber: string,
  actionSignature: string,
  recordIfAllowed = true
): RateLimitResult {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const all = readJson<Record<string, RoomRateBucket>>(storage, RATE_LIMIT_KEY, {});
  const now = Date.now();
  const prev = all[roomNumber] ?? {
    timestamps: [],
    lastSignature: "",
    lastSignatureAt: 0,
  };

  const recent = prev.timestamps.filter((ts) => now - ts < WINDOW_MS);

  // Duplicate spam cooldown (10s)
  if (
    actionSignature &&
    prev.lastSignature === actionSignature &&
    now - prev.lastSignatureAt < DUPLICATE_COOLDOWN_MS
  ) {
    const waitMs = DUPLICATE_COOLDOWN_MS - (now - prev.lastSignatureAt);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
      reason: "duplicate",
    };
  }

  // Sliding-window burst cap (3 requests / 60s)
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0];
    const waitMs = WINDOW_MS - (now - oldest);
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
      reason: "burst",
    };
  }

  if (recordIfAllowed) {
    all[roomNumber] = {
      timestamps: [...recent, now],
      lastSignature: actionSignature,
      lastSignatureAt: now,
    };
    writeJson(storage, RATE_LIMIT_KEY, all);
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

export function clearRateLimitsForDemo(): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(RATE_LIMIT_KEY);
    window.localStorage.removeItem(LOCKOUT_KEY);
  }
}

export type AuthScope = "admin" | "super_admin" | "room_pin" | `staff_${StaffRole}`;

export function getRoleAuthScope(role: StaffRole): AuthScope {
  return `staff_${role}`;
}

export function checkAuthLockout(scope: AuthScope): {
  locked: boolean;
  remainingSeconds: number;
  failures: number;
} {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const all = readJson<Record<string, LockoutRecord>>(storage, LOCKOUT_KEY, {});
  const rec = all[scope];
  if (!rec) return { locked: false, remainingSeconds: 0, failures: 0 };
  const now = Date.now();
  if (rec.lockedUntil > now) {
    return {
      locked: true,
      remainingSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
      failures: rec.failures,
    };
  }
  return { locked: false, remainingSeconds: 0, failures: rec.failures };
}

export function recordAuthFailure(scope: AuthScope): {
  locked: boolean;
  remainingSeconds: number;
  remainingAttempts: number;
} {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const all = readJson<Record<string, LockoutRecord>>(storage, LOCKOUT_KEY, {});
  const now = Date.now();
  const prev = all[scope] ?? { failures: 0, lockedUntil: 0 };
  const failures = prev.lockedUntil > 0 && prev.lockedUntil <= now ? 1 : prev.failures + 1;
  const locked = failures >= MAX_AUTH_FAILURES;
  const lockedUntil = locked ? now + LOCKOUT_DURATION_MS : 0;

  all[scope] = { failures, lockedUntil };
  writeJson(storage, LOCKOUT_KEY, all);

  return {
    locked,
    remainingSeconds: locked ? Math.ceil(LOCKOUT_DURATION_MS / 1000) : 0,
    remainingAttempts: Math.max(0, MAX_AUTH_FAILURES - failures),
  };
}

export function clearAuthFailures(scope: AuthScope): void {
  const storage = typeof window !== "undefined" ? window.localStorage : undefined;
  const all = readJson<Record<string, LockoutRecord>>(storage, LOCKOUT_KEY, {});
  delete all[scope];
  writeJson(storage, LOCKOUT_KEY, all);
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Minimal non-crypto fallback only for insecure non-HTTPS test runners
  return input;
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPasscodeHash(
  input: string,
  expectedHash: string
): Promise<boolean> {
  const trimmed = input.trim();
  if (!trimmed || !expectedHash) return false;
  const computed = await sha256Hex(trimmed);
  return constantTimeEqual(computed, expectedHash);
}

export function createTimedSession(scope: AuthScope): void {
  if (typeof window === "undefined") return;
  writeJson(window.sessionStorage, `${SESSION_PREFIX}${scope}`, {
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
}

export function hasValidSession(scope: AuthScope): boolean {
  if (typeof window === "undefined") return false;
  const rec = readJson<{ expiresAt?: number } | null>(
    window.sessionStorage,
    `${SESSION_PREFIX}${scope}`,
    null
  );
  if (!rec?.expiresAt || rec.expiresAt <= Date.now()) {
    window.sessionStorage.removeItem(`${SESSION_PREFIX}${scope}`);
    return false;
  }
  return true;
}

export function clearTimedSession(scope: AuthScope): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(`${SESSION_PREFIX}${scope}`);
}

export function sanitizePlainText(input: string, maxLen = 400): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

export function sanitizeSafeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return "";
  } catch {
    return "";
  }
}

export function isValidHexColor(input: string): boolean {
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(input.trim());
}

/**
 * Generates a real Apple iOS Wi-Fi Configuration Profile (.mobileconfig XML plist)
 * allowing iPhone/iPad users to install the hotel Wi-Fi securely in 2 taps.
 */
export function buildIosWifiProfile(ssid: string, password: string, hotelName: string): string {
  const escapeXml = (s: string) =>
    s
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  const safeSsid = escapeXml(ssid);
  const safePass = escapeXml(password);
  const safeHotel = escapeXml(hotelName);
  const uuid1 = `VELA-WIFI-${Date.now()}-A`;
  const uuid2 = `VELA-WIFI-${Date.now()}-B`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>AutoJoin</key><true/>
      <key>EncryptionType</key><string>WPA</string>
      <key>HIDDEN_NETWORK</key><false/>
      <key>Password</key><string>${safePass}</string>
      <key>PayloadDescription</key><string>Configures Wi-Fi for ${safeHotel}</string>
      <key>PayloadDisplayName</key><string>${safeSsid}</string>
      <key>PayloadIdentifier</key><string>com.velaroyal.wifi.${uuid1}</string>
      <key>PayloadType</key><string>com.apple.wifi.managed</string>
      <key>PayloadUUID</key><string>${uuid1}</string>
      <key>PayloadVersion</key><integer>1</integer>
      <key>SSID_STR</key><string>${safeSsid}</string>
    </dict>
  </array>
  <key>PayloadDisplayName</key><string>${safeHotel} Wi-Fi</string>
  <key>PayloadIdentifier</key><string>com.velaroyal.profile.${uuid2}</string>
  <key>PayloadOrganization</key><string>${safeHotel}</string>
  <key>PayloadType</key><string>Configuration</string>
  <key>PayloadUUID</key><string>${uuid2}</string>
  <key>PayloadVersion</key><integer>1</integer>
</dict>
</plist>`;
}
