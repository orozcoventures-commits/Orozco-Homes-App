-- Clients can see their own project's schedule in the portal — task name,
-- dates and status only. Never the subcontractor, equipment, notes or links
-- between tasks.
--
-- Until now a signed-in client could, in principle, read every column of their
-- project's rows in job_schedules straight from the database (notes included),
-- even though the portal never showed it. That direct read is removed; clients
-- get only the safe columns through the two functions below. Admin access is
-- unchanged ("job_schedules: admin full").

DROP POLICY IF EXISTS "job_schedules: client read own" ON public.job_schedules;

-- Signed-in client (or admin) — the caller must be able to open the project.
CREATE OR REPLACE FUNCTION public.get_project_schedule(p_project_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_project_id IS NULL
     OR NOT (coalesce(public.get_user_role(), '') = 'admin' OR public.user_can_access_project(p_project_id)) THEN
    RETURN NULL;
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'task_name', task_name, 'start', start_datetime, 'end', end_datetime, 'status', status
    ) ORDER BY start_datetime, task_name)
    FROM public.job_schedules
    WHERE project_id = p_project_id
  ), '[]'::jsonb);
END;
$$;

-- PIN client — same answer, after the PIN check and lockout used by every PIN function.
CREATE OR REPLACE FUNCTION public.get_pin_project_schedule(p_project_id UUID, p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key TEXT := 'project:' || coalesce(p_project_id::text, '');
BEGIN
  PERFORM pin_assert_not_locked(v_key);
  IF NOT pin_is_valid(p_project_id, p_pin) THEN
    PERFORM pin_record_failure(v_key);
    RETURN NULL;
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', id, 'task_name', task_name, 'start', start_datetime, 'end', end_datetime, 'status', status
    ) ORDER BY start_datetime, task_name)
    FROM public.job_schedules
    WHERE project_id = p_project_id
  ), '[]'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.get_project_schedule(UUID)           FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_pin_project_schedule(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_project_schedule(UUID)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pin_project_schedule(UUID, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
