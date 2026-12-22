-- "Estimate accuracy — all jobs" (Remodel Estimates).
--
-- remodel_budgets.summary_json — each line's budget amount, section and the
-- totals, as the Remodel Estimate page calculated them. The page refreshes it
-- whenever an estimate is opened or changed, so the across-jobs summary can
-- compare budget with actual without re-doing the estimate math.
-- Admin only, like the rest of remodel_budgets.
--
-- Safe to re-run.

ALTER TABLE public.remodel_budgets ADD COLUMN IF NOT EXISTS summary_json JSONB;

NOTIFY pgrst, 'reload schema';
