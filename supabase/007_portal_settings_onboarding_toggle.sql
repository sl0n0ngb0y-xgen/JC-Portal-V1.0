-- ============================================================================
-- JC PORTAL V.2.0 — MIGRATION 007: PORTAL SETTINGS & ONBOARDING TOGGLE (ON/OFF)
-- Menyimpan konfigurasi sakelar "Pendaftaran Mandiri Karyawan Baru" (ON/OFF)
-- Default: OFF (false) agar aman dari spam/abuse sejak awal rilis JC PORTAL.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.portal_settings (
  key         TEXT PRIMARY KEY,
  value_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by  TEXT NOT NULL DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.portal_settings (key, value_json, updated_by)
VALUES ('onboarding_self_request', '{"enabled": false}'::jsonb, 'System')
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.portal_settings ENABLE ROW LEVEL SECURITY;

-- Flag publik non-sensitif agar layar login tahu apakah tombol "Ajukan Akses" tampil/sembunyi
DROP POLICY IF EXISTS portal_settings_public_onboarding_flag ON public.portal_settings;
CREATE POLICY portal_settings_public_onboarding_flag ON public.portal_settings
  FOR SELECT TO anon, authenticated
  USING (key = 'onboarding_self_request');

-- Hanya HRD & WEBMASTER yang boleh mengubah pengaturan
DROP POLICY IF EXISTS portal_settings_hrd_write ON public.portal_settings;
CREATE POLICY portal_settings_hrd_write ON public.portal_settings
  FOR ALL TO authenticated
  USING ((SELECT public.current_portal_role()) IN ('HRD', 'WEBMASTER'))
  WITH CHECK ((SELECT public.current_portal_role()) IN ('HRD', 'WEBMASTER'));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'portal_settings'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.portal_settings;
  END IF;
END;
$$;
