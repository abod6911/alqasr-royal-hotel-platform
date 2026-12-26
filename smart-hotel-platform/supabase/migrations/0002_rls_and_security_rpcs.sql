-- ============================================================================
-- Phase 1 — Migration 0002: Row-Level Security (RLS) & SECURITY DEFINER RPCs
-- Security rules enforced:
--   - NO deprecated auth.role() calls; uses explicit TO anon / TO authenticated
--   - ZERO anon access to hotel_private_config (wifi_password), stay_sessions,
--     rooms, guest_requests, direct_bookings, staff_memberships, or audit_logs
--   - Every SECURITY DEFINER function pins SET search_path = public, extensions
--     and revokes PUBLIC execute before granting explicit caller roles
-- ============================================================================

-- 1. Enable RLS on EVERY table in public schema
ALTER TABLE public.hotels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_private_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stay_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stay_session_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.upsell_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotel_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.city_guide_places ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 2. Security Helper Functions
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_memberships sm
    WHERE sm.user_id = (SELECT auth.uid())
      AND sm.role = 'super_admin'
      AND sm.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.has_hotel_role(
  p_hotel_id uuid,
  p_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_memberships sm
    WHERE sm.user_id = (SELECT auth.uid())
      AND sm.is_active = true
      AND (
        sm.role = 'super_admin'
        OR (sm.hotel_id = p_hotel_id AND sm.role = ANY(p_roles))
      )
  );
$$;

REVOKE ALL ON FUNCTION public.has_hotel_role(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_hotel_role(uuid, text[]) TO authenticated;

-- Mirrors src/config/staffRoles.ts department isolation rules
CREATE OR REPLACE FUNCTION public.can_access_guest_request(
  p_hotel_id uuid,
  p_department text,
  p_kind text,
  p_status text,
  p_title jsonb
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_memberships sm
    WHERE sm.user_id = (SELECT auth.uid())
      AND sm.is_active = true
      AND (
        sm.role = 'super_admin'
        OR (
          sm.hotel_id = p_hotel_id
          AND (
            sm.role IN ('manager', 'reception')
            OR (sm.role = 'kitchen' AND p_department = 'kitchen')
            OR (sm.role = 'housekeeping' AND p_department = 'housekeeping')
            OR (sm.role = 'maintenance' AND p_department = 'maintenance')
            OR (
              sm.role = 'room_service'
              AND (
                p_department = 'room_service'
                OR (
                  p_department = 'kitchen'
                  AND p_kind = 'room_service'
                  AND position('buffet table' in lower(coalesce(p_title ->> 'en', ''))) = 0
                  AND p_status IN ('ready_for_delivery', 'on_the_way', 'completed')
                )
              )
            )
          )
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_guest_request(uuid, text, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_guest_request(uuid, text, text, text, jsonb) TO authenticated;

-- ============================================================================
-- 3. RLS Policies
-- ============================================================================

-- 3.1 public.hotels (Safe public metadata only)
DROP POLICY IF EXISTS "hotels_public_read_active" ON public.hotels;
CREATE POLICY "hotels_public_read_active"
  ON public.hotels FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

DROP POLICY IF EXISTS "hotels_staff_read_own" ON public.hotels;
CREATE POLICY "hotels_staff_read_own"
  ON public.hotels FOR SELECT
  TO authenticated
  USING (
    public.has_hotel_role(
      id,
      ARRAY['super_admin', 'manager', 'reception', 'kitchen', 'room_service', 'housekeeping', 'maintenance']
    )
  );

DROP POLICY IF EXISTS "hotels_super_admin_insert" ON public.hotels;
CREATE POLICY "hotels_super_admin_insert"
  ON public.hotels FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "hotels_manager_update" ON public.hotels;
CREATE POLICY "hotels_manager_update"
  ON public.hotels FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "hotels_super_admin_delete" ON public.hotels;
CREATE POLICY "hotels_super_admin_delete"
  ON public.hotels FOR DELETE
  TO authenticated
  USING (public.is_super_admin());

-- 3.2 public.hotel_private_config (ZERO anon access — protects wifi_password)
DROP POLICY IF EXISTS "hotel_private_config_staff_select" ON public.hotel_private_config;
CREATE POLICY "hotel_private_config_staff_select"
  ON public.hotel_private_config FOR SELECT
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

DROP POLICY IF EXISTS "hotel_private_config_staff_insert" ON public.hotel_private_config;
CREATE POLICY "hotel_private_config_staff_insert"
  ON public.hotel_private_config FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "hotel_private_config_staff_update" ON public.hotel_private_config;
CREATE POLICY "hotel_private_config_staff_update"
  ON public.hotel_private_config FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

-- 3.3 public.staff_memberships (ZERO anon access)
DROP POLICY IF EXISTS "staff_memberships_select" ON public.staff_memberships;
CREATE POLICY "staff_memberships_select"
  ON public.staff_memberships FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.is_super_admin()
    OR (hotel_id IS NOT NULL AND public.has_hotel_role(hotel_id, ARRAY['manager']))
  );

DROP POLICY IF EXISTS "staff_memberships_insert" ON public.staff_memberships;
CREATE POLICY "staff_memberships_insert"
  ON public.staff_memberships FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      hotel_id IS NOT NULL
      AND role <> 'super_admin'
      AND public.has_hotel_role(hotel_id, ARRAY['manager'])
    )
  );

DROP POLICY IF EXISTS "staff_memberships_update" ON public.staff_memberships;
CREATE POLICY "staff_memberships_update"
  ON public.staff_memberships FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      hotel_id IS NOT NULL
      AND role <> 'super_admin'
      AND public.has_hotel_role(hotel_id, ARRAY['manager'])
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      hotel_id IS NOT NULL
      AND role <> 'super_admin'
      AND public.has_hotel_role(hotel_id, ARRAY['manager'])
    )
  );

DROP POLICY IF EXISTS "staff_memberships_delete" ON public.staff_memberships;
CREATE POLICY "staff_memberships_delete"
  ON public.staff_memberships FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin()
    OR (
      hotel_id IS NOT NULL
      AND role <> 'super_admin'
      AND public.has_hotel_role(hotel_id, ARRAY['manager'])
    )
  );

-- 3.4 public.room_categories (Public read for active hotels)
DROP POLICY IF EXISTS "room_categories_public_read" ON public.room_categories;
CREATE POLICY "room_categories_public_read"
  ON public.room_categories FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = room_categories.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "room_categories_manager_insert" ON public.room_categories;
CREATE POLICY "room_categories_manager_insert"
  ON public.room_categories FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "room_categories_manager_update" ON public.room_categories;
CREATE POLICY "room_categories_manager_update"
  ON public.room_categories FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "room_categories_manager_delete" ON public.room_categories;
CREATE POLICY "room_categories_manager_delete"
  ON public.room_categories FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.5 public.rooms (ZERO anon access — protects guest names and room occupancy)
DROP POLICY IF EXISTS "rooms_staff_select" ON public.rooms;
CREATE POLICY "rooms_staff_select"
  ON public.rooms FOR SELECT
  TO authenticated
  USING (
    public.has_hotel_role(
      hotel_id,
      ARRAY['super_admin', 'manager', 'reception', 'kitchen', 'room_service', 'housekeeping', 'maintenance']
    )
  );

DROP POLICY IF EXISTS "rooms_manager_insert" ON public.rooms;
CREATE POLICY "rooms_manager_insert"
  ON public.rooms FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "rooms_staff_update" ON public.rooms;
CREATE POLICY "rooms_staff_update"
  ON public.rooms FOR UPDATE
  TO authenticated
  USING (
    public.has_hotel_role(
      hotel_id,
      ARRAY['super_admin', 'manager', 'reception', 'housekeeping', 'maintenance']
    )
  )
  WITH CHECK (
    public.has_hotel_role(
      hotel_id,
      ARRAY['super_admin', 'manager', 'reception', 'housekeeping', 'maintenance']
    )
  );

DROP POLICY IF EXISTS "rooms_manager_delete" ON public.rooms;
CREATE POLICY "rooms_manager_delete"
  ON public.rooms FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.6 public.stay_sessions (ZERO anon access)
DROP POLICY IF EXISTS "stay_sessions_staff_select" ON public.stay_sessions;
CREATE POLICY "stay_sessions_staff_select"
  ON public.stay_sessions FOR SELECT
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

DROP POLICY IF EXISTS "stay_sessions_staff_insert" ON public.stay_sessions;
CREATE POLICY "stay_sessions_staff_insert"
  ON public.stay_sessions FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

DROP POLICY IF EXISTS "stay_sessions_staff_update" ON public.stay_sessions;
CREATE POLICY "stay_sessions_staff_update"
  ON public.stay_sessions FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

-- 3.6b public.stay_session_tokens (ZERO anon access — multi-device token registry)
DROP POLICY IF EXISTS "stay_session_tokens_staff_select" ON public.stay_session_tokens;
CREATE POLICY "stay_session_tokens_staff_select"
  ON public.stay_session_tokens FOR SELECT
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

DROP POLICY IF EXISTS "stay_session_tokens_staff_update" ON public.stay_session_tokens;
CREATE POLICY "stay_session_tokens_staff_update"
  ON public.stay_session_tokens FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

-- 3.7 public.guest_requests (ZERO direct anon access; strictly department-scoped)
DROP POLICY IF EXISTS "guest_requests_staff_select" ON public.guest_requests;
CREATE POLICY "guest_requests_staff_select"
  ON public.guest_requests FOR SELECT
  TO authenticated
  USING (public.can_access_guest_request(hotel_id, department, kind, status, title));

DROP POLICY IF EXISTS "guest_requests_staff_update" ON public.guest_requests;
CREATE POLICY "guest_requests_staff_update"
  ON public.guest_requests FOR UPDATE
  TO authenticated
  USING (public.can_access_guest_request(hotel_id, department, kind, status, title))
  WITH CHECK (
    public.has_hotel_role(
      hotel_id,
      ARRAY['super_admin', 'manager', 'reception', 'kitchen', 'room_service', 'housekeeping', 'maintenance']
    )
  );

-- 3.8 public.menu_items (Public read for active hotels; kitchen can toggle availability)
DROP POLICY IF EXISTS "menu_items_public_read" ON public.menu_items;
CREATE POLICY "menu_items_public_read"
  ON public.menu_items FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = menu_items.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "menu_items_manager_insert" ON public.menu_items;
CREATE POLICY "menu_items_manager_insert"
  ON public.menu_items FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "menu_items_staff_update" ON public.menu_items;
CREATE POLICY "menu_items_staff_update"
  ON public.menu_items FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'kitchen']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'kitchen']));

DROP POLICY IF EXISTS "menu_items_manager_delete" ON public.menu_items;
CREATE POLICY "menu_items_manager_delete"
  ON public.menu_items FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.9 public.upsell_items
DROP POLICY IF EXISTS "upsell_items_public_read" ON public.upsell_items;
CREATE POLICY "upsell_items_public_read"
  ON public.upsell_items FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = upsell_items.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "upsell_items_manager_insert" ON public.upsell_items;
CREATE POLICY "upsell_items_manager_insert"
  ON public.upsell_items FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "upsell_items_manager_update" ON public.upsell_items;
CREATE POLICY "upsell_items_manager_update"
  ON public.upsell_items FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "upsell_items_manager_delete" ON public.upsell_items;
CREATE POLICY "upsell_items_manager_delete"
  ON public.upsell_items FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.10 public.hotel_events
DROP POLICY IF EXISTS "hotel_events_public_read" ON public.hotel_events;
CREATE POLICY "hotel_events_public_read"
  ON public.hotel_events FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = hotel_events.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "hotel_events_manager_insert" ON public.hotel_events;
CREATE POLICY "hotel_events_manager_insert"
  ON public.hotel_events FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "hotel_events_manager_update" ON public.hotel_events;
CREATE POLICY "hotel_events_manager_update"
  ON public.hotel_events FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "hotel_events_manager_delete" ON public.hotel_events;
CREATE POLICY "hotel_events_manager_delete"
  ON public.hotel_events FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.11 public.city_guide_places
DROP POLICY IF EXISTS "city_guide_places_public_read" ON public.city_guide_places;
CREATE POLICY "city_guide_places_public_read"
  ON public.city_guide_places FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = city_guide_places.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "city_guide_places_manager_insert" ON public.city_guide_places;
CREATE POLICY "city_guide_places_manager_insert"
  ON public.city_guide_places FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "city_guide_places_manager_update" ON public.city_guide_places;
CREATE POLICY "city_guide_places_manager_update"
  ON public.city_guide_places FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "city_guide_places_manager_delete" ON public.city_guide_places;
CREATE POLICY "city_guide_places_manager_delete"
  ON public.city_guide_places FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.12 public.faq_items
DROP POLICY IF EXISTS "faq_items_public_read" ON public.faq_items;
CREATE POLICY "faq_items_public_read"
  ON public.faq_items FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.hotels h
      WHERE h.id = faq_items.hotel_id AND h.is_active = true
    )
  );

DROP POLICY IF EXISTS "faq_items_manager_insert" ON public.faq_items;
CREATE POLICY "faq_items_manager_insert"
  ON public.faq_items FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "faq_items_manager_update" ON public.faq_items;
CREATE POLICY "faq_items_manager_update"
  ON public.faq_items FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "faq_items_manager_delete" ON public.faq_items;
CREATE POLICY "faq_items_manager_delete"
  ON public.faq_items FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- 3.13 public.direct_bookings (ZERO anon SELECT; public creation via RPC only)
DROP POLICY IF EXISTS "direct_bookings_staff_select" ON public.direct_bookings;
CREATE POLICY "direct_bookings_staff_select"
  ON public.direct_bookings FOR SELECT
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

DROP POLICY IF EXISTS "direct_bookings_staff_update" ON public.direct_bookings;
CREATE POLICY "direct_bookings_staff_update"
  ON public.direct_bookings FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager', 'reception']));

-- 3.14 public.audit_logs (ZERO anon access; append-only; read for manager/super_admin only)
DROP POLICY IF EXISTS "audit_logs_manager_select" ON public.audit_logs;
CREATE POLICY "audit_logs_manager_select"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR (hotel_id IS NOT NULL AND public.has_hotel_role(hotel_id, ARRAY['manager']))
  );

-- ============================================================================
-- 4. Production SECURITY DEFINER RPCs
-- ============================================================================

-- 4.0 Internal helper: resolve active multi-device stay session (QR master token OR PIN device token)
CREATE OR REPLACE FUNCTION public.resolve_active_stay_session(
  p_hotel_slug text,
  p_room_number text,
  p_stay_token text
)
RETURNS TABLE (
  hotel_id uuid,
  room_id uuid,
  room_number text,
  room_floor int,
  room_category_id uuid,
  room_status text,
  room_dnd_enabled boolean,
  stay_session_id uuid,
  guest_name text,
  check_in_date date,
  check_out_date date,
  expires_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hotel public.hotels%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_session public.stay_sessions%ROWTYPE;
  v_token_hash text;
BEGIN
  IF p_stay_token IS NULL OR length(trim(p_stay_token)) < 16 THEN
    RAISE EXCEPTION 'INVALID_STAY_TOKEN' USING ERRCODE = '28000';
  END IF;

  v_token_hash := encode(digest(trim(p_stay_token), 'sha256'), 'hex');

  SELECT * INTO v_hotel
  FROM public.hotels
  WHERE slug = lower(trim(p_hotel_slug)) AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HOTEL_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE public.rooms.hotel_id = v_hotel.id
    AND lower(public.rooms.room_number) = lower(trim(p_room_number));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT s.* INTO v_session
  FROM public.stay_sessions s
  WHERE s.hotel_id = v_hotel.id
    AND s.room_id = v_room.id
    AND s.is_active = true
    AND s.revoked_at IS NULL
    AND s.expires_at > now()
    AND (
      s.token_hash = v_token_hash
      OR EXISTS (
        SELECT 1
        FROM public.stay_session_tokens t
        WHERE t.stay_session_id = s.id
          AND t.hotel_id = s.hotel_id
          AND t.token_hash = v_token_hash
          AND t.revoked_at IS NULL
          AND t.expires_at > now()
      )
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'STAY_SESSION_UNAUTHORIZED_OR_EXPIRED' USING ERRCODE = '28000';
  END IF;

  RETURN QUERY SELECT
    v_hotel.id,
    v_room.id,
    v_room.room_number,
    v_room.floor,
    v_room.category_id,
    v_room.status,
    v_room.dnd_enabled,
    v_session.id,
    v_session.guest_name,
    v_session.check_in_date,
    v_session.check_out_date,
    v_session.expires_at;
END;
$$;

REVOKE ALL ON FUNCTION public.resolve_active_stay_session(text, text, text) FROM PUBLIC;

-- 4.0b Lightweight validation RPC for Edge Functions (service_role only)
CREATE OR REPLACE FUNCTION public.validate_guest_stay_token(
  p_hotel_slug text,
  p_room_number text,
  p_stay_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_ctx record;
BEGIN
  SELECT * INTO v_ctx
  FROM public.resolve_active_stay_session(p_hotel_slug, p_room_number, p_stay_token);

  RETURN jsonb_build_object(
    'hotel_id', v_ctx.hotel_id,
    'room_id', v_ctx.room_id,
    'room_number', v_ctx.room_number,
    'stay_session_id', v_ctx.stay_session_id,
    'expires_at', v_ctx.expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_guest_stay_token(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.validate_guest_stay_token(text, text, text) TO service_role;

-- 4.1 Verify guest room PIN (5-attempt / 15-min lockout) and issue per-device token
CREATE OR REPLACE FUNCTION public.verify_guest_stay_pin(
  p_hotel_slug text,
  p_room_number text,
  p_pin text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hotel public.hotels%ROWTYPE;
  v_room public.rooms%ROWTYPE;
  v_session public.stay_sessions%ROWTYPE;
  v_private public.hotel_private_config%ROWTYPE;
  v_new_token text;
  v_new_token_hash text;
  v_next_failures int;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4,8}$' THEN
    RAISE EXCEPTION 'INVALID_PIN_FORMAT: Numeric PIN required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_hotel
  FROM public.hotels
  WHERE slug = lower(trim(p_hotel_slug)) AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HOTEL_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE hotel_id = v_hotel.id AND lower(room_number) = lower(trim(p_room_number));

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_session
  FROM public.stay_sessions
  WHERE hotel_id = v_hotel.id
    AND room_id = v_room.id
    AND is_active = true
    AND revoked_at IS NULL
    AND expires_at > now()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NO_ACTIVE_STAY_SESSION' USING ERRCODE = '28000';
  END IF;

  IF v_session.locked_until IS NOT NULL AND v_session.locked_until > now() THEN
    RAISE EXCEPTION 'PIN_LOCKED: Too many failed attempts. Retry after %', v_session.locked_until
      USING ERRCODE = '28000';
  END IF;

  IF crypt(trim(p_pin), v_session.pin_hash) <> v_session.pin_hash THEN
    v_next_failures := v_session.failed_pin_attempts + 1;
    UPDATE public.stay_sessions
    SET
      failed_pin_attempts = v_next_failures,
      locked_until = CASE WHEN v_next_failures >= 5 THEN now() + INTERVAL '15 minutes' ELSE NULL END
    WHERE id = v_session.id;

    RAISE EXCEPTION 'INVALID_PIN: % attempts remaining', GREATEST(0, 5 - v_next_failures)
      USING ERRCODE = '28000';
  END IF;

  v_new_token := encode(gen_random_bytes(32), 'hex');
  v_new_token_hash := encode(digest(v_new_token, 'sha256'), 'hex');

  UPDATE public.stay_sessions
  SET
    failed_pin_attempts = 0,
    locked_until = NULL
  WHERE id = v_session.id;

  -- Preserve master QR token and all other verified devices in the same suite
  INSERT INTO public.stay_session_tokens (
    stay_session_id,
    hotel_id,
    token_hash,
    auth_method,
    expires_at
  ) VALUES (
    v_session.id,
    v_hotel.id,
    v_new_token_hash,
    'pin',
    v_session.expires_at
  );

  -- Cap concurrent active PIN device tokens per stay session to 10 (revoke oldest extras)
  UPDATE public.stay_session_tokens
  SET revoked_at = now()
  WHERE id IN (
    SELECT id
    FROM public.stay_session_tokens
    WHERE stay_session_id = v_session.id
      AND auth_method = 'pin'
      AND revoked_at IS NULL
    ORDER BY created_at DESC
    OFFSET 10
  );

  SELECT * INTO v_private
  FROM public.hotel_private_config
  WHERE hotel_id = v_hotel.id;

  RETURN jsonb_build_object(
    'stay_session_id', v_session.id,
    'stay_token', v_new_token,
    'hotel_id', v_hotel.id,
    'guest_name', v_session.guest_name,
    'check_in_date', v_session.check_in_date,
    'check_out_date', v_session.check_out_date,
    'expires_at', v_session.expires_at,
    'room', jsonb_build_object(
      'id', v_room.id,
      'room_number', v_room.room_number,
      'floor', v_room.floor,
      'category_id', v_room.category_id,
      'status', v_room.status,
      'dnd_enabled', v_room.dnd_enabled
    ),
    'wifi_ssid', coalesce(v_private.wifi_ssid, ''),
    'wifi_password', coalesce(v_private.wifi_password, '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_guest_stay_pin(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_guest_stay_pin(text, text, text) TO anon, authenticated;

-- 4.2 Load authenticated guest portal session + own requests (fixes LiveRequestTracker SELECT gap)
CREATE OR REPLACE FUNCTION public.get_guest_portal_session(
  p_hotel_slug text,
  p_room_number text,
  p_stay_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_ctx record;
  v_private public.hotel_private_config%ROWTYPE;
  v_requests jsonb;
BEGIN
  SELECT * INTO v_ctx
  FROM public.resolve_active_stay_session(p_hotel_slug, p_room_number, p_stay_token);

  SELECT * INTO v_private
  FROM public.hotel_private_config
  WHERE hotel_id = v_ctx.hotel_id;

  SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.created_at DESC), '[]'::jsonb)
  INTO v_requests
  FROM (
    SELECT
      id,
      hotel_id,
      room_id,
      room_number,
      stay_session_id,
      kind,
      department,
      status,
      title,
      original_lang,
      original_text,
      translated_lang,
      translated_text,
      items,
      maintenance_category,
      photo_path,
      upsell_offer_id,
      upsell_category,
      amount,
      accepted_at,
      completed_at,
      created_at,
      updated_at
    FROM public.guest_requests
    WHERE stay_session_id = v_ctx.stay_session_id
    ORDER BY created_at DESC
    LIMIT 100
  ) r;

  RETURN jsonb_build_object(
    'stay_session_id', v_ctx.stay_session_id,
    'hotel_id', v_ctx.hotel_id,
    'guest_name', v_ctx.guest_name,
    'check_in_date', v_ctx.check_in_date,
    'check_out_date', v_ctx.check_out_date,
    'expires_at', v_ctx.expires_at,
    'room', jsonb_build_object(
      'id', v_ctx.room_id,
      'room_number', v_ctx.room_number,
      'floor', v_ctx.room_floor,
      'category_id', v_ctx.room_category_id,
      'status', v_ctx.room_status,
      'dnd_enabled', v_ctx.room_dnd_enabled
    ),
    'wifi_ssid', coalesce(v_private.wifi_ssid, ''),
    'wifi_password', coalesce(v_private.wifi_password, ''),
    'requests', v_requests
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_guest_portal_session(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_guest_portal_session(text, text, text) TO anon, authenticated;

-- 4.3 Submit guest request with stay-session verification & idempotency
CREATE OR REPLACE FUNCTION public.submit_guest_request(
  p_hotel_slug text,
  p_room_number text,
  p_stay_token text,
  p_kind text,
  p_department text,
  p_title jsonb,
  p_original_text text,
  p_items jsonb DEFAULT NULL,
  p_photo_path text DEFAULT NULL,
  p_amount numeric DEFAULT NULL,
  p_idempotency_key text DEFAULT NULL,
  p_original_lang text DEFAULT 'ar',
  p_translated_lang text DEFAULT 'en',
  p_translated_text text DEFAULT '',
  p_maintenance_category text DEFAULT NULL,
  p_upsell_offer_id uuid DEFAULT NULL,
  p_upsell_category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_ctx record;
  v_existing public.guest_requests%ROWTYPE;
  v_inserted public.guest_requests%ROWTYPE;
  v_idem text;
BEGIN
  SELECT * INTO v_ctx
  FROM public.resolve_active_stay_session(p_hotel_slug, p_room_number, p_stay_token);

  v_idem := NULLIF(trim(coalesce(p_idempotency_key, '')), '');

  -- Idempotency check: return existing row on retry
  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.guest_requests
    WHERE stay_session_id = v_ctx.stay_session_id AND idempotency_key = v_idem;

    IF FOUND THEN
      RETURN to_jsonb(v_existing);
    END IF;
  END IF;

  INSERT INTO public.guest_requests (
    hotel_id,
    room_id,
    room_number,
    stay_session_id,
    kind,
    department,
    status,
    title,
    original_lang,
    original_text,
    translated_lang,
    translated_text,
    items,
    maintenance_category,
    photo_path,
    upsell_offer_id,
    upsell_category,
    amount,
    idempotency_key
  ) VALUES (
    v_ctx.hotel_id,
    v_ctx.room_id,
    v_ctx.room_number,
    v_ctx.stay_session_id,
    p_kind,
    p_department,
    'received',
    coalesce(p_title, '{}'::jsonb),
    p_original_lang,
    left(trim(p_original_text), 500),
    p_translated_lang,
    coalesce(p_translated_text, ''),
    p_items,
    p_maintenance_category,
    NULLIF(trim(coalesce(p_photo_path, '')), ''),
    p_upsell_offer_id,
    p_upsell_category,
    p_amount,
    v_idem
  )
  RETURNING * INTO v_inserted;

  RETURN to_jsonb(v_inserted);
END;
$$;

REVOKE ALL ON FUNCTION public.submit_guest_request(
  text, text, text, text, text, jsonb, text, jsonb, text, numeric, text, text, text, text, text, uuid, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_guest_request(
  text, text, text, text, text, jsonb, text, jsonb, text, numeric, text, text, text, text, text, uuid, text
) TO anon, authenticated;

-- 4.4 Toggle guest Do Not Disturb (DND) status
CREATE OR REPLACE FUNCTION public.toggle_guest_dnd(
  p_hotel_slug text,
  p_room_number text,
  p_stay_token text,
  p_dnd boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_ctx record;
  v_room public.rooms%ROWTYPE;
BEGIN
  SELECT * INTO v_ctx
  FROM public.resolve_active_stay_session(p_hotel_slug, p_room_number, p_stay_token);

  UPDATE public.rooms
  SET
    dnd_enabled = coalesce(p_dnd, false),
    status = CASE
      WHEN coalesce(p_dnd, false) THEN 'do_not_disturb'
      WHEN status = 'do_not_disturb' THEN 'occupied'
      ELSE status
    END
  WHERE id = v_ctx.room_id
  RETURNING * INTO v_room;

  RETURN jsonb_build_object(
    'room_id', v_room.id,
    'room_number', v_room.room_number,
    'status', v_room.status,
    'dnd_enabled', v_room.dnd_enabled
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_guest_dnd(text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_guest_dnd(text, text, text, boolean) TO anon, authenticated;

-- 4.5 Check-in room session (authenticated reception/manager/super_admin ONLY)
CREATE OR REPLACE FUNCTION public.checkin_room_session(
  p_hotel_id uuid,
  p_room_id uuid,
  p_guest_name text,
  p_check_in_date date,
  p_check_out_date date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role text;
  v_room public.rooms%ROWTYPE;
  v_pin text;
  v_token text;
  v_pin_hash text;
  v_token_hash text;
  v_expires_at timestamptz;
  v_session_id uuid;
BEGIN
  v_actor_id := (SELECT auth.uid());
  IF v_actor_id IS NULL OR NOT public.has_hotel_role(p_hotel_id, ARRAY['super_admin', 'manager', 'reception']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reception, manager, or super_admin may check in rooms'
      USING ERRCODE = '42501';
  END IF;

  IF p_check_out_date < p_check_in_date THEN
    RAISE EXCEPTION 'INVALID_DATES: check_out_date must be on or after check_in_date'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id AND hotel_id = p_hotel_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Revoke any lingering active session and all its device tokens for this room
  UPDATE public.stay_session_tokens
  SET revoked_at = now()
  WHERE stay_session_id IN (
    SELECT id FROM public.stay_sessions WHERE room_id = p_room_id AND is_active = true
  )
    AND revoked_at IS NULL;

  UPDATE public.stay_sessions
  SET is_active = false, revoked_at = now()
  WHERE room_id = p_room_id AND is_active = true;

  -- Cryptographically random 6-digit PIN + 32-byte stay token (returned ONCE)
  v_pin := lpad((((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint) & 2147483647) % 1000000)::text, 6, '0');
  v_token := encode(gen_random_bytes(32), 'hex');
  v_pin_hash := crypt(v_pin, gen_salt('bf'));
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');
  v_expires_at := (p_check_out_date::timestamp + INTERVAL '14 hours') AT TIME ZONE 'UTC';

  INSERT INTO public.stay_sessions (
    hotel_id,
    room_id,
    guest_name,
    check_in_date,
    check_out_date,
    pin_hash,
    token_hash,
    is_active,
    expires_at,
    created_by
  ) VALUES (
    p_hotel_id,
    p_room_id,
    trim(p_guest_name),
    p_check_in_date,
    p_check_out_date,
    v_pin_hash,
    v_token_hash,
    true,
    v_expires_at,
    v_actor_id
  )
  RETURNING id INTO v_session_id;

  UPDATE public.rooms
  SET
    status = 'occupied',
    dnd_enabled = false,
    current_guest_name = trim(p_guest_name),
    check_out_date = p_check_out_date
  WHERE id = p_room_id;

  SELECT role INTO v_actor_role
  FROM public.staff_memberships
  WHERE user_id = v_actor_id AND is_active = true AND (role = 'super_admin' OR hotel_id = p_hotel_id)
  ORDER BY CASE WHEN role = 'super_admin' THEN 1 ELSE 2 END
  LIMIT 1;

  INSERT INTO public.audit_logs (
    hotel_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    p_hotel_id,
    v_actor_id,
    coalesce(v_actor_role, 'staff'),
    'CHECKIN_ROOM_SESSION',
    'stay_sessions',
    v_session_id::text,
    jsonb_build_object(
      'room_id', p_room_id,
      'room_number', v_room.room_number,
      'check_in_date', p_check_in_date,
      'check_out_date', p_check_out_date
    )
  );

  RETURN jsonb_build_object(
    'stay_session_id', v_session_id,
    'room_id', p_room_id,
    'room_number', v_room.room_number,
    'pin', v_pin,
    'stay_token', v_token,
    'expires_at', v_expires_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.checkin_room_session(uuid, uuid, text, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkin_room_session(uuid, uuid, text, date, date) TO authenticated;

-- 4.6 Check-out room session (immediately revokes active session)
CREATE OR REPLACE FUNCTION public.checkout_room_session(
  p_hotel_id uuid,
  p_room_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_actor_id uuid;
  v_actor_role text;
  v_room public.rooms%ROWTYPE;
  v_revoked_count int;
BEGIN
  v_actor_id := (SELECT auth.uid());
  IF v_actor_id IS NULL OR NOT public.has_hotel_role(p_hotel_id, ARRAY['super_admin', 'manager', 'reception']) THEN
    RAISE EXCEPTION 'FORBIDDEN: Only reception, manager, or super_admin may check out rooms'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_room
  FROM public.rooms
  WHERE id = p_room_id AND hotel_id = p_hotel_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ROOM_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  -- Revoke all linked multi-device tokens AND the parent stay session atomically
  UPDATE public.stay_session_tokens
  SET revoked_at = now()
  WHERE stay_session_id IN (
    SELECT id FROM public.stay_sessions
    WHERE hotel_id = p_hotel_id AND room_id = p_room_id AND is_active = true
  )
    AND revoked_at IS NULL;

  UPDATE public.stay_sessions
  SET is_active = false, revoked_at = now()
  WHERE hotel_id = p_hotel_id AND room_id = p_room_id AND is_active = true;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

  UPDATE public.rooms
  SET
    status = 'needs_cleaning',
    dnd_enabled = false,
    current_guest_name = NULL,
    check_out_date = NULL
  WHERE id = p_room_id;

  SELECT role INTO v_actor_role
  FROM public.staff_memberships
  WHERE user_id = v_actor_id AND is_active = true AND (role = 'super_admin' OR hotel_id = p_hotel_id)
  ORDER BY CASE WHEN role = 'super_admin' THEN 1 ELSE 2 END
  LIMIT 1;

  INSERT INTO public.audit_logs (
    hotel_id, actor_user_id, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    p_hotel_id,
    v_actor_id,
    coalesce(v_actor_role, 'staff'),
    'CHECKOUT_ROOM_SESSION',
    'rooms',
    p_room_id::text,
    jsonb_build_object(
      'room_number', v_room.room_number,
      'revoked_sessions', v_revoked_count
    )
  );

  RETURN jsonb_build_object(
    'room_id', p_room_id,
    'room_number', v_room.room_number,
    'status', 'needs_cleaning',
    'revoked_sessions', v_revoked_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.checkout_room_session(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_room_session(uuid, uuid) TO authenticated;

-- 4.7 Create direct booking (public RPC with feature-flag gate, server pricing & idempotency)
CREATE OR REPLACE FUNCTION public.create_direct_booking(
  p_hotel_slug text,
  p_category_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_check_in_date date,
  p_check_out_date date,
  p_guests_count int,
  p_payment_provider text,
  p_promo_code text DEFAULT NULL,
  p_policy_accepted boolean DEFAULT false,
  p_idempotency_key text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_hotel public.hotels%ROWTYPE;
  v_category public.room_categories%ROWTYPE;
  v_existing public.direct_bookings%ROWTYPE;
  v_created public.direct_bookings%ROWTYPE;
  v_nights int;
  v_subtotal numeric(10, 2);
  v_discount_rate numeric(5, 4) := 0;
  v_discount numeric(10, 2);
  v_taxable numeric(10, 2);
  v_vat numeric(10, 2);
  v_total numeric(10, 2);
  v_booking_ref text;
  v_promo text;
  v_idem text;
BEGIN
  IF NOT coalesce(p_policy_accepted, false) THEN
    RAISE EXCEPTION 'POLICY_REQUIRED: Guest must accept hotel policy' USING ERRCODE = '22023';
  END IF;

  IF p_check_out_date <= p_check_in_date THEN
    RAISE EXCEPTION 'INVALID_DATES: check_out_date must be after check_in_date' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_hotel
  FROM public.hotels
  WHERE slug = lower(trim(p_hotel_slug)) AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'HOTEL_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF NOT coalesce((v_hotel.feature_flags ->> 'enablePublicBookingWebsite')::boolean, false) THEN
    RAISE EXCEPTION 'BOOKING_DISABLED: Public booking website is not enabled for this hotel'
      USING ERRCODE = '42501';
  END IF;

  v_idem := NULLIF(trim(coalesce(p_idempotency_key, '')), '');
  IF v_idem IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.direct_bookings
    WHERE hotel_id = v_hotel.id AND idempotency_key = v_idem;

    IF FOUND THEN
      RETURN jsonb_build_object(
        'booking_id', v_existing.id,
        'booking_ref', v_existing.booking_ref,
        'total_amount', v_existing.total_amount,
        'booking_status', v_existing.booking_status,
        'payment_status', v_existing.payment_status
      );
    END IF;
  END IF;

  SELECT * INTO v_category
  FROM public.room_categories
  WHERE id = p_category_id AND hotel_id = v_hotel.id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CATEGORY_NOT_FOUND' USING ERRCODE = 'P0002';
  END IF;

  IF p_guests_count < 1 OR p_guests_count > v_category.capacity THEN
    RAISE EXCEPTION 'INVALID_GUESTS_COUNT: Must be between 1 and %', v_category.capacity
      USING ERRCODE = '22023';
  END IF;

  v_nights := (p_check_out_date - p_check_in_date);
  v_subtotal := round(v_category.nightly_rate * v_nights, 2);

  v_promo := upper(NULLIF(trim(coalesce(p_promo_code, '')), ''));
  IF v_promo = 'ROYAL15' THEN
    v_discount_rate := 0.15;
  ELSIF v_promo = 'WELCOME10' THEN
    v_discount_rate := 0.10;
  ELSE
    v_promo := NULL;
  END IF;

  v_discount := round(v_subtotal * v_discount_rate, 2);
  v_taxable := v_subtotal - v_discount;
  v_vat := round(v_taxable * 0.15, 2);
  v_total := v_taxable + v_vat;

  v_booking_ref := 'BK-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));

  INSERT INTO public.direct_bookings (
    hotel_id,
    booking_ref,
    category_id,
    guest_name,
    guest_email,
    guest_phone,
    check_in_date,
    check_out_date,
    nights,
    guests_count,
    promo_code,
    subtotal,
    discount_amount,
    vat_amount,
    total_amount,
    payment_provider,
    payment_status,
    booking_status,
    policy_accepted,
    idempotency_key
  ) VALUES (
    v_hotel.id,
    v_booking_ref,
    v_category.id,
    trim(p_guest_name),
    lower(trim(p_guest_email)),
    trim(p_guest_phone),
    p_check_in_date,
    p_check_out_date,
    v_nights,
    p_guests_count,
    v_promo,
    v_subtotal,
    v_discount,
    v_vat,
    v_total,
    p_payment_provider,
    'pending_payment',
    'pending',
    true,
    v_idem
  )
  RETURNING * INTO v_created;

  RETURN jsonb_build_object(
    'booking_id', v_created.id,
    'booking_ref', v_created.booking_ref,
    'total_amount', v_created.total_amount,
    'booking_status', v_created.booking_status,
    'payment_status', v_created.payment_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_direct_booking(
  text, uuid, text, text, text, date, date, int, text, text, boolean, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_direct_booking(
  text, uuid, text, text, text, date, date, int, text, text, boolean, text
) TO anon, authenticated;
