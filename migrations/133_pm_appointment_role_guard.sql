-- PKE PM appointment role invariant
-- Forward-only replacement: preserve the existing SECURITY DEFINER boundary and ACL.
-- This migration is prepared for review; do not apply to Production without owner approval.

CREATE OR REPLACE FUNCTION public.pke_admin_appoint_pm(
  p_user_id uuid,
  p_reason text
)
RETURNS public.pm_appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := public.pke_current_user_id();
  v_user public.users%ROWTYPE;
  v_row public.pm_appointments%ROWTYPE;
BEGIN
  IF NOT public.pke_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin required'
      USING ERRCODE = '42501';
  END IF;

  IF length(btrim(coalesce(p_reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Reason required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO v_user
  FROM public.users
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND
     OR v_user.role::text IS DISTINCT FROM 'pm'
     OR v_user.is_active IS DISTINCT FROM true
     OR v_user.neon_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'PM user must have PM role, be active, and be linked to Neon Auth'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
  INTO v_row
  FROM public.pm_appointments
  WHERE user_id = p_user_id
    AND status = 'active'
  FOR UPDATE;

  IF FOUND THEN
    RETURN v_row;
  END IF;

  INSERT INTO public.pm_appointments (
    user_id, status, appointed_by, appointed_at
  )
  VALUES (
    p_user_id, 'active', v_actor, now()
  )
  RETURNING * INTO v_row;

  INSERT INTO public.pm_appointment_events (
    appointment_id, user_id, actor_user_id, event_code, reason, after_snapshot
  )
  VALUES (
    v_row.id, p_user_id, v_actor, 'appointed', p_reason, to_jsonb(v_row)
  );

  RETURN v_row;
END;
$function$;
