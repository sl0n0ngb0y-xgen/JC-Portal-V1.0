-- ============================================================================
-- JC PORTAL V.2.0 — MIGRATION 008: KEPALA GUDANG SOP/FAQ MANAGEMENT ACCESS
-- Mengizinkan role KEPALA_GUDANG (bersama WEBMASTER, WEB_ADMIN, HRD) untuk
-- menambahkan dan mengelola dokumen SOP/FAQ pada tabel public.jc_helper_docs.
-- ============================================================================

DROP POLICY IF EXISTS helper_docs_manage ON public.jc_helper_docs;
CREATE POLICY helper_docs_manage ON public.jc_helper_docs
  FOR ALL TO authenticated
  USING ((SELECT public.current_portal_role()) IN ('WEBMASTER', 'WEB_ADMIN', 'HRD', 'KEPALA_GUDANG'))
  WITH CHECK ((SELECT public.current_portal_role()) IN ('WEBMASTER', 'WEB_ADMIN', 'HRD', 'KEPALA_GUDANG'));
