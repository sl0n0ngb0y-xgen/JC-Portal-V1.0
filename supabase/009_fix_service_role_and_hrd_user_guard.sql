-- ============================================================================
-- JC PORTAL V.2.0 — MIGRATION 009: FIX SERVICE_ROLE DETECTION (sb_secret_...)
--                                  & HRD NON-WEBMASTER ROLE UPDATE GUARD
-- Penyebab bug:
--   Key baru Supabase (sb_secret_...) menjalankan PostgREST sebagai
--   current_user = 'service_role' / auth.role() = 'service_role' tanpa
--   request.jwt.claim.role, sehingga v_is_service sebelumnya bernilai FALSE
--   dan memicu P0001 pada trg_guard_users_role_update saat HRD mengedit role.
-- ============================================================================

-- 1. guard_users_role_update: kenali service_role + izinkan HRD ubah role non-Webmaster
CREATE OR REPLACE FUNCTION public.guard_users_role_update()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_is_service BOOLEAN;
  v_actor_role TEXT;
BEGIN
  v_is_service := (COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role')
                  OR (COALESCE(auth.role(), '') = 'service_role')
                  OR (auth.uid() IS NULL AND current_user IN ('service_role', 'postgres', 'supabase_admin'));

  IF NOT v_is_service THEN
    v_actor_role := public.current_portal_role();
    IF v_actor_role = 'WEBMASTER' THEN
      RETURN NEW;
    ELSIF v_actor_role = 'HRD' THEN
      IF LOWER(NEW.email) IS DISTINCT FROM LOWER(OLD.email)
         OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
        RAISE EXCEPTION 'Akses ditolak: Hanya Webmaster yang dapat mengubah email atau identitas Auth akun.';
      END IF;
      IF UPPER(OLD.role) = 'WEBMASTER' OR UPPER(NEW.role) = 'WEBMASTER' THEN
        RAISE EXCEPTION 'Akses ditolak: HRD tidak berwenang mengubah atau menetapkan role Webmaster.';
      END IF;
    ELSE
      IF NEW.role IS DISTINCT FROM OLD.role
         OR LOWER(NEW.email) IS DISTINCT FROM LOWER(OLD.email)
         OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
        RAISE EXCEPTION 'Akses ditolak: Hanya Webmaster atau HRD yang dapat mengubah role atau identitas akun.';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 2. guard_design_order_completed: perbarui deteksi service_role agar kompatibel sb_secret_...
CREATE OR REPLACE FUNCTION public.guard_design_order_completed()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_is_service BOOLEAN;
BEGIN
  v_is_service := (COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role')
                  OR (COALESCE(auth.role(), '') = 'service_role')
                  OR (auth.uid() IS NULL AND current_user IN ('service_role', 'postgres', 'supabase_admin'));

  IF NOT v_is_service AND OLD.status = 'Selesai' THEN
    IF NEW.product IS DISTINCT FROM OLD.product
       OR NEW.design_type IS DISTINCT FROM OLD.design_type
       OR NEW.stores IS DISTINCT FROM OLD.stores
       OR NEW.deadline IS DISTINCT FROM OLD.deadline
       OR NEW.link_bahan IS DISTINCT FROM OLD.link_bahan
       OR NEW.link_hasil IS DISTINCT FROM OLD.link_hasil
       OR NEW.notes IS DISTINCT FROM OLD.notes
       OR NEW.pic IS DISTINCT FROM OLD.pic
       OR NEW.is_urgent IS DISTINCT FROM OLD.is_urgent
       OR (NEW.status IS DISTINCT FROM OLD.status AND NEW.status <> 'Revisi') THEN
      RAISE EXCEPTION 'Order yang sudah Selesai bersifat Read-Only (kecuali pengajuan Revisi & ACC).';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- 3. handle_product_loan_return: perbarui deteksi service_role
CREATE OR REPLACE FUNCTION public.handle_product_loan_return()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_role TEXT;
  v_email TEXT;
  v_is_service BOOLEAN;
BEGIN
  v_is_service := (COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role')
                  OR (COALESCE(auth.role(), '') = 'service_role')
                  OR (auth.uid() IS NULL AND current_user IN ('service_role', 'postgres', 'supabase_admin'));

  IF TG_OP = 'UPDATE' AND NOT v_is_service THEN
    v_role := public.current_portal_role();
    v_email := public.current_portal_email();

    IF OLD.warehouse_acc = TRUE THEN
      RAISE EXCEPTION 'Peminjaman yang sudah kembali & di-ACC Admin Gudang bersifat Read-Only.';
    END IF;

    IF (NEW.leader_acc IS DISTINCT FROM OLD.leader_acc OR NEW.leader_acc_by IS DISTINCT FROM OLD.leader_acc_by)
       AND v_role NOT IN ('KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Akses ditolak: Hanya Kapten Tim / Kepala Divisi yang dapat mengubah ACC.';
    END IF;

    IF (NEW.warehouse_acc IS DISTINCT FROM OLD.warehouse_acc OR NEW.warehouse_acc_by IS DISTINCT FROM OLD.warehouse_acc_by)
       AND v_role NOT IN ('ADMIN_GUDANG', 'KEPALA_GUDANG', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Akses ditolak: Hanya Admin/Kepala Gudang yang dapat mencentang ACC kembali ke gudang.';
    END IF;

    IF (NEW.status IS DISTINCT FROM OLD.status) THEN
      IF v_role NOT IN ('ADMIN_GUDANG', 'KEPALA_GUDANG', 'WEB_ADMIN', 'WEBMASTER')
         AND NOT (LOWER(OLD.creator_email) = v_email AND NEW.status = 'Selesai!') THEN
        RAISE EXCEPTION 'Akses ditolak: Status peminjaman dikelola Admin/Kepala Gudang.';
      END IF;
    END IF;
  END IF;

  IF NEW.status <> 'Selesai!' THEN
    NEW.warehouse_acc := FALSE;
    NEW.warehouse_acc_by := '';
    NEW.returned_at := NULL;
  ELSIF NEW.status = 'Selesai!' AND NEW.warehouse_acc = TRUE AND NEW.returned_at IS NULL THEN
    NEW.returned_at := NOW();
  ELSIF NEW.warehouse_acc = FALSE THEN
    NEW.returned_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- 4. handle_leave_request_guard: perbarui deteksi service_role
CREATE OR REPLACE FUNCTION public.handle_leave_request_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_role TEXT;
  v_email TEXT;
  v_is_service BOOLEAN;
  v_year INTEGER;
  v_total_days INTEGER;
  v_max_month_days INTEGER;
  v_multi_day_months INTEGER;
  v_overlap_count INTEGER;
BEGIN
  v_is_service := (COALESCE(current_setting('request.jwt.claim.role', TRUE), '') = 'service_role')
                  OR (COALESCE(auth.role(), '') = 'service_role')
                  OR (auth.uid() IS NULL AND current_user IN ('service_role', 'postgres', 'supabase_admin'));

  IF NEW.start_date IS NULL OR NEW.end_date IS NULL THEN
    RAISE EXCEPTION 'Tanggal mulai dan selesai cuti wajib diisi.';
  END IF;

  IF NEW.end_date < NEW.start_date THEN
    RAISE EXCEPTION 'Tanggal selesai cuti tidak boleh lebih awal dari tanggal mulai.';
  END IF;

  IF EXTRACT(YEAR FROM NEW.start_date) <> EXTRACT(YEAR FROM NEW.end_date) THEN
    RAISE EXCEPTION 'Pengajuan cuti lintas tahun harap dipisah per tahun kalender.';
  END IF;

  NEW.days_count := (NEW.end_date - NEW.start_date) + 1;
  NEW.leave_year := EXTRACT(YEAR FROM NEW.start_date)::INTEGER;
  NEW.creator_email := LOWER(TRIM(NEW.creator_email));
  v_year := NEW.leave_year;

  IF TG_OP = 'UPDATE' AND NOT v_is_service THEN
    v_role := public.current_portal_role();
    v_email := public.current_portal_email();

    IF OLD.hrd_acc = 'Ya' AND v_role NOT IN ('HRD', 'WEBMASTER') THEN
      RAISE EXCEPTION 'Pengajuan cuti yang sudah disetujui HRD bersifat Read-Only.';
    END IF;

    IF (NEW.leader_acc IS DISTINCT FROM OLD.leader_acc OR NEW.leader_acc_by IS DISTINCT FROM OLD.leader_acc_by)
       AND v_role NOT IN ('KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG', 'WEBMASTER') THEN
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

  IF NEW.leader_acc <> 'Cancel' AND NEW.hrd_acc <> 'Cancel' THEN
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
