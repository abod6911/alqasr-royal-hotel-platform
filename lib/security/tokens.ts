import crypto from "node:crypto";
import { getStayTokenSecret } from "./env";
import { sha256Hex, timingSafeCompare } from "./crypto";

export interface StayQrPayload {
  sid: string;
  rid: string;
  rm: string;
  exp: number;
  nonce: string;
}

/**
 * Generates a cryptographically random 6-digit stay access PIN (100000..999999).
 */
export function generateStayPin(): string {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Generates a unique human-friendly booking reference: QSR-YYYY-XXXXXX
 */
export function generateBookingRef(date = new Date()): string {
  const year = date.getUTCFullYear();
  const code = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `QSR-${year}-${code}`;
}

/**
 * Generates a unique room service order number: ORD-YYYYMMDD-XXXX
 */
export function generateOrderNumber(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `ORD-${yyyy}${mm}${dd}-${suffix}`;
}

function signStayPayloadB64(payloadB64: string): string {
  const secret = getStayTokenSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(payloadB64)
    .digest("base64url");
}

/**
 * Creates an HMAC-SHA256 signed token for in-room QR access (`<payloadB64>.<sigB64>`)
 * along with its SHA-256 hash for safe database persistence.
 */
export function createSignedStayToken(input: {
  staySessionId: string;
  roomId: string;
  roomNumber: string;
  expiresAt: Date;
}): { token: string; tokenHash: string } {
  const payload: StayQrPayload = {
    sid: input.staySessionId,
    rid: input.roomId,
    rm: input.roomNumber,
    exp: Math.floor(input.expiresAt.getTime() / 1000),
    nonce: crypto.randomBytes(12).toString("base64url"),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signStayPayloadB64(payloadB64);
  const token = `${payloadB64}.${sig}`;
  return {
    token,
    tokenHash: sha256Hex(token),
  };
}

/**
 * Verifies an HMAC-SHA256 signed QR stay token and checks expiration.
 */
export function verifySignedStayToken(token: string): StayQrPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signStayPayloadB64(payloadB64);
  if (!timingSafeCompare(providedSig, expectedSig)) {
    return null;
  }

  try {
    const raw = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<StayQrPayload>;
    if (
      typeof parsed.sid !== "string" ||
      typeof parsed.rid !== "string" ||
      typeof parsed.rm !== "string" ||
      typeof parsed.exp !== "number" ||
      typeof parsed.nonce !== "string"
    ) {
      return null;
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) {
      return null;
    }
    return parsed as StayQrPayload;
  } catch {
    return null;
  }
}

export interface BookingAccessPayload {
  bid: string;
  ref: string;
  exp: number;
}

const DEFAULT_BOOKING_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

/**
 * Creates a privacy-safe HMAC-SHA256 signed token granting read access
 * to a specific booking confirmation receipt (`/booking/[bookingRef]`).
 */
export function createBookingAccessToken(input: {
  bookingId: string;
  bookingRef: string;
  ttlSeconds?: number;
}): string {
  const exp =
    Math.floor(Date.now() / 1000) +
    (input.ttlSeconds ?? DEFAULT_BOOKING_TOKEN_TTL_SECONDS);
  const payload: BookingAccessPayload = {
    bid: input.bookingId,
    ref: input.bookingRef.toUpperCase(),
    exp,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signStayPayloadB64(`booking:${payloadB64}`);
  return `${payloadB64}.${sig}`;
}

/**
 * Verifies a booking confirmation access token and binds it to `expectedBookingRef`.
 */
export function verifyBookingAccessToken(
  token: string,
  expectedBookingRef: string
): BookingAccessPayload | null {
  if (!token || !expectedBookingRef) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return null;

  const expectedSig = signStayPayloadB64(`booking:${payloadB64}`);
  if (!timingSafeCompare(providedSig, expectedSig)) {
    return null;
  }

  try {
    const raw = Buffer.from(payloadB64, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<BookingAccessPayload>;
    if (
      typeof parsed.bid !== "string" ||
      typeof parsed.ref !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (parsed.ref !== expectedBookingRef.toUpperCase()) {
      return null;
    }
    return parsed as BookingAccessPayload;
  } catch {
    return null;
  }
}
