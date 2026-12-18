-- White-Label Smart Hotel Guest Experience & Operations Platform
-- Production-ready PostgreSQL / Supabase Schema with RLS & Anti-Spam Flood Protection

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS hotel_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hotel_name JSONB NOT NULL,
  tagline JSONB NOT NULL,
  logo_text TEXT NOT NULL,
  logo_image_url TEXT DEFAULT '',
  theme_preset TEXT NOT NULL DEFAULT 'clean-white-charcoal',
  accent_color TEXT DEFAULT '',
  highlight_color TEXT DEFAULT '',
  card_radius_style TEXT NOT NULL DEFAULT 'squircle',
  font_style TEXT NOT NULL DEFAULT 'editorial',
  currency TEXT NOT NULL DEFAULT 'SAR',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 24.6776,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 46.6253,
  wifi_ssid TEXT NOT NULL,
  wifi_password TEXT NOT NULL,
  breakfast_mode TEXT NOT NULL DEFAULT 'free_buffet',
  buffet_available BOOLEAN NOT NULL DEFAULT TRUE,
  breakfast_hours TEXT NOT NULL,
  breakfast_location JSONB NOT NULL,
  breakfast_price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  sla_minutes_threshold INT NOT NULL DEFAULT 10,
  require_pin_for_paid_orders BOOLEAN NOT NULL DEFAULT FALSE,
  external_review_link TEXT DEFAULT '',
  feature_flags JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name JSONB NOT NULL,
  description JSONB NOT NULL,
  bed_type JSONB NOT NULL,
  capacity INT NOT NULL CHECK (capacity > 0),
  size_sqm INT NOT NULL CHECK (size_sqm > 0),
  nightly_rate NUMERIC(10, 2) NOT NULL CHECK (nightly_rate >= 0),
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  panorama_preset TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT UNIQUE NOT NULL,
  floor INT NOT NULL,
  category_id UUID REFERENCES room_categories(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'available',
  pin_code_hash TEXT NOT NULL,
  guest_name TEXT,
  guest_phone_last4 TEXT,
  check_in_date DATE,
  check_out_date DATE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guest_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number TEXT NOT NULL REFERENCES rooms(room_number) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('kitchen', 'room_service', 'housekeeping', 'maintenance', 'reception')),
  status TEXT NOT NULL DEFAULT 'received',
  title JSONB NOT NULL,
  original_lang TEXT NOT NULL,
  original_text TEXT NOT NULL CHECK (char_length(original_text) <= 500),
  translated_lang TEXT NOT NULL,
  translated_text TEXT NOT NULL,
  items JSONB,
  maintenance_category TEXT,
  photo_url TEXT,
  upsell_offer_id TEXT,
  amount NUMERIC(10, 2) CHECK (amount IS NULL OR amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);

-- Anti-Spam Flood Protection Trigger: max 3 requests per 60s per room
CREATE OR REPLACE FUNCTION prevent_request_flood()
RETURNS TRIGGER AS $$
DECLARE
  recent_count INT;
BEGIN
  SELECT COUNT(*) INTO recent_count
  FROM guest_requests
  WHERE room_number = NEW.room_number
    AND created_at > NOW() - INTERVAL '60 seconds';

  IF recent_count >= 3 THEN
    RAISE EXCEPTION 'RATE_LIMIT_EXCEEDED: Too many requests for room %', NEW.room_number;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_request_flood ON guest_requests;
CREATE TRIGGER trg_prevent_request_flood
BEFORE INSERT ON guest_requests
FOR EACH ROW EXECUTE FUNCTION prevent_request_flood();

-- Row-Level Security (RLS)
ALTER TABLE hotel_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE room_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE guest_requests ENABLE ROW LEVEL SECURITY;

-- Public read of safe hotel branding & categories
CREATE POLICY "Public read hotel settings"
  ON hotel_settings FOR SELECT USING (true);
CREATE POLICY "Public read room categories"
  ON room_categories FOR SELECT USING (true);

-- Authenticated staff only can mutate settings, rooms & request statuses
CREATE POLICY "Staff manage settings"
  ON hotel_settings FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Staff manage rooms"
  ON rooms FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Staff read and update requests"
  ON guest_requests FOR ALL
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Guests can insert sanitized requests (rate-limited by trigger above)
CREATE POLICY "Guest submit rate-limited request"
  ON guest_requests FOR INSERT
  WITH CHECK (char_length(original_text) > 0 AND char_length(original_text) <= 500);
