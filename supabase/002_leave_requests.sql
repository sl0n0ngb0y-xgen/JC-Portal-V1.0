-- ============================================================================
-- JC PORTAL V.2.0 — MODUL PENGAJUAN CUTI KARYAWAN (HRD RINGAN)
-- Migration: 002_leave_requests.sql
--
-- Aturan SOP Cuti Terbaru:
--   1. Jatah cuti tahunan: 12 hari per tahun kalender (terpotong HANYA setelah ACC HRD final).
--   2. Batas bulanan normal: maksimal 1 hari cuti per bulan.
--   3. Pengecualian SOP terbaru: boleh mengambil sampai 3 hari dalam 1 bulan yang sama,
--      TETAPI hak mengambil >1 hari dalam 1 bulan (maks. 3 hari) hanya berlaku 1x (1 bulan)
--      dalam 1 tahun kalender yang sama.
--   4. Alur ACC 2 tingkat:
--      (a) ACC Kapten Tim / Kepala Divisi (Menunggu / Ya / Cancel)
--      (b) ACC HRD Final (Menunggu / Ya / Cancel)
--   5. Privasi RLS:
--      - Staf biasa (termasuk Admin Gudang): hanya melihat pengajuan cuti miliknya sendiri.
--      - Kapten Tim / Kepala Divisi / HRD / Webmaster: melihat seluruh pengajuan tim.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id              TEXT PRIMARY KEY,
  date_iso        DATE NOT NULL DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::DATE,
  employee_name   TEXT NOT NULL,
  creator_email   TEXT NOT NULL,
  division        TEXT NOT NULL DEFAULT '',
  start_date      DATE NOT NULL,
  end_date        DATE NOT NULL,
  days_count      INTEGER NOT NULL CHECK (days_count >= 1 AND days_count <= 3),
  leave_year      INTEGER NOT NULL,
  reason          TEXT NOT NULL DEFAULT '',
  leader_acc      TEXT NOT NULL DEFAULT 'Menunggu' CHECK (
                    leader_acc IN ('Menunggu', 'Ya', 'Cancel')
                  ),
  leader_acc_by   TEXT NOT NULL DEFAULT '',
  leader_acc_at   TIMESTAMPTZ,
  hrd_acc         TEXT NOT NULL DEFAULT 'Menunggu' CHECK (
                    hrd_acc IN ('Menunggu', 'Ya', 'Cancel')
                  ),
  hrd_acc_by      TEXT NOT NULL DEFAULT '',
  hrd_acc_at      TIMESTAMPTZ,
  hrd_notes       TEXT NOT NULL DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_leave_date_range CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_creator_year
  ON public.leave_requests (LOWER(creator_email), leave_year, start_date DESC);

CREATE INDEX IF NOT EXISTS idx_leave_requests_start_date
  ON public.leave_requests (start_date DESC);

CREATE INDEX IF NOT EXISTS idx_leave_requests_pending
  ON public.leave_requests (leader_acc, hrd_acc)
  WHERE leader_acc = 'Menunggu' OR hrd_acc = 'Menunggu';

-- Trigger updated_at
DROP TRIGGER IF EXISTS trg_leave_requests_updated_at ON public.leave_requests;
CREATE TRIGGER trg_leave_requests_updated_at
BEFORE UPDATE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- BUSINESS RULE & ROLE GUARD TRIGGER (SOP CUTI TERBARU + RBAC 2-TINGKAT)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_leave_request_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_role TEXT;
  v_email TEXT;
  v_is_service BOOLEAN;
  v_calc_days INTEGER;
  v_year INTEGER;
  v_total_days INTEGER;
  v_max_month_days INTEGER;
  v_multi_day_months INTEGER;
  v_overlap_count INTEGER;
BEGIN
  v_is_service := (COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role')
                  OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin'));

  -- 1. Validasi rentang tanggal & hitung hari otomatis
  IF EXTRACT(YEAR FROM NEW.start_date)::INT <> EXTRACT(YEAR FROM NEW.end_date)::INT THEN
    RAISE EXCEPTION 'Pengajuan cuti tidak boleh melintasi pergantian tahun. Buat pengajuan terpisah per tahun.';
  END IF;

  v_calc_days := (NEW.end_date - NEW.start_date) + 1;
  IF v_calc_days < 1 OR v_calc_days > 3 THEN
    RAISE EXCEPTION 'Durasi 1 pengajuan cuti minimal 1 hari dan maksimal 3 hari sesuai SOP terbaru.';
  END IF;
  NEW.days_count := v_calc_days;
  NEW.leave_year := EXTRACT(YEAR FROM NEW.start_date)::INT;
  NEW.creator_email := LOWER(TRIM(NEW.creator_email));
  v_year := NEW.leave_year;

  -- 2. Role guard saat UPDATE
  IF TG_OP = 'UPDATE' AND NOT v_is_service THEN
    v_role := public.current_portal_role();
    v_email := public.current_portal_email();

    IF OLD.hrd_acc = 'Ya' AND v_role NOT IN ('HRD', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Pengajuan cuti yang sudah disetujui HRD bersifat Read-Only.';
    END IF;

    IF (NEW.leader_acc IS DISTINCT FROM OLD.leader_acc OR NEW.leader_acc_by IS DISTINCT FROM OLD.leader_acc_by)
       AND v_role NOT IN ('KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Akses ditolak: Hanya Kapten Tim / Kepala Divisi yang dapat mengubah ACC Pimpinan.';
    END IF;

    IF (NEW.hrd_acc IS DISTINCT FROM OLD.hrd_acc OR NEW.hrd_acc_by IS DISTINCT FROM OLD.hrd_acc_by OR NEW.hrd_notes IS DISTINCT FROM OLD.hrd_notes)
       AND v_role NOT IN ('HRD', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Akses ditolak: Hanya HRD yang dapat memproses ACC HRD final.';
    END IF;

    IF (NEW.start_date IS DISTINCT FROM OLD.start_date OR NEW.end_date IS DISTINCT FROM OLD.end_date OR NEW.reason IS DISTINCT FROM OLD.reason)
       AND (OLD.leader_acc <> 'Menunggu' OR OLD.hrd_acc <> 'Menunggu')
       AND v_role NOT IN ('HRD', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Detail tanggal/alasan cuti tidak dapat diubah setelah diproses ACC.';
    END IF;
  END IF;

  -- Timestamp otomatis saat ACC Pimpinan / HRD berubah
  IF TG_OP = 'INSERT' THEN
    IF NEW.leader_acc <> 'Menunggu' AND NEW.leader_acc_at IS NULL THEN
      NEW.leader_acc_at := NOW();
    END IF;
    IF NEW.hrd_acc <> 'Menunggu' AND NEW.hrd_acc_at IS NULL THEN
      NEW.hrd_acc_at := NOW();
    END IF;
  ELSE
    IF NEW.leader_acc IS DISTINCT FROM OLD.leader_acc THEN
      NEW.leader_acc_at := CASE WHEN NEW.leader_acc = 'Menunggu' THEN NULL ELSE NOW() END;
    END IF;
    IF NEW.hrd_acc IS DISTINCT FROM OLD.hrd_acc THEN
      NEW.hrd_acc_at := CASE WHEN NEW.hrd_acc = 'Menunggu' THEN NULL ELSE NOW() END;
    END IF;
  END IF;

  -- 3. Validasi SOP Cuti Terbaru (hanya bila pengajuan aktif / tidak di-Cancel)
  IF NEW.leader_acc <> 'Cancel' AND NEW.hrd_acc <> 'Cancel' THEN
    -- Cek bentrok tanggal cuti milik karyawan yang sama
    SELECT COUNT(*) INTO v_overlap_count
    FROM public.leave_requests lr
    WHERE LOWER(lr.creator_email) = NEW.creator_email
      AND lr.id <> NEW.id
      AND lr.leader_acc <> 'Cancel'
      AND lr.hrd_acc <> 'Cancel'
      AND lr.start_date <= NEW.end_date
      AND lr.end_date >= NEW.start_date;

    IF v_overlap_count > 0 THEN
      RAISE EXCEPTION 'Tanggal cuti bertabrakan dengan pengajuan cuti Anda yang lain.';
    END IF;

    -- Hitung total hari tahunan & distribusi hari per bulan kalender
    WITH active_leaves AS (
      SELECT lr.start_date, lr.end_date
      FROM public.leave_requests lr
      WHERE LOWER(lr.creator_email) = NEW.creator_email
        AND lr.leave_year = v_year
        AND lr.id <> NEW.id
        AND lr.leader_acc <> 'Cancel'
        AND lr.hrd_acc <> 'Cancel'
      UNION ALL
      SELECT NEW.start_date, NEW.end_date
    ),
    expanded_days AS (
      SELECT generate_series(al.start_date, al.end_date, INTERVAL '1 day')::DATE AS d
      FROM active_leaves al
    ),
    monthly_counts AS (
      SELECT EXTRACT(MONTH FROM d)::INT AS m, COUNT(*)::INT AS cnt
      FROM expanded_days
      GROUP BY 1
    )
    SELECT
      COALESCE(SUM(cnt), 0),
      COALESCE(MAX(cnt), 0),
      COALESCE(COUNT(*) FILTER (WHERE cnt > 1), 0)
    INTO v_total_days, v_max_month_days, v_multi_day_months
    FROM monthly_counts;

    IF v_total_days > 12 THEN
      RAISE EXCEPTION 'Melebihi jatah cuti tahunan 12 hari untuk tahun % (total akan menjadi % hari).', v_year, v_total_days;
    END IF;

    IF v_max_month_days > 3 THEN
      RAISE EXCEPTION 'Melebihi batas maksimal 3 hari cuti dalam 1 bulan kalender (SOP terbaru).';
    END IF;

    IF v_multi_day_months > 1 THEN
      RAISE EXCEPTION 'Hak mengambil cuti lebih dari 1 hari dalam 1 bulan (maks. 3x) hanya dapat digunakan 1 bulan saja dalam tahun %.', v_year;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_leave_request_guard ON public.leave_requests;
CREATE TRIGGER trg_leave_request_guard
BEFORE INSERT OR UPDATE ON public.leave_requests
FOR EACH ROW EXECUTE FUNCTION public.handle_leave_request_guard();

-- ============================================================================
-- ROW-LEVEL SECURITY (RLS) — PRIVAT UNTUK STAF, TERBUKA UNTUK PIMPINAN & HRD
-- ============================================================================
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS leave_select ON public.leave_requests;
CREATE POLICY leave_select ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'HRD',
      'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN'
    )
    OR (
      (SELECT public.current_portal_role()) <> 'GUEST'
      AND LOWER(creator_email) = (SELECT public.current_portal_email())
    )
  );

DROP POLICY IF EXISTS leave_insert ON public.leave_requests;
CREATE POLICY leave_insert ON public.leave_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) <> 'GUEST'
    AND (
      LOWER(creator_email) = (SELECT public.current_portal_email())
      OR (SELECT public.current_portal_role()) IN ('WEBMASTER', 'HRD')
    )
  );

DROP POLICY IF EXISTS leave_update ON public.leave_requests;
CREATE POLICY leave_update ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'HRD',
      'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN'
    )
    OR (
      LOWER(creator_email) = (SELECT public.current_portal_email())
      AND hrd_acc = 'Menunggu'
    )
  )
  WITH CHECK ((SELECT public.current_portal_role()) <> 'GUEST');

DROP POLICY IF EXISTS leave_delete ON public.leave_requests;
CREATE POLICY leave_delete ON public.leave_requests
  FOR DELETE TO authenticated
  USING (
    (SELECT public.current_portal_role()) IN ('WEBMASTER', 'HRD')
    OR (
      LOWER(creator_email) = (SELECT public.current_portal_email())
      AND hrd_acc <> 'Ya'
    )
  );

-- ============================================================================
-- AKTIFKAN SUPABASE REALTIME UNTUK leave_requests & jc_helper_docs
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['leave_requests', 'jc_helper_docs']
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
    END IF;
  END LOOP;
END;
$$;
