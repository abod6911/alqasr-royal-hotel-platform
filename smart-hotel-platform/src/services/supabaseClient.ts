/**
 * Supabase Client Configuration Stub (Ready for Production Drop-In)
 *
 * To activate Supabase PostgreSQL + Realtime + Storage:
 * 1. Run `npm install @supabase/supabase-js`
 * 2. Apply `src/services/supabaseSchema.sql` to your Supabase project
 * 3. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to `.env`
 * 4. Swap the `HotelDataService` storage adapter in `src/services/dataService.ts`
 */

export interface SupabaseEnvConfig {
  url: string;
  anonKey: string;
  configured: boolean;
}

export function getSupabaseConfig(): SupabaseEnvConfig {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? "";
  const anonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? "";

  return {
    url,
    anonKey,
    configured: Boolean(url && anonKey),
  };
}
