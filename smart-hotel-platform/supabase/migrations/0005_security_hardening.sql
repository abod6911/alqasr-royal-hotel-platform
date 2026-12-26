-- ============================================================================
-- Phase 3 — Migration 0005: Security Hardening (Items #2, #4, #5, #6, #8, #11)
-- Closes audit findings:
--   - #2  IDOR on p_photo_path in submit_guest_request (strict session prefix)
--   - #4  Column-level protection triggers on hotels, menu_items, guest_requests
--   - #5  Server-side authoritative pricing in submit_guest_request (ignores client p_amount/unitPrice)
--   - #6  Strict positive integer quantity checks (1..20, max 30 lines)
--   - #8  promo_codes table with RLS + atomic SELECT ... FOR UPDATE redemption
--   - #11 Anti-flood rate limits inside create_direct_booking
-- ============================================================================

-- ============================================================================
-- 1. public.promo_codes (Replaces hardcoded promo codes; prevents reuse & race)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.promo_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (char_length(trim(code)) >= 3 AND char_length(trim(code)) <= 32),
  discount_rate NUMERIC(5, 4) NOT NULL CHECK (discount_rate > 0 AND discount_rate <= 0.50),
  max_uses INT CHECK (max_uses IS NULL OR max_uses >= 1),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  per_email_limit INT NOT NULL DEFAULT 1 CHECK (per_email_limit >= 1),
  valid_from TIMESTAMPTZ,
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT promo_codes_hotel_code_key UNIQUE (hotel_id, code),
  CONSTRAINT promo_codes_validity_chk CHECK (valid_until IS NULL OR valid_from IS NULL OR valid_until > valid_from)
);

CREATE INDEX IF NOT EXISTS promo_codes_hotel_active_idx
  ON public.promo_codes (hotel_id, is_active, upper(code));

DROP TRIGGER IF EXISTS trg_promo_codes_updated_at ON public.promo_codes;
CREATE TRIGGER trg_promo_codes_updated_at
  BEFORE UPDATE ON public.promo_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "promo_codes_manager_select" ON public.promo_codes;
CREATE POLICY "promo_codes_manager_select"
  ON public.promo_codes FOR SELECT
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "promo_codes_manager_insert" ON public.promo_codes;
CREATE POLICY "promo_codes_manager_insert"
  ON public.promo_codes FOR INSERT
  TO authenticated
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "promo_codes_manager_update" ON public.promo_codes;
CREATE POLICY "promo_codes_manager_update"
  ON public.promo_codes FOR UPDATE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']))
  WITH CHECK (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

DROP POLICY IF EXISTS "promo_codes_manager_delete" ON public.promo_codes;
CREATE POLICY "promo_codes_manager_delete"
  ON public.promo_codes FOR DELETE
  TO authenticated
  USING (public.has_hotel_role(hotel_id, ARRAY['super_admin', 'manager']));

-- Idempotently seed default promo codes for existing active hotels
INSERT INTO public.promo_codes (hotel_id, code, discount_rate, max_uses, per_email_limit, is_active)
SELECT h.id, 'ROYAL15', 0.1500, 500, 2, true
FROM public.hotels h
WHERE h.is_active = true
ON CONFLICT (hotel_id, code) DO NOTHING;

INSERT INTO public.promo_codes (hotel_id, code, discount_rate, max_uses, per_email_limit, is_active)
SELECT h.id, 'WELCOME10', 0.1000, 1000, 2, true
FROM public.hotels h
WHERE h.is_active = true
ON CONFLICT (hotel_id, code) DO NOTHING;

-- ============================================================================
-- 2. Column-Level Protection Triggers (Item #4)
--    Skipped when current_user <> 'authenticated' so SECURITY DEFINER RPCs
--    and migrations (postgres / service_role) continue to operate normally.
-- ============================================================================

-- 2a. hotels: only super_admin may modify feature_flags, is_active, or slug
-- SECURITY INVOKER so current_user reflects the calling role ('authenticated' via PostgREST,
-- vs 'postgres'/'service_role' inside SECURITY DEFINER RPCs and migrations).
CREATE OR REPLACE FUNCTION public.protect_hotels_super_admin_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NOT public.is_super_admin() THEN
      IF NEW.feature_flags IS DISTINCT FROM OLD.feature_flags THEN
        RAISE EXCEPTION 'FORBIDDEN: Only super_admin may modify feature_flags'
          USING ERRCODE = '42501';
      END IF;
      IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
        RAISE EXCEPTION 'FORBIDDEN: Only super_admin may modify is_active'
          USING ERRCODE = '42501';
      END IF;
      IF NEW.slug IS DISTINCT FROM OLD.slug THEN
        RAISE EXCEPTION 'FORBIDDEN: Only super_admin may modify slug'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_hotels_super_admin_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_hotels_super_admin_columns ON public.hotels;
CREATE TRIGGER trg_protect_hotels_super_admin_columns
  BEFORE UPDATE ON public.hotels
  FOR EACH ROW EXECUTE FUNCTION public.protect_hotels_super_admin_columns();

-- 2b. menu_items: kitchen role may ONLY toggle `available`
CREATE OR REPLACE FUNCTION public.protect_menu_items_kitchen_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF current_user = 'authenticated' AND NOT public.has_hotel_role(OLD.hotel_id, ARRAY['super_admin', 'manager']) THEN
    IF NEW.hotel_id IS DISTINCT FROM OLD.hotel_id
      OR NEW.category IS DISTINCT FROM OLD.category
      OR NEW.name IS DISTINCT FROM OLD.name
      OR NEW.description IS DISTINCT FROM OLD.description
      OR NEW.price IS DISTINCT FROM OLD.price
      OR NEW.prep_minutes IS DISTINCT FROM OLD.prep_minutes
      OR NEW.dietary_tags IS DISTINCT FROM OLD.dietary_tags
      OR NEW.image_url IS DISTINCT FROM OLD.image_url
      OR NEW.image_path IS DISTINCT FROM OLD.image_path
      OR NEW.sort_order IS DISTINCT FROM OLD.sort_order
    THEN
      RAISE EXCEPTION 'FORBIDDEN: Kitchen role may only update menu item availability'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_menu_items_kitchen_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_menu_items_kitchen_columns ON public.menu_items;
CREATE TRIGGER trg_protect_menu_items_kitchen_columns
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.protect_menu_items_kitchen_columns();

-- 2c. guest_requests: protect financial, identity, items, and photo columns from tampering
CREATE OR REPLACE FUNCTION public.protect_guest_requests_immutable_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, extensions
AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF NEW.hotel_id IS DISTINCT FROM OLD.hotel_id
      OR NEW.room_id IS DISTINCT FROM OLD.room_id
      OR NEW.room_number IS DISTINCT FROM OLD.room_number
      OR NEW.stay_session_id IS DISTINCT FROM OLD.stay_session_id
      OR NEW.kind IS DISTINCT FROM OLD.kind
      OR NEW.original_lang IS DISTINCT FROM OLD.original_lang
      OR NEW.original_text IS DISTINCT FROM OLD.original_text
      OR NEW.items IS DISTINCT FROM OLD.items
      OR NEW.photo_path IS DISTINCT FROM OLD.photo_path
      OR NEW.upsell_offer_id IS DISTINCT FROM OLD.upsell_offer_id
      OR NEW.upsell_category IS DISTINCT FROM OLD.upsell_category
      OR NEW.amount IS DISTINCT FROM OLD.amount
      OR NEW.idempotency_key IS DISTINCT FROM OLD.idempotency_key
    THEN
      RAISE EXCEPTION 'FORBIDDEN: Guest request financial and origin fields are immutable'
        USING ERRCODE = '42501';
    END IF;

    IF NOT public.has_hotel_role(OLD.hotel_id, ARRAY['super_admin', 'manager']) THEN
      IF NEW.department IS DISTINCT FROM OLD.department
        OR NEW.title IS DISTINCT FROM OLD.title
      THEN
        RAISE EXCEPTION 'FORBIDDEN: Only managers may reassign department or title'
          USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_guest_requests_immutable_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_guest_requests_immutable_columns ON public.guest_requests;
CREATE TRIGGER trg_protect_guest_requests_immutable_columns
  BEFORE UPDATE ON public.guest_requests
  FOR EACH ROW EXECUTE FUNCTION public.protect_guest_requests_immutable_columns();

-- ============================================================================
-- 3. Hardened public.submit_guest_request (Items #2, #5, #6)
--    - Enforces session-scoped maintenance photo path prefix
--    - Completely ignores client p_amount and unitPrice
--    - Validates positive integer quantities (1..20, max 30 items)
-- ============================================================================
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
  v_hotel public.hotels%ROWTYPE;
  v_existing public.guest_requests%ROWTYPE;
  v_inserted public.guest_requests%ROWTYPE;
  v_idem text;
  v_photo_path text;
  v_expected_photo_regex text;
  v_sanitized_items jsonb := NULL;
  v_computed_amount numeric(10, 2) := NULL;
  v_item jsonb;
  v_item_id_text text;
  v_item_qty_text text;
  v_item_qty int;
  v_item_notes text;
  v_menu_item public.menu_items%ROWTYPE;
  v_upsell public.upsell_items%ROWTYPE;
  v_upsell_category text := NULL;
  v_buffet_guests_match text[];
  v_buffet_guests int;
  v_breakfast_price numeric(10, 2);
BEGIN
  SELECT * INTO v_ctx
  FROM public.resolve_active_stay_session(p_hotel_slug, p_room_number, p_stay_token);

  SELECT * INTO v_hotel
  FROM public.hotels
  WHERE id = v_ctx.hotel_id;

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

  -- Item #2: Strict session-scoped validation for maintenance photo_path (blocks IDOR/traversal)
  v_photo_path := NULLIF(trim(coalesce(p_photo_path, '')), '');
  IF v_photo_path IS NOT NULL THEN
    IF p_kind <> 'maintenance' THEN
      RAISE EXCEPTION 'PHOTO_ONLY_FOR_MAINTENANCE: Photo attachments are only allowed on maintenance tickets'
        USING ERRCODE = '22023';
    END IF;

    IF position('..' in v_photo_path) > 0 OR position('\' in v_photo_path) > 0 THEN
      RAISE EXCEPTION 'INVALID_PHOTO_PATH: Path traversal not allowed'
        USING ERRCODE = '42501';
    END IF;

    v_expected_photo_regex := '^' || v_ctx.hotel_id::text
      || '/maintenance/' || v_ctx.stay_session_id::text
      || '/[0-9a-fA-F-]{36}\.(jpg|png|webp)$';

    IF v_photo_path !~ v_expected_photo_regex THEN
      RAISE EXCEPTION 'INVALID_PHOTO_PATH: Photo does not belong to this stay session'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  -- Items #5 & #6: Authoritative server-side pricing & strict quantity checks
  IF p_kind = 'room_service' AND p_items IS NOT NULL THEN
    IF jsonb_typeof(p_items) <> 'array'
      OR jsonb_array_length(p_items) < 1
      OR jsonb_array_length(p_items) > 30
    THEN
      RAISE EXCEPTION 'INVALID_ITEMS_ARRAY: Order must contain between 1 and 30 items'
        USING ERRCODE = '22023';
    END IF;

    v_sanitized_items := '[]'::jsonb;
    v_computed_amount := 0;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
    LOOP
      IF jsonb_typeof(v_item) <> 'object' THEN
        RAISE EXCEPTION 'INVALID_ITEM_ENTRY: Each item must be a JSON object'
          USING ERRCODE = '22023';
      END IF;

      v_item_id_text := trim(coalesce(v_item ->> 'menuItemId', ''));
      IF v_item_id_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        RAISE EXCEPTION 'INVALID_MENU_ITEM_ID: Valid menu item UUID required'
          USING ERRCODE = '22023';
      END IF;

      -- Validate quantity strictly as positive integer string (blocks negative, zero, decimal, NaN)
      v_item_qty_text := trim(coalesce(v_item ->> 'quantity', ''));
      IF v_item_qty_text !~ '^[0-9]+$' THEN
        RAISE EXCEPTION 'INVALID_ITEM_QUANTITY: Quantity must be a positive integer'
          USING ERRCODE = '22023';
      END IF;

      v_item_qty := v_item_qty_text::int;
      IF v_item_qty < 1 OR v_item_qty > 20 THEN
        RAISE EXCEPTION 'INVALID_ITEM_QUANTITY: Quantity must be between 1 and 20'
          USING ERRCODE = '22023';
      END IF;

      SELECT * INTO v_menu_item
      FROM public.menu_items
      WHERE id = v_item_id_text::uuid
        AND hotel_id = v_ctx.hotel_id
        AND available = true;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'MENU_ITEM_UNAVAILABLE: Item is missing or out of stock'
          USING ERRCODE = '22023';
      END IF;

      v_item_notes := left(trim(coalesce(v_item ->> 'notes', '')), 200);
      v_computed_amount := v_computed_amount + round(v_menu_item.price * v_item_qty, 2);

      v_sanitized_items := v_sanitized_items || jsonb_build_array(
        jsonb_build_object(
          'menuItemId', v_menu_item.id::text,
          'name', v_menu_item.name,
          'unitPrice', v_menu_item.price,
          'quantity', v_item_qty,
          'notes', NULLIF(v_item_notes, '')
        )
      );
    END LOOP;

  ELSIF p_kind = 'room_service' AND p_items IS NULL THEN
    -- Buffet / breakfast tray request: derive amount strictly from hotel breakfastPrice setting
    v_sanitized_items := NULL;
    IF p_department = 'kitchen' THEN
      v_buffet_guests_match := regexp_match(coalesce(p_original_text, ''), '([0-9]{1,2})\s*guests?');
      IF v_buffet_guests_match IS NULL THEN
        v_buffet_guests_match := regexp_match(coalesce(p_title ->> 'en', ''), '\(([0-9]{1,2})\)');
      END IF;

      v_breakfast_price := greatest(0, coalesce((v_hotel.public_settings ->> 'breakfastPrice')::numeric, 0));
      IF v_buffet_guests_match IS NOT NULL AND v_breakfast_price > 0 THEN
        v_buffet_guests := v_buffet_guests_match[1]::int;
        IF v_buffet_guests < 1 OR v_buffet_guests > 10 THEN
          RAISE EXCEPTION 'INVALID_BUFFET_GUESTS: Guests count must be between 1 and 10'
            USING ERRCODE = '22023';
        END IF;
        v_computed_amount := round(v_breakfast_price * v_buffet_guests, 2);
      ELSE
        v_computed_amount := NULL;
      END IF;
    ELSE
      v_computed_amount := NULL;
    END IF;

  ELSIF p_kind = 'upsell' THEN
    IF p_upsell_offer_id IS NULL THEN
      RAISE EXCEPTION 'UPSELL_OFFER_REQUIRED: upsell_offer_id is required'
        USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_upsell
    FROM public.upsell_items
    WHERE id = p_upsell_offer_id
      AND hotel_id = v_ctx.hotel_id
      AND available = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'UPSELL_OFFER_UNAVAILABLE: Offer is missing or unavailable'
        USING ERRCODE = '22023';
    END IF;

    v_computed_amount := v_upsell.price;
    v_upsell_category := v_upsell.category;
    v_sanitized_items := NULL;

  ELSE
    -- quick_request, maintenance, concierge_message carry no client-supplied price or items
    v_computed_amount := NULL;
    v_sanitized_items := NULL;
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
    v_sanitized_items,
    p_maintenance_category,
    v_photo_path,
    CASE WHEN p_kind = 'upsell' THEN p_upsell_offer_id ELSE NULL END,
    v_upsell_category,
    v_computed_amount,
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

-- ============================================================================
-- 4. Hardened public.create_direct_booking (Items #8 & #11)
--    - Anti-flood limits (3 per contact / 10 min, 30 per hotel / 10 min)
--    - Atomic promo_codes row lock (FOR UPDATE) & per-email usage limit
-- ============================================================================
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
  v_promo_row public.promo_codes%ROWTYPE;
  v_guest_email text;
  v_guest_phone text;
  v_recent_contact_count int;
  v_recent_hotel_count int;
  v_email_promo_uses int;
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

  v_guest_email := lower(trim(coalesce(p_guest_email, '')));
  v_guest_phone := trim(coalesce(p_guest_phone, ''));
  IF v_guest_email = '' OR v_guest_phone = '' OR trim(coalesce(p_guest_name, '')) = '' THEN
    RAISE EXCEPTION 'INVALID_GUEST_DETAILS: Name, email, and phone are required' USING ERRCODE = '22023';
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

  -- Item #11: Anti-flood protection on anonymous public booking endpoint
  SELECT COUNT(*) INTO v_recent_contact_count
  FROM public.direct_bookings
  WHERE hotel_id = v_hotel.id
    AND created_at > now() - INTERVAL '10 minutes'
    AND (guest_email = v_guest_email OR guest_phone = v_guest_phone);

  IF v_recent_contact_count >= 3 THEN
    RAISE EXCEPTION 'BOOKING_RATE_LIMIT: Too many booking attempts. Please wait 10 minutes'
      USING ERRCODE = 'P0001';
  END IF;

  SELECT COUNT(*) INTO v_recent_hotel_count
  FROM public.direct_bookings
  WHERE hotel_id = v_hotel.id
    AND booking_status = 'pending'
    AND created_at > now() - INTERVAL '10 minutes';

  IF v_recent_hotel_count >= 30 THEN
    RAISE EXCEPTION 'BOOKING_RATE_LIMIT: Booking service is temporarily busy. Please try again shortly'
      USING ERRCODE = 'P0001';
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

  -- Item #8: Atomic promo code lookup with row-level lock (prevents race condition & reuse)
  v_promo := upper(NULLIF(trim(coalesce(p_promo_code, '')), ''));
  IF v_promo IS NOT NULL THEN
    SELECT * INTO v_promo_row
    FROM public.promo_codes
    WHERE hotel_id = v_hotel.id
      AND upper(code) = v_promo
      AND is_active = true
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVALID_OR_EXHAUSTED_PROMO_CODE: Promo code is invalid or inactive'
        USING ERRCODE = '22023';
    END IF;

    IF (v_promo_row.valid_from IS NOT NULL AND now() < v_promo_row.valid_from)
      OR (v_promo_row.valid_until IS NOT NULL AND now() > v_promo_row.valid_until)
    THEN
      RAISE EXCEPTION 'INVALID_OR_EXHAUSTED_PROMO_CODE: Promo code is expired or not yet active'
        USING ERRCODE = '22023';
    END IF;

    IF v_promo_row.max_uses IS NOT NULL AND v_promo_row.used_count >= v_promo_row.max_uses THEN
      RAISE EXCEPTION 'INVALID_OR_EXHAUSTED_PROMO_CODE: Promo code usage limit reached'
        USING ERRCODE = '22023';
    END IF;

    SELECT COUNT(*) INTO v_email_promo_uses
    FROM public.direct_bookings
    WHERE hotel_id = v_hotel.id
      AND guest_email = v_guest_email
      AND upper(coalesce(promo_code, '')) = v_promo
      AND booking_status <> 'cancelled';

    IF v_email_promo_uses >= v_promo_row.per_email_limit THEN
      RAISE EXCEPTION 'INVALID_OR_EXHAUSTED_PROMO_CODE: Promo code already used by this email'
        USING ERRCODE = '22023';
    END IF;

    v_discount_rate := v_promo_row.discount_rate;
    v_promo := upper(v_promo_row.code);

    UPDATE public.promo_codes
    SET used_count = used_count + 1
    WHERE id = v_promo_row.id;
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
    left(trim(p_guest_name), 120),
    v_guest_email,
    left(v_guest_phone, 32),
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
