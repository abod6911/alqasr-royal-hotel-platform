-- Phase 1 Initial Migration: Hardened PostgreSQL Schema, Anti-Double-Booking Integrity,
-- Immutable Audit Logs, and Defense-in-Depth Row-Level Security (RLS)

-- 1. Required Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 2. Enumerated Types
CREATE TYPE "UserRole" AS ENUM ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST');
CREATE TYPE "RoomStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'MAINTENANCE', 'BLOCKED');
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED');
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PAID_ONLINE', 'PAID_AT_RECEPTION', 'REFUNDED');
CREATE TYPE "PaymentMethod" AS ENUM ('ONLINE_CARD', 'APPLE_PAY', 'MADA', 'CASH', 'POS_TERMINAL', 'BANK_TRANSFER');
CREATE TYPE "RoomServiceOrderStatus" AS ENUM ('PENDING', 'PREPARING', 'DELIVERING', 'COMPLETED', 'CANCELLED');
CREATE TYPE "HousekeepingRequestType" AS ENUM ('CLEANING', 'TOWELS', 'AMENITIES', 'MAINTENANCE');
CREATE TYPE "HousekeepingRequestStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- 3. Core Tables

CREATE TABLE "hotel_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "tagline_ar" TEXT,
    "tagline_en" TEXT,
    "city_ar" TEXT NOT NULL,
    "city_en" TEXT NOT NULL,
    "country_ar" TEXT NOT NULL,
    "country_en" TEXT NOT NULL,
    "address_ar" TEXT NOT NULL,
    "address_en" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "default_locale" TEXT NOT NULL DEFAULT 'ar',
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Riyadh',
    "logo_url" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#0F172A',
    "accent_color" TEXT NOT NULL DEFAULT '#C5A059',
    "contact_phone" TEXT NOT NULL,
    "contact_email" TEXT NOT NULL,
    "whatsapp_number" TEXT,
    "check_in_time" TEXT NOT NULL DEFAULT '15:00',
    "check_out_time" TEXT NOT NULL DEFAULT '12:00',
    "wifi_ssid" TEXT NOT NULL,
    "wifi_password_encrypted" TEXT NOT NULL,
    "directory_info" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hotel_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hotel_settings_singleton_chk" CHECK ("id" = 'default'),
    CONSTRAINT "hotel_settings_locale_chk" CHECK ("default_locale" IN ('ar', 'en'))
);

CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "session_version" INTEGER NOT NULL DEFAULT 1,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "users_session_version_chk" CHECK ("session_version" >= 1)
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE INDEX "users_role_active_idx" ON "users"("role", "is_active");

CREATE TABLE "feature_flags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "description_ar" TEXT,
    "description_en" TEXT,
    "updated_by" UUID,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "feature_flags_key_format_chk" CHECK ("key" ~ '^[a-z][a-z0-9_]{2,63}$'),
    CONSTRAINT "feature_flags_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "feature_flags_key_key" ON "feature_flags"("key");
CREATE INDEX "feature_flags_updated_by_idx" ON "feature_flags"("updated_by");

CREATE TABLE "room_types" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "description_ar" TEXT NOT NULL,
    "description_en" TEXT NOT NULL,
    "base_price" DECIMAL(10, 2) NOT NULL,
    "max_adults" INTEGER NOT NULL,
    "max_children" INTEGER NOT NULL DEFAULT 0,
    "size_sqm" INTEGER NOT NULL,
    "bed_type" TEXT NOT NULL,
    "view_type" TEXT NOT NULL,
    "amenities" JSONB NOT NULL DEFAULT '[]',
    "images" JSONB NOT NULL DEFAULT '[]',
    "cancellation_policy_ar" TEXT NOT NULL,
    "cancellation_policy_en" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_types_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "room_types_base_price_chk" CHECK ("base_price" >= 0),
    CONSTRAINT "room_types_max_adults_chk" CHECK ("max_adults" >= 1),
    CONSTRAINT "room_types_max_children_chk" CHECK ("max_children" >= 0),
    CONSTRAINT "room_types_size_sqm_chk" CHECK ("size_sqm" > 0)
);

CREATE UNIQUE INDEX "room_types_slug_key" ON "room_types"("slug");
CREATE INDEX "room_types_active_sort_idx" ON "room_types"("is_active", "sort_order");

CREATE TABLE "rooms" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "room_number" TEXT NOT NULL,
    "room_type_id" UUID NOT NULL,
    "floor" INTEGER NOT NULL,
    "status" "RoomStatus" NOT NULL DEFAULT 'AVAILABLE',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rooms_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "rooms_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "room_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "rooms_room_number_key" ON "rooms"("room_number");
CREATE INDEX "rooms_type_status_idx" ON "rooms"("room_type_id", "status");
CREATE INDEX "rooms_status_idx" ON "rooms"("status");

CREATE TABLE "bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_ref" TEXT NOT NULL,
    "room_type_id" UUID NOT NULL,
    "assigned_room_id" UUID,
    "guest_full_name" TEXT NOT NULL,
    "guest_phone" TEXT NOT NULL,
    "guest_email" TEXT NOT NULL,
    "check_in_date" DATE NOT NULL,
    "check_out_date" DATE NOT NULL,
    "adults" INTEGER NOT NULL,
    "children" INTEGER NOT NULL DEFAULT 0,
    "special_requests" TEXT,
    "total_amount" DECIMAL(10, 2) NOT NULL,
    "booking_status" "BookingStatus" NOT NULL DEFAULT 'PENDING',
    "payment_status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "payment_method" "PaymentMethod",
    "payment_reference" TEXT,
    "paid_at" TIMESTAMP(3),
    "processed_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bookings_dates_chk" CHECK ("check_out_date" > "check_in_date"),
    CONSTRAINT "bookings_adults_chk" CHECK ("adults" >= 1),
    CONSTRAINT "bookings_children_chk" CHECK ("children" >= 0),
    CONSTRAINT "bookings_total_amount_chk" CHECK ("total_amount" >= 0),
    CONSTRAINT "bookings_room_type_id_fkey" FOREIGN KEY ("room_type_id") REFERENCES "room_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "bookings_assigned_room_id_fkey" FOREIGN KEY ("assigned_room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "bookings_processed_by_user_id_fkey" FOREIGN KEY ("processed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "bookings_booking_ref_key" ON "bookings"("booking_ref");
CREATE INDEX "bookings_inventory_idx" ON "bookings"("room_type_id", "booking_status", "check_in_date", "check_out_date");
CREATE INDEX "bookings_assigned_room_idx" ON "bookings"("assigned_room_id", "booking_status");
CREATE INDEX "bookings_status_checkin_idx" ON "bookings"("booking_status", "check_in_date");
CREATE INDEX "bookings_guest_email_idx" ON "bookings"("guest_email");

-- Anti-Double-Booking Layer 1: GIST exclusion constraint on assigned physical rooms
ALTER TABLE "bookings"
ADD CONSTRAINT "bookings_no_assigned_room_overlap"
EXCLUDE USING gist (
    "assigned_room_id" WITH =,
    daterange("check_in_date", "check_out_date", '[)') WITH &&
)
WHERE ("assigned_room_id" IS NOT NULL AND "booking_status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN'));

CREATE TABLE "stay_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "booking_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "access_pin_hash" TEXT NOT NULL,
    "signed_token_hash" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "last_accessed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stay_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "stay_sessions_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "stay_sessions_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "stay_sessions_signed_token_hash_key" ON "stay_sessions"("signed_token_hash");
CREATE INDEX "stay_sessions_booking_idx" ON "stay_sessions"("booking_id");
CREATE INDEX "stay_sessions_room_active_idx" ON "stay_sessions"("room_id", "is_active");
CREATE UNIQUE INDEX "stay_sessions_one_active_per_room"
ON "stay_sessions"("room_id")
WHERE ("is_active" = true AND "revoked_at" IS NULL);

CREATE TABLE "room_service_categories" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_service_categories_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "room_service_categories_slug_key" ON "room_service_categories"("slug");
CREATE INDEX "rs_categories_active_sort_idx" ON "room_service_categories"("is_active", "sort_order");

CREATE TABLE "room_service_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "category_id" UUID NOT NULL,
    "name_ar" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "description_ar" TEXT,
    "description_en" TEXT,
    "price" DECIMAL(10, 2) NOT NULL,
    "image_url" TEXT,
    "is_available" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_service_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "room_service_items_price_chk" CHECK ("price" >= 0),
    CONSTRAINT "room_service_items_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "room_service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "rs_items_category_avail_idx" ON "room_service_items"("category_id", "is_available", "sort_order");

CREATE TABLE "room_service_orders" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_number" TEXT NOT NULL,
    "stay_session_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "status" "RoomServiceOrderStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "total_amount" DECIMAL(10, 2) NOT NULL,
    "handled_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "room_service_orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "room_service_orders_total_chk" CHECK ("total_amount" >= 0),
    CONSTRAINT "room_service_orders_stay_session_id_fkey" FOREIGN KEY ("stay_session_id") REFERENCES "stay_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "room_service_orders_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "room_service_orders_handled_by_user_id_fkey" FOREIGN KEY ("handled_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "room_service_orders_order_number_key" ON "room_service_orders"("order_number");
CREATE INDEX "rs_orders_session_created_idx" ON "room_service_orders"("stay_session_id", "created_at");
CREATE INDEX "rs_orders_room_status_idx" ON "room_service_orders"("room_id", "status");
CREATE INDEX "rs_orders_status_created_idx" ON "room_service_orders"("status", "created_at");

CREATE TABLE "room_service_order_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "order_id" UUID NOT NULL,
    "menu_item_id" UUID NOT NULL,
    "item_name_ar" TEXT NOT NULL,
    "item_name_en" TEXT NOT NULL,
    "unit_price" DECIMAL(10, 2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    "line_total" DECIMAL(10, 2) NOT NULL,

    CONSTRAINT "room_service_order_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "rs_order_items_quantity_chk" CHECK ("quantity" >= 1),
    CONSTRAINT "rs_order_items_unit_price_chk" CHECK ("unit_price" >= 0),
    CONSTRAINT "rs_order_items_line_total_chk" CHECK ("line_total" >= 0),
    CONSTRAINT "room_service_order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "room_service_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "room_service_order_items_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "room_service_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "rs_order_items_order_idx" ON "room_service_order_items"("order_id");

CREATE TABLE "housekeeping_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "stay_session_id" UUID NOT NULL,
    "room_id" UUID NOT NULL,
    "request_type" "HousekeepingRequestType" NOT NULL,
    "notes" TEXT,
    "status" "HousekeepingRequestStatus" NOT NULL DEFAULT 'PENDING',
    "handled_by_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "housekeeping_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "housekeeping_requests_stay_session_id_fkey" FOREIGN KEY ("stay_session_id") REFERENCES "stay_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "housekeeping_requests_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "rooms"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "housekeeping_requests_handled_by_user_id_fkey" FOREIGN KEY ("handled_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "hk_requests_session_created_idx" ON "housekeeping_requests"("stay_session_id", "created_at");
CREATE INDEX "hk_requests_room_status_idx" ON "housekeeping_requests"("room_id", "status");
CREATE INDEX "hk_requests_status_created_idx" ON "housekeeping_requests"("status", "created_at");

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_user_id" UUID,
    "actor_role" TEXT NOT NULL,
    "action_type" TEXT NOT NULL,
    "target_entity" TEXT NOT NULL,
    "target_id" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "audit_logs_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at" DESC);
CREATE INDEX "audit_logs_actor_created_idx" ON "audit_logs"("actor_user_id", "created_at" DESC);
CREATE INDEX "audit_logs_target_idx" ON "audit_logs"("target_entity", "target_id");
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action_type");

-- 4. Anti-Double-Booking Layer 2: Atomic Room-Type Inventory Trigger
CREATE OR REPLACE FUNCTION "enforce_room_type_inventory"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_total_bookable INTEGER;
    v_night DATE;
    v_booked_count INTEGER;
BEGIN
    IF NEW."booking_status" NOT IN ('PENDING', 'CONFIRMED', 'CHECKED_IN') THEN
        RETURN NEW;
    END IF;

    -- Acquire transaction-scoped advisory lock per room_type_id to serialize concurrent reservations
    PERFORM pg_advisory_xact_lock(hashtext('room_type_inv:' || NEW."room_type_id"::text));

    SELECT COUNT(*)::INTEGER
    INTO v_total_bookable
    FROM "rooms" r
    WHERE r."room_type_id" = NEW."room_type_id"
      AND r."status" NOT IN ('MAINTENANCE', 'BLOCKED');

    IF v_total_bookable <= 0 THEN
        RAISE EXCEPTION 'No bookable rooms available for room_type_id %', NEW."room_type_id"
            USING ERRCODE = '23P01';
    END IF;

    FOR v_night IN
        SELECT generate_series(
            NEW."check_in_date",
            (NEW."check_out_date" - INTERVAL '1 day')::date,
            INTERVAL '1 day'
        )::date
    LOOP
        SELECT COUNT(*)::INTEGER
        INTO v_booked_count
        FROM "bookings" b
        WHERE b."room_type_id" = NEW."room_type_id"
          AND b."id" <> NEW."id"
          AND b."booking_status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN')
          AND b."check_in_date" <= v_night
          AND b."check_out_date" > v_night;

        IF (v_booked_count + 1) > v_total_bookable THEN
            RAISE EXCEPTION 'Room type capacity exceeded for % on night % (booked %, total %)',
                NEW."room_type_id", v_night, v_booked_count, v_total_bookable
                USING ERRCODE = '23P01';
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "bookings_enforce_inventory_trg"
BEFORE INSERT OR UPDATE OF "room_type_id", "check_in_date", "check_out_date", "booking_status"
ON "bookings"
FOR EACH ROW
EXECUTE FUNCTION "enforce_room_type_inventory"();

-- 5. Immutable Audit Logs Trigger & Permission Revocation
CREATE OR REPLACE FUNCTION "prevent_audit_logs_mutation"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only; % operations are strictly prohibited', TG_OP
        USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER "audit_logs_no_update_trg"
BEFORE UPDATE ON "audit_logs"
FOR EACH ROW
EXECUTE FUNCTION "prevent_audit_logs_mutation"();

CREATE TRIGGER "audit_logs_no_delete_trg"
BEFORE DELETE ON "audit_logs"
FOR EACH ROW
EXECUTE FUNCTION "prevent_audit_logs_mutation"();

REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "audit_logs" FROM PUBLIC;

-- 6. Defense-in-Depth Row-Level Security (RLS)
CREATE OR REPLACE FUNCTION "app_current_role"()
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(current_setting('app.current_role', true), '');
$$;

CREATE OR REPLACE FUNCTION "app_current_user_id"()
RETURNS UUID
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
    v_val TEXT;
BEGIN
    v_val := NULLIF(current_setting('app.current_user_id', true), '');
    IF v_val IS NULL THEN
        RETURN NULL;
    END IF;
    RETURN v_val::uuid;
EXCEPTION
    WHEN invalid_text_representation THEN
        RETURN NULL;
END;
$$;

ALTER TABLE "hotel_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feature_flags" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_types" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bookings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stay_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_service_categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_service_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_service_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "room_service_order_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "housekeeping_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;

-- Public catalog & flags read policies
CREATE POLICY "room_types_public_read" ON "room_types"
    FOR SELECT USING ("is_active" = true OR "app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "room_types_owner_manage" ON "room_types"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

CREATE POLICY "rs_categories_public_read" ON "room_service_categories"
    FOR SELECT USING ("is_active" = true OR "app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "rs_categories_owner_manage" ON "room_service_categories"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

CREATE POLICY "rs_items_public_read" ON "room_service_items"
    FOR SELECT USING ("is_available" = true OR "app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "rs_items_owner_manage" ON "room_service_items"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

CREATE POLICY "feature_flags_read" ON "feature_flags"
    FOR SELECT USING (true);

CREATE POLICY "feature_flags_platform_owner_write" ON "feature_flags"
    FOR ALL USING ("app_current_role"() = 'PLATFORM_OWNER')
    WITH CHECK ("app_current_role"() = 'PLATFORM_OWNER');

-- Hotel settings
CREATE POLICY "hotel_settings_staff_read" ON "hotel_settings"
    FOR SELECT USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST', 'GUEST_SESSION'));

CREATE POLICY "hotel_settings_owner_write" ON "hotel_settings"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

-- Users
CREATE POLICY "users_self_or_owner_read" ON "users"
    FOR SELECT USING (
        "app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER')
        OR "id" = "app_current_user_id"()
    );

CREATE POLICY "users_owner_manage" ON "users"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

-- Rooms
CREATE POLICY "rooms_staff_read" ON "rooms"
    FOR SELECT USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST', 'GUEST_SESSION'));

CREATE POLICY "rooms_staff_write" ON "rooms"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

-- Bookings
CREATE POLICY "bookings_staff_all" ON "bookings"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

-- Stay sessions
CREATE POLICY "stay_sessions_staff_all" ON "stay_sessions"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "stay_sessions_guest_read" ON "stay_sessions"
    FOR SELECT USING ("app_current_role"() = 'GUEST_SESSION' AND "id" = "app_current_user_id"());

-- Room service orders & order items
CREATE POLICY "rs_orders_staff_all" ON "room_service_orders"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "rs_orders_guest_own" ON "room_service_orders"
    FOR ALL USING ("app_current_role"() = 'GUEST_SESSION' AND "stay_session_id" = "app_current_user_id"())
    WITH CHECK ("app_current_role"() = 'GUEST_SESSION' AND "stay_session_id" = "app_current_user_id"());

CREATE POLICY "rs_order_items_staff_all" ON "room_service_order_items"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "rs_order_items_guest_read" ON "room_service_order_items"
    FOR SELECT USING (
        "app_current_role"() = 'GUEST_SESSION'
        AND EXISTS (
            SELECT 1 FROM "room_service_orders" o
            WHERE o."id" = "order_id" AND o."stay_session_id" = "app_current_user_id"()
        )
    );

-- Housekeeping requests
CREATE POLICY "hk_requests_staff_all" ON "housekeeping_requests"
    FOR ALL USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'))
    WITH CHECK ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER', 'RECEPTIONIST'));

CREATE POLICY "hk_requests_guest_own" ON "housekeeping_requests"
    FOR ALL USING ("app_current_role"() = 'GUEST_SESSION' AND "stay_session_id" = "app_current_user_id"())
    WITH CHECK ("app_current_role"() = 'GUEST_SESSION' AND "stay_session_id" = "app_current_user_id"());

-- Audit logs: append-only insert for server actors, read-only for owners
CREATE POLICY "audit_logs_owner_read" ON "audit_logs"
    FOR SELECT USING ("app_current_role"() IN ('PLATFORM_OWNER', 'HOTEL_OWNER'));

CREATE POLICY "audit_logs_append_insert" ON "audit_logs"
    FOR INSERT WITH CHECK (true);

-- 7. Optional Supabase Realtime Publication Registration
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        ALTER PUBLICATION "supabase_realtime" ADD TABLE
            "bookings",
            "rooms",
            "room_service_orders",
            "housekeeping_requests",
            "feature_flags";
    END IF;
EXCEPTION
    WHEN duplicate_object THEN
        NULL;
END;
$$;
