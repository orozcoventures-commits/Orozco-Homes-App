-- Migration 064: Due date for each client payment (Projects → Payments).
-- A payment past its due date and not paid shows as Overdue.
-- Safe to re-run.

ALTER TABLE public.client_payments ADD COLUMN IF NOT EXISTS due_on DATE;

NOTIFY pgrst, 'reload schema';
