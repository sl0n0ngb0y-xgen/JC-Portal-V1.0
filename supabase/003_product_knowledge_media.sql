-- ============================================================================
-- JC PORTAL V.2.0 — PRODUCT KNOWLEDGE MEDIA (COVER FOTO & LINK REFERENSI)
-- Migration: 003_product_knowledge_media.sql
-- ============================================================================

ALTER TABLE public.product_knowledge
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS reference_url TEXT NOT NULL DEFAULT '';

-- Bucket publik untuk cover / thumbnail foto Product Knowledge (maks 5MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pk-images',
  'pk-images',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'pk_images_public_read'
  ) THEN
    CREATE POLICY pk_images_public_read ON storage.objects
      FOR SELECT
      USING (bucket_id = 'pk-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'pk_images_auth_insert'
  ) THEN
    CREATE POLICY pk_images_auth_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'pk-images'
        AND (SELECT public.current_portal_role()) IN ('WEBMASTER', 'WEB_ADMIN', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'pk_images_auth_update'
  ) THEN
    CREATE POLICY pk_images_auth_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (
        bucket_id = 'pk-images'
        AND (SELECT public.current_portal_role()) IN ('WEBMASTER', 'WEB_ADMIN', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING')
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'pk_images_auth_delete'
  ) THEN
    CREATE POLICY pk_images_auth_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id = 'pk-images'
        AND (SELECT public.current_portal_role()) IN ('WEBMASTER', 'WEB_ADMIN', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING')
      );
  END IF;
END;
$$;
