-- ============================================================================
-- JC PORTAL V.2.0 — MIGRATION 006: JOB TRACKER STATUS 'Dikerjakan'
-- Menambahkan status 'Dikerjakan' pada public.design_orders.status
-- agar status otomatis terisi 'Dikerjakan' ketika PIC Desainer dipilih.
-- ============================================================================

ALTER TABLE public.design_orders
  DROP CONSTRAINT IF EXISTS design_orders_status_check;

ALTER TABLE public.design_orders
  ADD CONSTRAINT design_orders_status_check CHECK (
    status IN ('Antrean', 'Dikerjakan', 'Pending', 'Revisi', 'Selesai', 'Cancel')
  );
