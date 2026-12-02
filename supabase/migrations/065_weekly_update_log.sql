-- Migration 065: Progress Updates become a weekly log
--
-- Each weekly update is kept (a new entry per week) instead of being
-- overwritten, can show photos from the Photo Log, and records when the
-- client was told about it.
--   week_of     – the week the update is for (Monday)
--   created_at  – when the entry was posted (ordering of the log)
--   photo_ids   – photo_logs rows shown with the update
--   notified_at – when the client was sent a message or email about it
-- Existing updates keep their date as their week.
--
-- Safe to re-run.

ALTER TABLE public.weekly_updates ADD COLUMN IF NOT EXISTS week_of DATE;
ALTER TABLE public.weekly_updates ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ;
ALTER TABLE public.weekly_updates ADD COLUMN IF NOT EXISTS photo_ids UUID[] NOT NULL DEFAULT '{}';
ALTER TABLE public.weekly_updates ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;

UPDATE public.weekly_updates SET created_at = updated_at WHERE created_at IS NULL;
UPDATE public.weekly_updates SET week_of = (date_trunc('week', updated_at))::date WHERE week_of IS NULL;

ALTER TABLE public.weekly_updates ALTER COLUMN created_at SET DEFAULT NOW();
ALTER TABLE public.weekly_updates ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE public.weekly_updates ALTER COLUMN week_of SET DEFAULT (date_trunc('week', NOW()))::date;
ALTER TABLE public.weekly_updates ALTER COLUMN week_of SET NOT NULL;

CREATE INDEX IF NOT EXISTS weekly_updates_project_week_idx ON public.weekly_updates (project_id, week_of DESC, created_at DESC);

NOTIFY pgrst, 'reload schema';
