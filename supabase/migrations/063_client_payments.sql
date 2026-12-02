-- Migration 063: Client payments (Projects → Payments)
--
-- Tracks each project's payment schedule from the client: the deposit, draws
-- and final payment from the signed Construction Agreement, approved change
-- orders, and any other payment. Each row is Not due → Invoiced → Paid, with
-- dates and the QuickBooks invoice number. Invoicing and receiving payments
-- stay in QuickBooks; this only tracks what is left to collect. Admins only.
--
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS public.client_payments (
  id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id      UUID          NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  contract_id     UUID          REFERENCES public.contracts(id) ON DELETE SET NULL,
  change_work_id  UUID          REFERENCES public.change_works(id) ON DELETE SET NULL,
  kind            TEXT          NOT NULL DEFAULT 'other' CHECK (kind IN ('deposit', 'draw', 'final', 'change_order', 'other')),
  label           TEXT          NOT NULL CHECK (char_length(label) BETWEEN 1 AND 200),
  amount          NUMERIC(12,2) NOT NULL,
  sort            INTEGER       NOT NULL DEFAULT 0,
  status          TEXT          NOT NULL DEFAULT 'not_due' CHECK (status IN ('not_due', 'invoiced', 'paid')),
  invoiced_on     DATE,
  paid_on         DATE,
  qb_ref          TEXT          NOT NULL DEFAULT '' CHECK (char_length(qb_ref) <= 60),
  notes           TEXT          NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  created_by      UUID          DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS client_payments_project_idx ON public.client_payments (project_id);
-- One row per approved change order.
CREATE UNIQUE INDEX IF NOT EXISTS client_payments_change_work_key ON public.client_payments (change_work_id)
  WHERE change_work_id IS NOT NULL;

ALTER TABLE public.client_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "client_payments: admin all" ON public.client_payments;
CREATE POLICY "client_payments: admin all"
  ON public.client_payments FOR ALL TO authenticated
  USING  (get_user_role() = 'admin')
  WITH CHECK (get_user_role() = 'admin');

DROP TRIGGER IF EXISTS client_payments_set_updated_at ON public.client_payments;
CREATE TRIGGER client_payments_set_updated_at
  BEFORE UPDATE ON public.client_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

NOTIFY pgrst, 'reload schema';
