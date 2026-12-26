-- =============================================================================
-- Migration 0004: Revoke Excess Default EXECUTE Grants on SECURITY DEFINER RPCs
--
-- Supabase PostgreSQL sets ALTER DEFAULT PRIVILEGES granting EXECUTE on new
-- functions in `public` to `anon` and `authenticated`, so `REVOKE ... FROM PUBLIC`
-- alone leaves explicit role grants intact. This migration strips unnecessary
-- `anon` / `authenticated` EXECUTE privileges discovered by Security Advisors.
-- =============================================================================

-- Internal helper: callable only by SECURITY DEFINER RPCs owned by postgres
REVOKE ALL ON FUNCTION public.resolve_active_stay_session(text, text, text) FROM PUBLIC, anon, authenticated;

-- Edge Function helper: callable only by service_role
REVOKE ALL ON FUNCTION public.validate_guest_stay_token(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_guest_stay_token(text, text, text) TO service_role;

-- Staff-only room session lifecycle RPCs
REVOKE ALL ON FUNCTION public.checkin_room_session(uuid, uuid, text, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkin_room_session(uuid, uuid, text, date, date) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.checkout_room_session(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkout_room_session(uuid, uuid) TO authenticated, service_role;

-- Authenticated RLS helper functions (no anon policy references these)
REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.has_hotel_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_hotel_role(uuid, text[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.can_access_guest_request(uuid, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_guest_request(uuid, text, text, text, jsonb) TO authenticated, service_role;
