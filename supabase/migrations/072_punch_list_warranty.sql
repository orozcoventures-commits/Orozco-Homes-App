-- Punch list and warranty requests (Projects → Punch List).
--
-- project_punch_items — one row per item:
--   kind 'punch'    : final fixes before closing the job (added by you).
--   kind 'warranty' : a problem reported after the job (by the client in the
--                     portal, or by you after a phone call).
--   status open → scheduled → done; "response" is your note the client sees.
--
-- Admins have full access. Clients never read the table directly: they get
-- their own project's items through the functions below, and can only add a
-- warranty request once the project is Completed.
--
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS public.project_punch_items (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    UUID        NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  kind          TEXT        NOT NULL DEFAULT 'punch' CHECK (kind IN ('punch', 'warranty')),
  title         TEXT        NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  details       TEXT        NOT NULL DEFAULT '' CHECK (length(details) <= 2000),
  status        TEXT        NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'scheduled', 'done')),
  response      TEXT        NOT NULL DEFAULT '' CHECK (length(response) <= 1000),
  reported_by   TEXT        NOT NULL DEFAULT 'contractor' CHECK (reported_by IN ('contractor', 'client')),
  reporter_name TEXT        NOT NULL DEFAULT '' CHECK (length(reporter_name) <= 200),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at       TIMESTAMPTZ,
  created_by    UUID        DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS project_punch_items_project_idx ON public.project_punch_items (project_id, created_at);

ALTER TABLE public.project_punch_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "project_punch_items: admin all" ON public.project_punch_items;
CREATE POLICY "project_punch_items: admin all"
  ON public.project_punch_items FOR ALL TO authenticated
  USING (get_user_role() = 'admin')
  WITH CHECK (get_user_role() = 'admin');
REVOKE ALL ON public.project_punch_items FROM anon;

-- What a client may see: the project's stage and its items (no internal ids
-- beyond the item id, no creator).
CREATE OR REPLACE FUNCTION public.punch_items_for_client(p_project_id UUID)
RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'stage', (SELECT stage FROM public.projects WHERE id = p_project_id),
    'items', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', id, 'kind', kind, 'title', title, 'details', details, 'status', status,
        'response', response, 'reported_by', reported_by, 'created_at', created_at, 'done_at', done_at
      ) ORDER BY created_at)
      FROM public.project_punch_items WHERE project_id = p_project_id
    ), '[]'::jsonb));
$$;

-- Adds a client's warranty request. Only for a Completed project, at most 20
-- open client requests per project (stops a flood).
CREATE OR REPLACE FUNCTION public.punch_add_client_warranty(p_project_id UUID, p_title TEXT, p_details TEXT, p_name TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_title TEXT := left(btrim(coalesce(p_title, '')), 200);
  v_id    UUID;
BEGIN
  IF length(v_title) < 3 THEN
    RAISE EXCEPTION 'Please describe the problem in a few words.';
  END IF;
  IF (SELECT stage FROM public.projects WHERE id = p_project_id) IS DISTINCT FROM 'completed' THEN
    RETURN NULL;
  END IF;
  IF (SELECT count(*) FROM public.project_punch_items
      WHERE project_id = p_project_id AND reported_by = 'client' AND status <> 'done') >= 20 THEN
    RAISE EXCEPTION 'You have many open requests already — please call us.';
  END IF;
  INSERT INTO public.project_punch_items (project_id, kind, title, details, reported_by, reporter_name, created_by)
  VALUES (p_project_id, 'warranty', v_title, left(coalesce(p_details, ''), 2000), 'client', left(btrim(coalesce(p_name, '')), 200), auth.uid())
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Signed-in client (or admin).
CREATE OR REPLACE FUNCTION public.get_project_punch(p_project_id UUID)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_project_id IS NULL
     OR NOT (coalesce(public.get_user_role(), '') = 'admin' OR public.user_can_access_project(p_project_id)) THEN
    RETURN NULL;
  END IF;
  RETURN public.punch_items_for_client(p_project_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.report_warranty_issue(p_project_id UUID, p_title TEXT, p_details TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_project_id IS NULL OR NOT public.user_can_access_project(p_project_id) THEN
    RETURN NULL;
  END IF;
  RETURN public.punch_add_client_warranty(p_project_id, p_title, p_details,
    (SELECT full_name FROM public.profiles WHERE id = auth.uid()));
END;
$$;

-- PIN client — after the PIN check and lockout used by every PIN function.
CREATE OR REPLACE FUNCTION public.get_pin_project_punch(p_project_id UUID, p_pin TEXT)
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
  RETURN public.punch_items_for_client(p_project_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.pin_report_warranty_issue(p_project_id UUID, p_pin TEXT, p_title TEXT, p_details TEXT, p_name TEXT)
RETURNS UUID
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key TEXT := 'project:' || coalesce(p_project_id::text, '');
BEGIN
  PERFORM pin_assert_not_locked(v_key);
  IF NOT pin_is_valid(p_project_id, p_pin) THEN
    PERFORM pin_record_failure(v_key);
    RETURN NULL;
  END IF;
  RETURN public.punch_add_client_warranty(p_project_id, p_title, p_details, p_name);
END;
$$;

-- The two helpers are internal: nobody calls them directly.
REVOKE ALL ON FUNCTION public.punch_items_for_client(UUID)                       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.punch_add_client_warranty(UUID, TEXT, TEXT, TEXT)  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_project_punch(UUID)                            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.report_warranty_issue(UUID, TEXT, TEXT)            FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_pin_project_punch(UUID, TEXT)                  FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pin_report_warranty_issue(UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_project_punch(UUID)                         TO authenticated;
GRANT EXECUTE ON FUNCTION public.report_warranty_issue(UUID, TEXT, TEXT)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pin_project_punch(UUID, TEXT)               TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pin_report_warranty_issue(UUID, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
