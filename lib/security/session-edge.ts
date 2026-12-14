import { jwtVerify, SignJWT, type JWTPayload } from "jose";

export const STAFF_SESSION_COOKIE_NAME = "hotel_staff_session";
export const ROOM_SESSION_COOKIE_NAME = "hotel_room_session";
export const STAFF_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export type StaffRoleClaim = "PLATFORM_OWNER" | "HOTEL_OWNER" | "RECEPTIONIST";

export interface StaffSessionClaims {
  sub: string;
  role: StaffRoleClaim;
  email: string;
  fullName: string;
  sv: number; // sessionVersion for server-side revocation
}

export interface RoomSessionClaims {
  sid: string; // staySessionId
  rid: string; // roomId
  rm: string; // roomNumber
  bid: string; // bookingId
}

function getEdgeSecretKey(envKey: "AUTH_SESSION_SECRET" | "STAY_TOKEN_SECRET"): Uint8Array {
  const raw = process.env[envKey];
  if (raw && raw.trim().length >= 32) {
    return new TextEncoder().encode(raw.trim());
  }
  const allowEdgeKvSecrets = process.env.ALLOW_EDGE_KV_SECRETS === "1";
  if (process.env.NODE_ENV === "production" && !allowEdgeKvSecrets) {
    throw new Error(`[Security] Missing or weak ${envKey} in production`);
  }
  const devFallback =
    envKey === "AUTH_SESSION_SECRET"
      ? "dev-only-auth-session-secret-minimum-32-chars-alqasr"
      : "dev-only-stay-token-secret-minimum-32-chars-alqasr";
  return new TextEncoder().encode(devFallback);
}

export function isStaffRoleClaim(value: unknown): value is StaffRoleClaim {
  return (
    value === "PLATFORM_OWNER" ||
    value === "HOTEL_OWNER" ||
    value === "RECEPTIONIST"
  );
}

export async function signStaffSessionJwt(
  claims: StaffSessionClaims,
  ttlSeconds = STAFF_SESSION_TTL_SECONDS
): Promise<string> {
  const key = getEdgeSecretKey("AUTH_SESSION_SECRET");
  return new SignJWT({
    role: claims.role,
    email: claims.email,
    fullName: claims.fullName,
    sv: claims.sv,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${ttlSeconds}s`)
    .setIssuer("alqasr-hotel-auth")
    .setAudience("alqasr-staff")
    .sign(key);
}

export async function verifyStaffSessionJwt(
  token: string
): Promise<StaffSessionClaims | null> {
  if (!token) return null;
  try {
    const key = getEdgeSecretKey("AUTH_SESSION_SECRET");
    const { payload } = await jwtVerify(token, key, {
      issuer: "alqasr-hotel-auth",
      audience: "alqasr-staff",
    });
    return parseStaffClaims(payload);
  } catch {
    return null;
  }
}

function parseStaffClaims(payload: JWTPayload): StaffSessionClaims | null {
  if (
    typeof payload.sub !== "string" ||
    !isStaffRoleClaim(payload.role) ||
    typeof payload.email !== "string" ||
    typeof payload.fullName !== "string" ||
    typeof payload.sv !== "number"
  ) {
    return null;
  }
  return {
    sub: payload.sub,
    role: payload.role,
    email: payload.email,
    fullName: payload.fullName,
    sv: payload.sv,
  };
}

export async function signRoomSessionJwt(
  claims: RoomSessionClaims,
  expiresAt: Date
): Promise<string> {
  const key = getEdgeSecretKey("STAY_TOKEN_SECRET");
  return new SignJWT({
    sid: claims.sid,
    rid: claims.rid,
    rm: claims.rm,
    bid: claims.bid,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(claims.sid)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .setIssuer("alqasr-hotel-stay")
    .setAudience("alqasr-guest-room")
    .sign(key);
}

export async function verifyRoomSessionJwt(
  token: string
): Promise<RoomSessionClaims | null> {
  if (!token) return null;
  try {
    const key = getEdgeSecretKey("STAY_TOKEN_SECRET");
    const { payload } = await jwtVerify(token, key, {
      issuer: "alqasr-hotel-stay",
      audience: "alqasr-guest-room",
    });
    if (
      typeof payload.sid !== "string" ||
      typeof payload.rid !== "string" ||
      typeof payload.rm !== "string" ||
      typeof payload.bid !== "string"
    ) {
      return null;
    }
    return {
      sid: payload.sid,
      rid: payload.rid,
      rm: payload.rm,
      bid: payload.bid,
    };
  } catch {
    return null;
  }
}
