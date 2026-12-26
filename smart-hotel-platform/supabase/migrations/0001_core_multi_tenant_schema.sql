-- ============================================================================
-- Phase 1 — Migration 0001: Core Multi-Tenant Schema
-- Platform: Smart Hotel Guest Experience & Operations Platform
-- Database: PostgreSQL / Supabase (Multi-tenant via hotel_id)
-- ============================================================================

-- 1. Required Extensions
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "btree_gist" WITH SCHEMA extensions;

-- 2. Shared Utility Trigger Functions
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 3. Multi-Tenant Root: Hotels (Publicly readable safe metadata ONLY)
CREATE TABLE IF NOT EXISTS public.hotels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  name JSONB NOT NULL DEFAULT '{}'::jsonb,
  public_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  feature_flags JSONB NOT NULL DEFAULT '{
    "enablePublicBookingWebsite": false,
    "enableUpsellsModule": true,
    "enableAutoTranslation": true,
    "enableRoomPinSecurity": false,
    "enableDemoBar": false
  }'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_hotels_updated_at ON public.hotels;
CREATE TRIGGER trg_hotels_updated_at
  BEFORE UPDATE ON public.hotels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Private Hotel Config (Strictly isolated from anon reads — holds Wi-Fi password)
CREATE TABLE IF NOT EXISTS public.hotel_private_config (
  hotel_id UUID PRIMARY KEY REFERENCES public.hotels(id) ON DELETE CASCADE,
  wifi_ssid TEXT NOT NULL DEFAULT '',
  wifi_password TEXT NOT NULL DEFAULT '',
  internal_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_hotel_private_config_updated_at ON public.hotel_private_config;
CREATE TRIGGER trg_hotel_private_config_updated_at
  BEFORE UPDATE ON public.hotel_private_config
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. Staff Memberships & Role-Based Access Control (6 hotel roles + platform super_admin)
CREATE TABLE IF NOT EXISTS public.staff_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  hotel_id UUID REFERENCES public.hotels(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN (
    'super_admin',
    'manager',
    'reception',
    'kitchen',
    'room_service',
    'housekeeping',
    'maintenance'
  )),
  display_name TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT staff_memberships_scope_chk CHECK (role = 'super_admin' OR hotel_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS staff_memberships_user_hotel_uidx
  ON public.staff_memberships (user_id, hotel_id)
  WHERE hotel_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS staff_memberships_global_super_admin_uidx
  ON public.staff_memberships (user_id)
  WHERE role = 'super_admin' AND hotel_id IS NULL;

CREATE INDEX IF NOT EXISTS staff_memberships_hotel_role_idx
  ON public.staff_memberships (hotel_id, role)
  WHERE is_active = true;

DROP TRIGGER IF EXISTS trg_staff_memberships_updated_at ON public.staff_memberships;
CREATE TRIGGER trg_staff_memberships_updated_at
  BEFORE UPDATE ON public.staff_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Room Categories
CREATE TABLE IF NOT EXISTS public.room_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  name JSONB NOT NULL DEFAULT '{}'::jsonb,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  bed_type JSONB NOT NULL DEFAULT '{}'::jsonb,
  capacity INT NOT NULL DEFAULT 2 CHECK (capacity > 0),
  size_sqm INT NOT NULL DEFAULT 30 CHECK (size_sqm > 0),
  nightly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (nightly_rate >= 0),
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL DEFAULT '',
  panorama_title JSONB NOT NULL DEFAULT '{}'::jsonb,
  panorama_preset TEXT NOT NULL DEFAULT 'executive-king' CHECK (panorama_preset IN (
    'royal-suite',
    'executive-king',
    'deluxe-twin',
    'family-residence'
  )),
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT room_categories_hotel_slug_key UNIQUE (hotel_id, slug)
);

CREATE INDEX IF NOT EXISTS room_categories_hotel_sort_idx
  ON public.room_categories (hotel_id, sort_order);

DROP TRIGGER IF EXISTS trg_room_categories_updated_at ON public.room_categories;
CREATE TRIGGER trg_room_categories_updated_at
  BEFORE UPDATE ON public.room_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Physical Rooms (NO plaintext PIN column stored here)
CREATE TABLE IF NOT EXISTS public.rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_number TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.room_categories(id) ON DELETE RESTRICT,
  floor INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN (
    'available',
    'occupied',
    'pending_payment',
    'needs_cleaning',
    'do_not_disturb',
    'under_maintenance'
  )),
  dnd_enabled BOOLEAN NOT NULL DEFAULT false,
  current_guest_name TEXT,
  check_out_date DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT rooms_hotel_room_number_key UNIQUE (hotel_id, room_number)
);

CREATE INDEX IF NOT EXISTS rooms_hotel_status_idx
  ON public.rooms (hotel_id, status);

CREATE INDEX IF NOT EXISTS rooms_hotel_category_idx
  ON public.rooms (hotel_id, category_id);

DROP TRIGGER IF EXISTS trg_rooms_updated_at ON public.rooms;
CREATE TRIGGER trg_rooms_updated_at
  BEFORE UPDATE ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 8. Dynamic Guest Stay Sessions (Check-in creates, Check-out immediately revokes)
CREATE TABLE IF NOT EXISTS public.stay_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_id UUID NOT NULL REFERENCES public.rooms(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  pin_hash TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  failed_pin_attempts INT NOT NULL DEFAULT 0 CHECK (failed_pin_attempts >= 0),
  locked_until TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stay_sessions_dates_chk CHECK (check_out_date >= check_in_date)
);

-- Enforce at most ONE active session per physical room at any point in time
CREATE UNIQUE INDEX IF NOT EXISTS stay_sessions_one_active_per_room_uidx
  ON public.stay_sessions (room_id)
  WHERE is_active = true;

CREATE INDEX IF NOT EXISTS stay_sessions_hotel_room_active_idx
  ON public.stay_sessions (hotel_id, room_id)
  WHERE is_active = true;

-- 8b. Multi-Device Stay Session Tokens (supports QR + multiple PIN devices concurrently)
CREATE TABLE IF NOT EXISTS public.stay_session_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stay_session_id UUID NOT NULL REFERENCES public.stay_sessions(id) ON DELETE CASCADE,
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  auth_method TEXT NOT NULL CHECK (auth_method IN ('qr', 'pin')),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS stay_session_tokens_session_idx
  ON public.stay_session_tokens (stay_session_id);

CREATE INDEX IF NOT EXISTS stay_session_tokens_active_lookup_idx
  ON public.stay_session_tokens (stay_session_id, token_hash)
  WHERE revoked_at IS NULL;

-- 9. Guest Requests & Orders
CREATE TABLE IF NOT EXISTS public.guest_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  room_number TEXT NOT NULL,
  stay_session_id UUID REFERENCES public.stay_sessions(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN (
    'room_service',
    'quick_request',
    'maintenance',
    'upsell',
    'concierge_message'
  )),
  department TEXT NOT NULL CHECK (department IN (
    'kitchen',
    'room_service',
    'housekeeping',
    'maintenance',
    'reception'
  )),
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN (
    'received',
    'in_progress',
    'ready_for_delivery',
    'on_the_way',
    'completed',
    'approved',
    'declined'
  )),
  title JSONB NOT NULL DEFAULT '{}'::jsonb,
  original_lang TEXT NOT NULL DEFAULT 'ar' CHECK (original_lang IN ('ar', 'en', 'fr', 'tr')),
  original_text TEXT NOT NULL CHECK (char_length(original_text) > 0 AND char_length(original_text) <= 500),
  translated_lang TEXT NOT NULL DEFAULT 'en' CHECK (translated_lang IN ('ar', 'en')),
  translated_text TEXT NOT NULL DEFAULT '',
  items JSONB,
  maintenance_category TEXT CHECK (
    maintenance_category IS NULL OR
    maintenance_category IN ('ac', 'lighting', 'plumbing', 'tv_wifi', 'other')
  ),
  photo_path TEXT,
  upsell_offer_id UUID,
  upsell_category TEXT CHECK (
    upsell_category IS NULL OR
    upsell_category IN ('late_checkout', 'stay_extension', 'room_upgrade', 'occasion_package', 'paid_service')
  ),
  amount NUMERIC(10, 2) CHECK (amount IS NULL OR amount >= 0),
  idempotency_key TEXT,
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent duplicate submissions on flaky hotel Wi-Fi retries
CREATE UNIQUE INDEX IF NOT EXISTS guest_requests_session_idempotency_uidx
  ON public.guest_requests (stay_session_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS guest_requests_hotel_dept_status_created_idx
  ON public.guest_requests (hotel_id, department, status, created_at DESC);

CREATE INDEX IF NOT EXISTS guest_requests_hotel_room_created_idx
  ON public.guest_requests (hotel_id, room_number, created_at DESC);

CREATE INDEX IF NOT EXISTS guest_requests_session_created_idx
  ON public.guest_requests (stay_session_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_guest_requests_updated_at ON public.guest_requests;
CREATE TRIGGER trg_guest_requests_updated_at
  BEFORE UPDATE ON public.guest_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Anti-Spam Flood Protection Trigger: max 3 requests per 60 seconds per stay session / room
CREATE OR REPLACE FUNCTION public.prevent_guest_request_flood()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  recent_count INT;
BEGIN
  IF NEW.stay_session_id IS NOT NULL THEN
    SELECT COUNT(*) INTO recent_count
    FROM public.guest_requests
    WHERE stay_session_id = NEW.stay_session_id
      AND created_at > now() - INTERVAL '60 seconds';
  ELSE
    SELECT COUNT(*) INTO recent_count
    FROM public.guest_requests
    WHERE hotel_id = NEW.hotel_id
      AND room_number = NEW.room_number
      AND created_at > now() - INTERVAL '60 seconds';
  END IF;

  IF recent_count >= 3 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Too many requests submitted within 60 seconds'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_guest_request_flood ON public.guest_requests;
CREATE TRIGGER trg_prevent_guest_request_flood
  BEFORE INSERT ON public.guest_requests
  FOR EACH ROW EXECUTE FUNCTION public.prevent_guest_request_flood();

-- 10. Menu Items (Dining & Room Service)
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('breakfast', 'mains', 'beverages', 'desserts')),
  name JSONB NOT NULL DEFAULT '{}'::jsonb,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  prep_minutes INT NOT NULL DEFAULT 15 CHECK (prep_minutes >= 0),
  dietary_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL DEFAULT '',
  image_path TEXT,
  available BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS menu_items_hotel_category_idx
  ON public.menu_items (hotel_id, category, sort_order);

DROP TRIGGER IF EXISTS trg_menu_items_updated_at ON public.menu_items;
CREATE TRIGGER trg_menu_items_updated_at
  BEFORE UPDATE ON public.menu_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 11. Upsell Offers
CREATE TABLE IF NOT EXISTS public.upsell_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN (
    'late_checkout',
    'stay_extension',
    'room_upgrade',
    'occasion_package',
    'paid_service'
  )),
  title JSONB NOT NULL DEFAULT '{}'::jsonb,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  original_price NUMERIC(10, 2) CHECK (original_price IS NULL OR original_price >= 0),
  badge JSONB,
  image_url TEXT,
  image_path TEXT,
  available BOOLEAN NOT NULL DEFAULT true,
  requires_approval BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS upsell_items_hotel_avail_idx
  ON public.upsell_items (hotel_id, available, sort_order);

DROP TRIGGER IF EXISTS trg_upsell_items_updated_at ON public.upsell_items;
CREATE TRIGGER trg_upsell_items_updated_at
  BEFORE UPDATE ON public.upsell_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 12. Hotel Events
CREATE TABLE IF NOT EXISTS public.hotel_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  title JSONB NOT NULL DEFAULT '{}'::jsonb,
  time_label TEXT NOT NULL DEFAULT '',
  location JSONB NOT NULL DEFAULT '{}'::jsonb,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  day_tag JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS hotel_events_hotel_active_idx
  ON public.hotel_events (hotel_id, is_active, sort_order);

DROP TRIGGER IF EXISTS trg_hotel_events_updated_at ON public.hotel_events;
CREATE TRIGGER trg_hotel_events_updated_at
  BEFORE UPDATE ON public.hotel_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 13. City Guide Places
CREATE TABLE IF NOT EXISTS public.city_guide_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('cafe', 'restaurant', 'pharmacy', 'landmark')),
  name JSONB NOT NULL DEFAULT '{}'::jsonb,
  description JSONB NOT NULL DEFAULT '{}'::jsonb,
  distance_label TEXT NOT NULL DEFAULT '',
  rating NUMERIC(2, 1) NOT NULL DEFAULT 4.5 CHECK (rating >= 0 AND rating <= 5),
  map_query TEXT NOT NULL DEFAULT '',
  is_featured_partner BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS city_guide_places_hotel_cat_idx
  ON public.city_guide_places (hotel_id, category, sort_order);

DROP TRIGGER IF EXISTS trg_city_guide_places_updated_at ON public.city_guide_places;
CREATE TRIGGER trg_city_guide_places_updated_at
  BEFORE UPDATE ON public.city_guide_places
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. FAQ Items
CREATE TABLE IF NOT EXISTS public.faq_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  question JSONB NOT NULL DEFAULT '{}'::jsonb,
  answer JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS faq_items_hotel_sort_idx
  ON public.faq_items (hotel_id, sort_order);

DROP TRIGGER IF EXISTS trg_faq_items_updated_at ON public.faq_items;
CREATE TRIGGER trg_faq_items_updated_at
  BEFORE UPDATE ON public.faq_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 15. Direct Bookings (with date integrity & double-booking overlap protection)
CREATE TABLE IF NOT EXISTS public.direct_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID NOT NULL REFERENCES public.hotels(id) ON DELETE CASCADE,
  booking_ref TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.room_categories(id) ON DELETE RESTRICT,
  assigned_room_id UUID REFERENCES public.rooms(id) ON DELETE SET NULL,
  assigned_room_number TEXT,
  guest_name TEXT NOT NULL,
  guest_email TEXT NOT NULL,
  guest_phone TEXT NOT NULL,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  nights INT NOT NULL CHECK (nights >= 1),
  guests_count INT NOT NULL CHECK (guests_count >= 1),
  promo_code TEXT,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  vat_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (vat_amount >= 0),
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  payment_provider TEXT NOT NULL CHECK (payment_provider IN ('moyasar', 'hyperpay', 'tap', 'stripe', 'pay_at_hotel')),
  payment_status TEXT NOT NULL DEFAULT 'pending_payment' CHECK (payment_status IN ('paid', 'pending_payment', 'refunded')),
  booking_status TEXT NOT NULL DEFAULT 'pending' CHECK (booking_status IN ('pending', 'confirmed', 'checked_in', 'checked_out', 'cancelled')),
  policy_accepted BOOLEAN NOT NULL DEFAULT false,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT direct_bookings_dates_chk CHECK (check_out_date > check_in_date),
  CONSTRAINT direct_bookings_hotel_ref_key UNIQUE (hotel_id, booking_ref)
);

CREATE UNIQUE INDEX IF NOT EXISTS direct_bookings_hotel_idempotency_uidx
  ON public.direct_bookings (hotel_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS direct_bookings_hotel_status_idx
  ON public.direct_bookings (hotel_id, booking_status, check_in_date);

-- Prevent overlapping physical room assignments (uses btree_gist in extensions schema)
DO $$
BEGIN
  PERFORM set_config('search_path', 'public, extensions', true);
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'direct_bookings_no_room_overlap'
  ) THEN
    ALTER TABLE public.direct_bookings
      ADD CONSTRAINT direct_bookings_no_room_overlap
      EXCLUDE USING gist (
        assigned_room_id WITH =,
        daterange(check_in_date, check_out_date, '[)') WITH &&
      )
      WHERE (assigned_room_id IS NOT NULL AND booking_status IN ('pending', 'confirmed', 'checked_in'));
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_direct_bookings_updated_at ON public.direct_bookings;
CREATE TRIGGER trg_direct_bookings_updated_at
  BEFORE UPDATE ON public.direct_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 16. Immutable Append-Only Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_id UUID REFERENCES public.hotels(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_logs_hotel_created_idx
  ON public.audit_logs (hotel_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_logs_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only; % operations are prohibited', TG_OP
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_logs_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_no_delete
  BEFORE DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_logs_mutation();

-- 17. Supabase Realtime Publication (Idempotent Registration)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['guest_requests', 'rooms', 'stay_sessions'] LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
