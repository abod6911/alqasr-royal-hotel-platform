import { cookies } from "next/headers";
import {
  ROOM_SESSION_COOKIE_NAME,
  STAFF_SESSION_COOKIE_NAME,
  STAFF_SESSION_TTL_SECONDS,
  signRoomSessionJwt,
  signStaffSessionJwt,
  verifyRoomSessionJwt,
  verifyStaffSessionJwt,
  type RoomSessionClaims,
  type StaffSessionClaims,
} from "./session-edge";

const isProd = process.env.NODE_ENV === "production";

export async function setStaffSessionCookie(
  claims: StaffSessionClaims
): Promise<void> {
  const token = await signStaffSessionJwt(claims, STAFF_SESSION_TTL_SECONDS);
  const cookieStore = await cookies();
  cookieStore.set(STAFF_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: STAFF_SESSION_TTL_SECONDS,
  });
}

export async function clearStaffSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(STAFF_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getStaffSessionFromCookies(): Promise<StaffSessionClaims | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(STAFF_SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyStaffSessionJwt(token);
}

export async function setRoomSessionCookie(
  claims: RoomSessionClaims,
  expiresAt: Date
): Promise<void> {
  const token = await signRoomSessionJwt(claims, expiresAt);
  const cookieStore = await cookies();
  const maxAge = Math.max(
    60,
    Math.floor((expiresAt.getTime() - Date.now()) / 1000)
  );
  cookieStore.set(ROOM_SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function clearRoomSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ROOM_SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getRoomSessionFromCookies(): Promise<RoomSessionClaims | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ROOM_SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyRoomSessionJwt(token);
}
