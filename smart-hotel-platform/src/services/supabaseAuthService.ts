/**
 * Live Supabase Staff Authentication & Membership Service (Phase 2B)
 *
 * Strictly used when `isSupabaseConfigured() === true`.
 * Zero fallback to local passcodes, `demoPin`, or `seedData`.
 */

import type { User } from "@supabase/supabase-js";
import { getSupabaseClient } from "./supabaseClient.ts";
import { clearSignedPhotoUrlCache } from "./supabaseStaffService.ts";
import type { StaffMembership } from "./supabaseStaffHelpers.ts";

function requireClient() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return client;
}

export async function signInStaffWithPassword(
  email: string,
  password: string
): Promise<User> {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    throw new Error(error?.message || "INVALID_CREDENTIALS");
  }

  return data.user;
}

export async function signOutStaff(): Promise<void> {
  clearSignedPhotoUrlCache();
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function getCurrentStaffAuthUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error || !data.session?.user) {
    return null;
  }
  return data.session.user;
}

export async function fetchActiveStaffMembership(
  userId: string,
  hotelId: string | null,
  email?: string
): Promise<StaffMembership | null> {
  const client = requireClient();
  const { data, error } = await client
    .from("staff_memberships")
    .select("*")
    .eq("user_id", userId)
    .eq("is_active", true);

  if (error || !data || data.length === 0) {
    return null;
  }

  // Prefer platform-wide super_admin membership, otherwise match active hotel_id
  const superAdminRow = data.find((row) => row.role === "super_admin");
  const matched =
    superAdminRow ??
    (hotelId ? data.find((row) => row.hotel_id === hotelId) : null) ??
    null;

  if (!matched) {
    return null;
  }

  return {
    id: matched.id,
    userId: matched.user_id,
    hotelId: matched.hotel_id,
    role: matched.role,
    displayName: matched.display_name || email || matched.role,
    email,
  };
}

export function subscribeToStaffAuthChanges(
  callback: (user: User | null) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    return () => undefined;
  }

  const { data } = client.auth.onAuthStateChange((_event, session) => {
    callback(session?.user ?? null);
  });

  return () => {
    data.subscription.unsubscribe();
  };
}
