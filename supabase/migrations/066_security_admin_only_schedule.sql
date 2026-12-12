-- Migration 066: Crew list, equipment list and schedule helpers are admin-only
--
-- Found in the December 2026 client-portal security review:
--   1. "subcontractors" (the old Job Schedule crew list: names, trades, emails,
--      phones) and "resources" (equipment) could be read by ANY signed-in
--      account — including a stranger who creates an account on the login
--      page. Only the admin's Schedule page uses them, so reading is now
--      admin-only (the admin policies from migration 024 stay).
--   2. cascade_dependency_shift and remove_schedule_from_dependencies change
--      job_schedules rows and skip row security (SECURITY DEFINER), and anyone
--      could call them. They now refuse anyone but an admin.
--
-- Safe to re-run.

-- ── 1. Crew and equipment lists: admin only ──────────────────────────────────
DROP POLICY IF EXISTS "subcontractors: signed-in read" ON public.subcontractors;
DROP POLICY IF EXISTS "subcontractors: anyone read"    ON public.subcontractors;
DROP POLICY IF EXISTS "resources: signed-in read"      ON public.resources;
DROP POLICY IF EXISTS "resources: anyone read"         ON public.resources;

-- ── 2. Schedule helpers: admin only ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.cascade_dependency_shift(
  p_root_id  UUID,
  p_interval INTERVAL,
  p_visited  UUID[] DEFAULT '{}'
)
RETURNS SETOF UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  dep_id UUID;
BEGIN
  IF coalesce(public.get_user_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'Only an admin can change the schedule' USING ERRCODE = '42501';
  END IF;

  FOR dep_id IN
    SELECT id FROM public.job_schedules
    WHERE  p_root_id = ANY(dependencies)
      AND  id <> ALL(p_visited || p_root_id)
  LOOP
    UPDATE public.job_schedules
    SET    start_datetime = start_datetime + p_interval,
           end_datetime   = end_datetime   + p_interval
    WHERE  id = dep_id;

    RETURN NEXT dep_id;

    -- Recurse: shift dependents of dep_id
    RETURN QUERY SELECT * FROM public.cascade_dependency_shift(
      dep_id, p_interval, p_visited || dep_id
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_schedule_from_dependencies(p_id UUID)
RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF coalesce(public.get_user_role(), '') <> 'admin' THEN
    RAISE EXCEPTION 'Only an admin can change the schedule' USING ERRCODE = '42501';
  END IF;
  UPDATE public.job_schedules
  SET    dependencies = array_remove(dependencies, p_id)
  WHERE  p_id = ANY(dependencies);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cascade_dependency_shift(UUID, INTERVAL, UUID[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.remove_schedule_from_dependencies(UUID)          FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION public.cascade_dependency_shift(UUID, INTERVAL, UUID[]) TO authenticated;
GRANT  EXECUTE ON FUNCTION public.remove_schedule_from_dependencies(UUID)          TO authenticated;
