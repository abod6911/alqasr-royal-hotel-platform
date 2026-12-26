/**
 * Typed Supabase Client Foundation (Phase 1)
 *
 * Returns `null` cleanly when VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY are
 * missing so the app continues operating in local demo mode until Phase 2 wires
 * `dataService.ts` to live Supabase PostgreSQL + Realtime + Auth + Storage.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../types/supabase";

const DEFAULT_HOTEL_SLUG = "vela-royal-suites";

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  defaultHotelSlug: string;
  configured: boolean;
}

function readViteEnv(key: string): string {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return env?.[key]?.trim() ?? "";
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = readViteEnv("VITE_SUPABASE_URL");
  const anonKey = readViteEnv("VITE_SUPABASE_ANON_KEY");
  const defaultHotelSlug =
    readViteEnv("VITE_DEFAULT_HOTEL_SLUG") || DEFAULT_HOTEL_SLUG;

  return {
    url,
    anonKey,
    defaultHotelSlug,
    configured: Boolean(url && anonKey),
  };
}

export function isDevRuntime(): boolean {
  return Boolean(
    typeof import.meta !== "undefined" &&
      (import.meta as { env?: { DEV?: boolean } }).env?.DEV
  );
}

export function isLocalDemoAllowed(): boolean {
  return !isSupabaseConfigured() && isDevRuntime();
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().configured;
}

export function getActiveHotelSlug(): string {
  return getSupabaseConfig().defaultHotelSlug;
}

let cachedClient: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> | null {
  const config = getSupabaseConfig();
  if (!config.configured) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient<Database>(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }

  return cachedClient;
}

export function resetSupabaseClientForTests(): void {
  cachedClient = null;
}
