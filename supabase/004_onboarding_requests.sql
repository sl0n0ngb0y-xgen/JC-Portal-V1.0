-- ============================================================================
-- MIGRATION 004: ONBOARDING KARYAWAN BARU (JALUR GANDA) + JOIN DATE
-- 1. Tambah kolom join_date pada public.users_role (opsional, untuk tracking masa kerja)
-- 2. Buat tabel public.onboarding_requests untuk antrean pengajuan akses mandiri
-- 3. RLS ketat: tidak ada akses publik anon; hanya HRD & WEBMASTER yang bisa SELECT
--    (submit publik berjalan aman lewat Cloudflare Function /api/onboarding)
-- 4. Aktifkan Supabase Realtime agar pengajuan baru langsung muncul di Dashboard HRD
-- ============================================================================

ALTER TABLE public.users_role
  ADD COLUMN IF NOT EXISTS join_date DATE;

CREATE TABLE IF NOT EXISTS public.onboarding_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  wa TEXT NOT NULL DEFAULT '',
  division TEXT NOT NULL DEFAULT '',
  join_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  assigned_role TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_onboarding_requests_pending_email
  ON public.onboarding_requests (LOWER(email))
  WHERE status = 'PENDING';

CREATE INDEX IF NOT EXISTS idx_onboarding_requests_status_created
  ON public.onboarding_requests (status, created_at DESC);

ALTER TABLE public.onboarding_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'onboarding_requests'
      AND policyname = 'onboarding_hrd_webmaster_select'
  ) THEN
    CREATE POLICY onboarding_hrd_webmaster_select
      ON public.onboarding_requests
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1
          FROM public.users_role ur
          WHERE ur.auth_user_id = (SELECT auth.uid())
            AND ur.role IN ('HRD', 'WEBMASTER')
        )
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'onboarding_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.onboarding_requests;
  END IF;
END $$;
