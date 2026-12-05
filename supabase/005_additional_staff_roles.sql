-- ============================================================================
-- JC PORTAL V.2.0 — MIGRATION 005: ADDITIONAL STAFF & CONTENT ROLES (10 ROLES)
-- Menambahkan 10 role baru:
--   Grup 1 (Akses: Dashboard Utama, Product Knowledge, Pengajuan Cuti):
--     1. STAFF_GUDANG          (Staff Gudang)
--     2. STAFF_PACKING_ONLINE  (Staff Packing Online)
--     3. STAFF_REPACK          (Staff Repack)
--     4. STAFF_RETUR           (Staff Retur)
--     5. DRIVER                (Driver)
--   Grup 2 (Akses penuh modul operasional: Dashboard, Job Tracker, Studio,
--           Meeting, Product Knowledge, Pinjam Produk, Pengajuan Cuti):
--     6. STAFF_ADMIN           (Staff Admin)
--     7. TIM_KONTEN_HARVYMX    (Tim Konten (HarvyMX))
--     8. TIM_KONTEN_FREEDAY    (Tim Konten (Freeday))
--     9. TIM_KONTEN_TOKO       (Tim Konten (Toko))
--    10. KEPALA_GUDANG         (Kepala Gudang — termasuk ACC Pimpinan & Gudang)
-- ============================================================================

-- 1. Perbarui CHECK constraint pada public.users_role.role
ALTER TABLE public.users_role
  DROP CONSTRAINT IF EXISTS users_role_role_check;

ALTER TABLE public.users_role
  ADD CONSTRAINT users_role_role_check CHECK (
    role IN (
      'WEBMASTER', 'WEB_ADMIN', 'HRD',
      'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING',
      'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
      'DESIGNER', 'ADMIN_MP', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER',
      'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO',
      'GUEST'
    )
  );

-- 2. Perbarui Trigger Peminjaman Produk agar KEPALA_GUDANG bisa ACC Pimpinan & Gudang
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
                  OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin'));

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

-- 3. Perbarui Trigger Pengajuan Cuti agar KEPALA_GUDANG bisa memproses ACC Pimpinan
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
                  OR (auth.uid() IS NULL AND current_user IN ('postgres', 'supabase_admin'));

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

-- 4. Perbarui RLS Policies lintas modul sesuai pembagian hak akses Grup 1 vs Grup 2

-- 4.1 announcements: tambahkan KEPALA_GUDANG untuk buat pengumuman
DROP POLICY IF EXISTS announcements_write ON public.announcements;
CREATE POLICY announcements_write ON public.announcements
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'WEB_ADMIN', 'HRD', 'KAPTEN_TIM',
      'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG'
    )
  );

-- 4.2 design_orders: blokir GUEST, ADMIN_GUDANG, dan Grup 1 (1-5); izinkan Grup 2 (6-10)
DROP POLICY IF EXISTS design_orders_select ON public.design_orders;
CREATE POLICY design_orders_select ON public.design_orders
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

DROP POLICY IF EXISTS design_orders_insert ON public.design_orders;
CREATE POLICY design_orders_insert ON public.design_orders
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'WEB_ADMIN', 'KAPTEN_TIM',
      'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
      'ADMIN_MP', 'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO'
    )
  );

DROP POLICY IF EXISTS design_orders_update ON public.design_orders;
CREATE POLICY design_orders_update ON public.design_orders
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  )
  WITH CHECK (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

-- 4.3 studio_bookings: blokir GUEST, ADMIN_GUDANG, Grup 1; izinkan Grup 2 untuk booking
DROP POLICY IF EXISTS studio_select ON public.studio_bookings;
CREATE POLICY studio_select ON public.studio_bookings
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

DROP POLICY IF EXISTS studio_insert ON public.studio_bookings;
CREATE POLICY studio_insert ON public.studio_bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'WEB_ADMIN', 'KAPTEN_TIM',
      'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
      'DESIGNER', 'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO'
    )
  );

-- 4.4 meeting_bookings: blokir GUEST, ADMIN_GUDANG, Grup 1; izinkan Grup 2 untuk booking
DROP POLICY IF EXISTS meeting_select ON public.meeting_bookings;
CREATE POLICY meeting_select ON public.meeting_bookings
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'ADMIN_GUDANG',
      'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

DROP POLICY IF EXISTS meeting_insert ON public.meeting_bookings;
CREATE POLICY meeting_insert ON public.meeting_bookings
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'WEB_ADMIN', 'HRD', 'KAPTEN_TIM',
      'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG',
      'STAFF_ADMIN', 'TIM_KONTEN_HARVYMX', 'TIM_KONTEN_FREEDAY', 'TIM_KONTEN_TOKO'
    )
  );

-- 4.5 product_knowledge: Grup 1 & Grup 2 tetap bisa SELECT; KEPALA_GUDANG bisa INSERT
DROP POLICY IF EXISTS pk_insert ON public.product_knowledge;
CREATE POLICY pk_insert ON public.product_knowledge
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'WEB_ADMIN', 'KAPTEN_TIM',
      'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING', 'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG'
    )
  );

-- 4.6 product_loans: blokir GUEST & Grup 1 (1-5); izinkan Grup 2 (6-10) & KEPALA_GUDANG update
DROP POLICY IF EXISTS loans_select ON public.product_loans;
CREATE POLICY loans_select ON public.product_loans
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

DROP POLICY IF EXISTS loans_insert ON public.product_loans;
CREATE POLICY loans_insert ON public.product_loans
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

DROP POLICY IF EXISTS loans_update ON public.product_loans;
CREATE POLICY loans_update ON public.product_loans
  FOR UPDATE TO authenticated
  USING (
    warehouse_acc = FALSE
    AND (
      (SELECT public.current_portal_role()) IN (
        'WEBMASTER', 'WEB_ADMIN', 'ADMIN_GUDANG',
        'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING',
        'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG'
      )
      OR LOWER(creator_email) = (SELECT public.current_portal_email())
    )
  )
  WITH CHECK (
    (SELECT public.current_portal_role()) NOT IN (
      'GUEST', 'STAFF_GUDANG', 'STAFF_PACKING_ONLINE', 'STAFF_REPACK', 'STAFF_RETUR', 'DRIVER'
    )
  );

-- 4.7 leave_requests: tambahkan KEPALA_GUDANG sebagai Pimpinan yang dapat melihat & ACC Pimpinan
DROP POLICY IF EXISTS leave_select ON public.leave_requests;
CREATE POLICY leave_select ON public.leave_requests
  FOR SELECT TO authenticated
  USING (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'HRD',
      'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING',
      'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG'
    )
    OR (
      (SELECT public.current_portal_role()) <> 'GUEST'
      AND LOWER(creator_email) = (SELECT public.current_portal_email())
    )
  );

DROP POLICY IF EXISTS leave_update ON public.leave_requests;
CREATE POLICY leave_update ON public.leave_requests
  FOR UPDATE TO authenticated
  USING (
    (SELECT public.current_portal_role()) IN (
      'WEBMASTER', 'HRD',
      'KAPTEN_TIM', 'KEPALA_MP', 'KEPALA_DM', 'KEPALA_BRANDING',
      'KEPALA_DESAIN', 'KEPALA_KONTEN', 'KEPALA_GUDANG'
    )
    OR (
      LOWER(creator_email) = (SELECT public.current_portal_email())
      AND hrd_acc = 'Menunggu'
    )
  )
  WITH CHECK ((SELECT public.current_portal_role()) <> 'GUEST');
