-- ============================================================================
-- Phase 1 — Migration 0003: Storage Buckets & Tenant-Scoped Policies
-- Buckets:
--   - maintenance-photos (PRIVATE): scoped per {hotel_id}/... for hotel staff
--   - hotel-media        (PUBLIC):  read for all; write for hotel managers
-- Note: Guest maintenance photo uploads in Phase 2+ should request a
-- short-lived signed upload URL from an Edge Function so this bucket stays private.
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'maintenance-photos',
    'maintenance-photos',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'hotel-media',
    'hotel-media',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Helper: Safely parse {hotel_id} folder prefix into UUID without casting errors
CREATE OR REPLACE FUNCTION public.storage_object_hotel_id(object_name text)
RETURNS uuid
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, storage
AS $$
DECLARE
  v_folder text;
BEGIN
  v_folder := (storage.foldername(object_name))[1];
  IF v_folder IS NULL OR v_folder !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    RETURN NULL;
  END IF;
  RETURN v_folder::uuid;
END;
$$;

-- 1. hotel-media bucket policies (Public read; manager/super_admin write)
DROP POLICY IF EXISTS "hotel_media_public_read" ON storage.objects;
CREATE POLICY "hotel_media_public_read"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'hotel-media');

DROP POLICY IF EXISTS "hotel_media_manager_insert" ON storage.objects;
CREATE POLICY "hotel_media_manager_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'hotel-media'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(public.storage_object_hotel_id(name), ARRAY['super_admin', 'manager'])
  );

DROP POLICY IF EXISTS "hotel_media_manager_update" ON storage.objects;
CREATE POLICY "hotel_media_manager_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'hotel-media'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(public.storage_object_hotel_id(name), ARRAY['super_admin', 'manager'])
  )
  WITH CHECK (
    bucket_id = 'hotel-media'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(public.storage_object_hotel_id(name), ARRAY['super_admin', 'manager'])
  );

DROP POLICY IF EXISTS "hotel_media_manager_delete" ON storage.objects;
CREATE POLICY "hotel_media_manager_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'hotel-media'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(public.storage_object_hotel_id(name), ARRAY['super_admin', 'manager'])
  );

-- 2. maintenance-photos bucket policies (PRIVATE — ZERO anon access)
DROP POLICY IF EXISTS "maintenance_photos_staff_select" ON storage.objects;
CREATE POLICY "maintenance_photos_staff_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'maintenance-photos'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(
      public.storage_object_hotel_id(name),
      ARRAY['super_admin', 'manager', 'reception', 'maintenance', 'housekeeping']
    )
  );

DROP POLICY IF EXISTS "maintenance_photos_staff_insert" ON storage.objects;
CREATE POLICY "maintenance_photos_staff_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'maintenance-photos'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(
      public.storage_object_hotel_id(name),
      ARRAY['super_admin', 'manager', 'reception', 'maintenance', 'housekeeping']
    )
  );

DROP POLICY IF EXISTS "maintenance_photos_staff_update" ON storage.objects;
CREATE POLICY "maintenance_photos_staff_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'maintenance-photos'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(
      public.storage_object_hotel_id(name),
      ARRAY['super_admin', 'manager', 'reception', 'maintenance', 'housekeeping']
    )
  )
  WITH CHECK (
    bucket_id = 'maintenance-photos'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(
      public.storage_object_hotel_id(name),
      ARRAY['super_admin', 'manager', 'reception', 'maintenance', 'housekeeping']
    )
  );

DROP POLICY IF EXISTS "maintenance_photos_staff_delete" ON storage.objects;
CREATE POLICY "maintenance_photos_staff_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'maintenance-photos'
    AND public.storage_object_hotel_id(name) IS NOT NULL
    AND public.has_hotel_role(
      public.storage_object_hotel_id(name),
      ARRAY['super_admin', 'manager']
    )
  );
