-- PIN clients can now do what signed-in clients do: review design selections
-- (with their allowances) and approve or decline them, and approve or decline
-- change orders. Every function checks the project PIN with the same lockout
-- as the other PIN functions, works only on that project's rows, and only on
-- items still waiting for the client.

-- Selections + allowances for the PIN portal.
CREATE OR REPLACE FUNCTION public.get_pin_selections(p_project_id UUID, p_pin TEXT)
RETURNS JSONB
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key TEXT := 'project:' || coalesce(p_project_id::text, '');
  v_allow JSONB;
BEGIN
  PERFORM pin_assert_not_locked(v_key);
  IF NOT pin_is_valid(p_project_id, p_pin) THEN
    PERFORM pin_record_failure(v_key);
    RETURN NULL;
  END IF;
  SELECT allowances_json INTO v_allow FROM remodel_budgets WHERE project_id = p_project_id;
  RETURN jsonb_build_object(
    'specs', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', s.id, 'room_category', s.room_category, 'product_name', s.product_name, 'supplier', s.supplier,
        'unit_price', s.unit_price, 'unit_type', s.unit_type, 'quantity', s.quantity,
        'installed_cost', s.installed_cost, 'phase_tag', s.phase_tag, 'designer_notes', s.designer_notes,
        'status', s.status, 'client_feedback', s.client_feedback,
        'allowance_key', to_jsonb(s) -> 'allowance_key'
      ) ORDER BY s.created_at)
      FROM design_specs s
      WHERE s.project_id = p_project_id
    ), '[]'::jsonb),
    'allowances', CASE WHEN jsonb_typeof(v_allow) = 'array' THEN v_allow ELSE '[]'::jsonb END
  );
END;
$$;

-- Approve or decline one selection that is waiting for the client.
CREATE OR REPLACE FUNCTION public.pin_respond_to_spec(
  p_project_id UUID, p_pin TEXT, p_spec_id UUID, p_status TEXT, p_feedback TEXT DEFAULT ''
)
RETURNS BOOLEAN
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key TEXT := 'project:' || coalesce(p_project_id::text, '');
BEGIN
  PERFORM pin_assert_not_locked(v_key);
  IF NOT pin_is_valid(p_project_id, p_pin) THEN
    PERFORM pin_record_failure(v_key);
    RETURN FALSE;
  END IF;
  IF p_status NOT IN ('approved', 'declined') THEN
    RAISE EXCEPTION 'A selection can only be approved or declined.' USING ERRCODE = '22023';
  END IF;
  UPDATE design_specs
  SET    status = p_status, client_feedback = left(coalesce(p_feedback, ''), 1000)
  WHERE  id = p_spec_id AND project_id = p_project_id AND status = 'pending_review';
  RETURN FOUND;
END;
$$;

-- Approve or decline one pending change order, signed with the client's typed name.
CREATE OR REPLACE FUNCTION public.pin_respond_to_change_order(
  p_project_id UUID, p_pin TEXT, p_change_id UUID, p_action TEXT, p_signed_name TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_key  TEXT := 'project:' || coalesce(p_project_id::text, '');
  v_name TEXT := left(btrim(coalesce(p_signed_name, '')), 120);
BEGIN
  PERFORM pin_assert_not_locked(v_key);
  IF NOT pin_is_valid(p_project_id, p_pin) THEN
    PERFORM pin_record_failure(v_key);
    RETURN FALSE;
  END IF;
  IF p_action NOT IN ('approved', 'declined') THEN
    RAISE EXCEPTION 'A change order can only be approved or declined.' USING ERRCODE = '22023';
  END IF;
  IF length(v_name) < 2 THEN
    RAISE EXCEPTION 'Type your full name to sign.' USING ERRCODE = '22023';
  END IF;

  IF p_action = 'approved' THEN
    UPDATE change_works SET status = 'approved', approved_at = now(), approved_by = v_name
    WHERE id = p_change_id AND project_id = p_project_id AND status = 'pending';
  ELSE
    UPDATE change_works SET status = 'declined', declined_at = now()
    WHERE id = p_change_id AND project_id = p_project_id AND status = 'pending';
  END IF;
  IF NOT FOUND THEN RETURN FALSE; END IF;

  INSERT INTO approvals (change_work_id, action, signed_by, notes)
  VALUES (p_change_id, p_action, v_name, 'Signed in the client portal (project PIN)');
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.get_pin_selections(UUID, TEXT)                              FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pin_respond_to_spec(UUID, TEXT, UUID, TEXT, TEXT)           FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pin_respond_to_change_order(UUID, TEXT, UUID, TEXT, TEXT)   FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pin_selections(UUID, TEXT)                            TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pin_respond_to_spec(UUID, TEXT, UUID, TEXT, TEXT)         TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pin_respond_to_change_order(UUID, TEXT, UUID, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
