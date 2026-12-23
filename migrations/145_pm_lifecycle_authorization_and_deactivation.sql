-- PKE Migration 145: enforce Admin-provisioned PM eligibility and revoke PM ownership on account deactivation.
-- Prepared for review. This file is not authorization to apply the migration to Neon Production.
BEGIN;

DO $preflight$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'neondb_owner' AND rolbypassrls) THEN
    RAISE EXCEPTION 'neondb_owner must retain BYPASSRLS for the SECURITY DEFINER trigger boundary';
  END IF;
  IF to_regclass('public.pm_appointments') IS NULL
     OR to_regclass('public.project_pm_ownership') IS NULL
     OR to_regclass('public.project_pm_ownership_events') IS NULL
     OR to_regclass('public.approval_events') IS NULL THEN
    RAISE EXCEPTION 'PM lifecycle prerequisite tables are missing';
  END IF;
  IF to_regprocedure('public.pke_admin_set_pm_appointment_status(uuid,text,text)') IS NULL
     OR to_regprocedure('public.pke_admin_set_user_active(uuid,boolean,text)') IS NULL
     OR to_regprocedure('public.pke_is_platform_admin()') IS NULL
     OR to_regprocedure('public.pke_current_user_id()') IS NULL THEN
    RAISE EXCEPTION 'PM lifecycle prerequisite functions are missing';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.project_pm_ownership
    WHERE (pm_user_id IS NULL) <> (appointment_id IS NULL)
  ) THEN
    RAISE EXCEPTION 'Existing Project PM ownership rows contain a mismatched PM/appointment pair';
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.pm_appointments a
      JOIN public.users u ON u.id = a.user_id
     WHERE a.status = 'active'
       AND (u.is_active IS DISTINCT FROM true OR u.neon_auth_user_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user' AND ae.entity_id = u.id
              AND ae.action = 'admin_user_provisioned' AND ae.status = 'succeeded'
         ))
  ) THEN
    RAISE EXCEPTION 'An active PM appointment belongs to an ineligible account; manual reconciliation is required';
  END IF;
  IF EXISTS (
    SELECT 1
      FROM public.project_pm_ownership o
      JOIN public.users u ON u.id = o.pm_user_id
     WHERE o.pm_user_id IS NOT NULL
       AND (u.is_active IS DISTINCT FROM true OR u.neon_auth_user_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user' AND ae.entity_id = u.id
              AND ae.action = 'admin_user_provisioned' AND ae.status = 'succeeded'
         )
         OR NOT EXISTS (
           SELECT 1 FROM public.pm_appointments a
            WHERE a.id = o.appointment_id AND a.user_id = o.pm_user_id AND a.status = 'active'
         ))
  ) THEN
    RAISE EXCEPTION 'An existing Project PM ownership row is not backed by an eligible active appointment; manual reconciliation is required';
  END IF;
END;
$preflight$;

-- An unassigned Project retains its ownership row and history, but has no current PM/appointment.
ALTER TABLE public.project_pm_ownership
  ALTER COLUMN pm_user_id DROP NOT NULL,
  ALTER COLUMN appointment_id DROP NOT NULL;

DO $constraint$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.project_pm_ownership'::regclass
      AND conname = 'project_pm_ownership_pm_appointment_pair_check'
  ) THEN
    ALTER TABLE public.project_pm_ownership
      ADD CONSTRAINT project_pm_ownership_pm_appointment_pair_check
      CHECK (
        (pm_user_id IS NULL AND appointment_id IS NULL)
        OR
        (pm_user_id IS NOT NULL AND appointment_id IS NOT NULL)
      );
  END IF;
END;
$constraint$;

-- A NULL destination represents an explicit unassignment after the PM account is deactivated.
ALTER TABLE public.project_pm_ownership_events
  ALTER COLUMN to_pm_user_id DROP NOT NULL;

-- Reconcile legacy PM rows before installing the deactivation trigger.
-- The current Production audit found five active legacy PM users without Auth/Admin provisioning,
-- four active PM role assignments without an eligible active PM appointment, and no active PM
-- appointments or current Project ownership rows for those accounts.
DO $legacy_reconciliation$
DECLARE
  v_assignment record;
  v_user record;
  v_after jsonb;
  v_admin_id uuid;
  v_reason text := 'Migration 145: legacy PM account is not Admin-provisioned or has no eligible active PM appointment';
BEGIN
  -- Reconcile under an actual active Platform Admin context. Existing
  -- assignment guards require Admin authority and a non-null revoked_by.
  SELECT u.id INTO v_admin_id
    FROM public.users u
   WHERE u.role::text = 'admin'
     AND u.is_active IS TRUE
     AND u.neon_auth_user_id IS NOT NULL
   ORDER BY u.created_at, u.id
   LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'An active Auth-linked Platform Admin is required for PM legacy reconciliation';
  END IF;

  PERFORM set_config('app.current_user_id', v_admin_id::text, true);

  FOR v_assignment IN
    SELECT pra.id, pra.project_id, pra.user_id, to_jsonb(pra) AS before_snapshot
      FROM public.project_role_assignments pra
      JOIN public.project_roles pr
        ON pr.id = pra.project_role_id
       AND pr.project_id = pra.project_id
      JOIN public.users u ON u.id = pra.user_id
     WHERE pr.role_code = 'pm'
       AND pra.is_active = true
       AND pra.revoked_at IS NULL
       AND (
         u.is_active IS DISTINCT FROM true
         OR u.neon_auth_user_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user'
              AND ae.entity_id = u.id
              AND ae.action = 'admin_user_provisioned'
              AND ae.status = 'succeeded'
         )
         OR NOT EXISTS (
           SELECT 1 FROM public.pm_appointments a
            WHERE a.user_id = u.id
              AND a.status = 'active'
         )
       )
  LOOP
    UPDATE public.project_role_assignments pra
       SET is_active = false,
           revoked_at = now(),
           revoked_by = v_admin_id,
           revoke_reason = v_reason,
           updated_at = now()
     WHERE pra.id = v_assignment.id
     RETURNING to_jsonb(pra) INTO v_after;

    INSERT INTO public.audit_events
      (actor_user_id, actor_type, actor_role, action, target_type, target_id,
       project_id, reason, before_snapshot, after_snapshot, metadata, outcome)
    VALUES
      (v_admin_id, 'user', 'platform_admin',
       'project.pm.assignment_revoked_unregistered_legacy_account',
       'project_role_assignment', v_assignment.id, v_assignment.project_id,
       v_reason, v_assignment.before_snapshot, v_after,
       jsonb_build_object('migration', 145, 'pmUserId', v_assignment.user_id),
       'success');
  END LOOP;

  FOR v_user IN
    SELECT u.id, to_jsonb(u) AS before_snapshot
      FROM public.users u
     WHERE u.role::text = 'pm'
       AND u.is_active IS TRUE
       AND (
         u.neon_auth_user_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user'
              AND ae.entity_id = u.id
              AND ae.action = 'admin_user_provisioned'
              AND ae.status = 'succeeded'
         )
       )
  LOOP
    UPDATE public.users u
       SET is_active = false,
           updated_at = now()
     WHERE u.id = v_user.id
     RETURNING to_jsonb(u) INTO v_after;

    INSERT INTO public.audit_events
      (actor_user_id, actor_type, actor_role, action, target_type, target_id,
       reason, before_snapshot, after_snapshot, metadata, outcome)
    VALUES
      (v_admin_id, 'user', 'platform_admin',
       'user.pm_legacy_account_deactivated_unregistered',
       'user', v_user.id, v_reason,
       v_user.before_snapshot, v_after,
       jsonb_build_object('migration', 145, 'requiresAdminProvisioning', true),
       'success');
  END LOOP;

  IF EXISTS (
    SELECT 1
      FROM public.project_role_assignments pra
      JOIN public.project_roles pr
        ON pr.id = pra.project_role_id AND pr.project_id = pra.project_id
      JOIN public.users u ON u.id = pra.user_id
     WHERE pr.role_code = 'pm'
       AND pra.is_active = true
       AND pra.revoked_at IS NULL
       AND (
         u.is_active IS DISTINCT FROM true
         OR u.neon_auth_user_id IS NULL
         OR NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user' AND ae.entity_id = u.id
              AND ae.action = 'admin_user_provisioned' AND ae.status = 'succeeded'
         )
         OR NOT EXISTS (
           SELECT 1 FROM public.pm_appointments a
            WHERE a.user_id = u.id AND a.status = 'active'
         )
       )
  ) THEN
    RAISE EXCEPTION 'Legacy PM assignment reconciliation did not clear every ineligible active assignment';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.users u
     WHERE u.role::text = 'pm'
       AND u.is_active IS TRUE
       AND (u.neon_auth_user_id IS NULL OR NOT EXISTS (
         SELECT 1 FROM public.approval_events ae
          WHERE ae.entity_type = 'user' AND ae.entity_id = u.id
            AND ae.action = 'admin_user_provisioned' AND ae.status = 'succeeded'
       ))
  ) THEN
    RAISE EXCEPTION 'Legacy PM account reconciliation did not deactivate every unregistered PM account';
  END IF;
END;
$legacy_reconciliation$;

CREATE OR REPLACE FUNCTION public.pke_guard_pm_appointment_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_user public.users%ROWTYPE;
BEGIN
  IF NEW.status <> 'active' THEN
    RETURN NEW;
  END IF;

  IF NOT public.pke_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform Admin is required to appoint or reactivate a PM'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_user
    FROM public.users
   WHERE id = NEW.user_id;

  IF NOT FOUND
     OR v_user.is_active IS DISTINCT FROM true
     OR v_user.neon_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'PM must be an active PKE user linked to Neon Auth'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.approval_events ae
     WHERE ae.entity_type = 'user'
       AND ae.entity_id = NEW.user_id
       AND ae.action = 'admin_user_provisioned'
       AND ae.status = 'succeeded'
  ) THEN
    RAISE EXCEPTION 'PM account must first be provisioned by a PKE Platform Admin'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.pke_guard_pm_appointment_eligibility() OWNER TO neondb_owner;
REVOKE ALL ON FUNCTION public.pke_guard_pm_appointment_eligibility() FROM PUBLIC, app_runtime_secure;

DROP TRIGGER IF EXISTS pke_pm_appointment_eligibility_guard ON public.pm_appointments;
CREATE TRIGGER pke_pm_appointment_eligibility_guard
BEFORE INSERT OR UPDATE OF user_id, status
ON public.pm_appointments
FOR EACH ROW
EXECUTE FUNCTION public.pke_guard_pm_appointment_eligibility();

CREATE OR REPLACE FUNCTION public.pke_guard_project_pm_ownership_eligibility()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_user public.users%ROWTYPE;
  v_appointment_id uuid;
BEGIN
  IF NEW.pm_user_id IS NULL OR NEW.appointment_id IS NULL THEN
    IF TG_OP = 'UPDATE'
       AND NEW.pm_user_id IS NULL
       AND NEW.appointment_id IS NULL
       AND OLD.pm_user_id IS NOT NULL
       AND public.pke_is_platform_admin()
       AND EXISTS (
         SELECT 1 FROM public.users u
          WHERE u.id = OLD.pm_user_id
            AND u.is_active IS FALSE
       )
       AND NOT EXISTS (
         SELECT 1 FROM public.pm_appointments a
          WHERE a.id = OLD.appointment_id
            AND a.status = 'active'
       ) THEN
      RETURN NEW;
    END IF;

    RAISE EXCEPTION 'Project PM ownership can be cleared only by Admin after PM account deactivation'
      USING ERRCODE = '23514';
  END IF;

  SELECT * INTO v_user
    FROM public.users
   WHERE id = NEW.pm_user_id;

  IF NOT FOUND
     OR v_user.is_active IS DISTINCT FROM true
     OR v_user.neon_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Project ownership requires an active PM account linked to Neon Auth'
      USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM public.approval_events ae
     WHERE ae.entity_type = 'user'
       AND ae.entity_id = NEW.pm_user_id
       AND ae.action = 'admin_user_provisioned'
       AND ae.status = 'succeeded'
  ) THEN
    RAISE EXCEPTION 'Project PM must be provisioned by a PKE Platform Admin'
      USING ERRCODE = '23514';
  END IF;

  SELECT a.id INTO v_appointment_id
    FROM public.pm_appointments a
   WHERE a.id = NEW.appointment_id
     AND a.user_id = NEW.pm_user_id
     AND a.status = 'active';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Project PM ownership requires the matching active global PM appointment'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.pke_guard_project_pm_ownership_eligibility() OWNER TO neondb_owner;
REVOKE ALL ON FUNCTION public.pke_guard_project_pm_ownership_eligibility() FROM PUBLIC, app_runtime_secure;

DROP TRIGGER IF EXISTS pke_project_pm_ownership_eligibility_guard ON public.project_pm_ownership;
CREATE TRIGGER pke_project_pm_ownership_eligibility_guard
BEFORE INSERT OR UPDATE OF pm_user_id, appointment_id
ON public.project_pm_ownership
FOR EACH ROW
EXECUTE FUNCTION public.pke_guard_project_pm_ownership_eligibility();

CREATE OR REPLACE FUNCTION public.pke_after_user_deactivation_pm_cleanup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor uuid := public.pke_current_user_id();
  v_reason text := 'PM account deactivated by Platform Admin';
  v_appointment_id uuid;
  v_owner public.project_pm_ownership%ROWTYPE;
  v_revoked_assignments integer := 0;
BEGIN
  IF OLD.is_active IS TRUE AND NEW.is_active IS FALSE THEN
    IF v_actor IS NULL OR NOT public.pke_is_platform_admin() THEN
      RAISE EXCEPTION 'Platform Admin context is required to deactivate a PM account'
        USING ERRCODE = '42501';
    END IF;

    -- Revoke every active global appointment through the existing audited lifecycle function.
    FOR v_appointment_id IN
      SELECT a.id
        FROM public.pm_appointments a
       WHERE a.user_id = NEW.id
         AND a.status = 'active'
    LOOP
      PERFORM public.pke_admin_set_pm_appointment_status(
        v_appointment_id,
        'revoked',
        v_reason
      );
    END LOOP;

    -- Defense in depth: also revoke any residual PM role assignment not linked to an active appointment.
    UPDATE public.project_role_assignments a
       SET is_active = false,
           revoked_at = now(),
           revoked_by = v_actor,
           revoke_reason = v_reason,
           updated_at = now()
      FROM public.project_roles r
     WHERE r.id = a.project_role_id
       AND r.project_id = a.project_id
       AND r.role_code = 'pm'
       AND a.user_id = NEW.id
       AND a.is_active = true
       AND a.revoked_at IS NULL;
    GET DIAGNOSTICS v_revoked_assignments = ROW_COUNT;

    -- Keep the Project ownership row, but clear its current PM pointer and append an explicit event.
    FOR v_owner IN
      SELECT *
        FROM public.project_pm_ownership o
       WHERE o.pm_user_id = NEW.id
       FOR UPDATE
    LOOP
      INSERT INTO public.project_pm_ownership_events
        (project_id, from_pm_user_id, to_pm_user_id, actor_user_id, reason)
      VALUES
        (v_owner.project_id, v_owner.pm_user_id, NULL, v_actor, v_reason);

      UPDATE public.project_pm_ownership
         SET pm_user_id = NULL,
             appointment_id = NULL,
             updated_at = now()
       WHERE project_id = v_owner.project_id;

      INSERT INTO public.audit_events
        (actor_user_id, actor_type, actor_role, action, target_type, target_id,
         project_id, reason, before_snapshot, after_snapshot, metadata, outcome)
      VALUES
        (v_actor, 'user', 'platform_admin',
         'project.pm.ownership_cleared_user_deactivated',
         'project_pm_ownership', v_owner.project_id, v_owner.project_id,
         v_reason, to_jsonb(v_owner),
         jsonb_build_object('pmUserId', NULL, 'appointmentId', NULL),
         jsonb_build_object('deactivatedPmUserId', NEW.id),
         'success');
    END LOOP;

    IF v_revoked_assignments > 0 THEN
      INSERT INTO public.audit_events
        (actor_user_id, actor_type, actor_role, action, target_type, target_id,
         reason, metadata, outcome)
      VALUES
        (v_actor, 'user', 'platform_admin',
         'project.pm.assignments_revoked_user_deactivated',
         'user', NEW.id, v_reason,
         jsonb_build_object('revokedAssignments', v_revoked_assignments),
         'success');
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

ALTER FUNCTION public.pke_after_user_deactivation_pm_cleanup() OWNER TO neondb_owner;
REVOKE ALL ON FUNCTION public.pke_after_user_deactivation_pm_cleanup() FROM PUBLIC, app_runtime_secure;

DROP TRIGGER IF EXISTS pke_user_deactivation_pm_cleanup ON public.users;
CREATE TRIGGER pke_user_deactivation_pm_cleanup
AFTER UPDATE OF is_active
ON public.users
FOR EACH ROW
WHEN (OLD.is_active IS TRUE AND NEW.is_active IS FALSE)
EXECUTE FUNCTION public.pke_after_user_deactivation_pm_cleanup();


-- Existing legacy PM accounts may be re-used only through a fresh Admin provisioning action.
CREATE OR REPLACE FUNCTION public.pke_admin_provision_user(p_email text, p_name text, p_reason text)
RETURNS TABLE(user_id uuid, email text, name text, role text, is_active boolean, neon_auth_user_id uuid, provisioning_state text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_actor_id uuid := public.pke_current_user_id();
  v_email text := lower(btrim(COALESCE(p_email, '')));
  v_name text := btrim(COALESCE(p_name, ''));
  v_reason text := btrim(COALESCE(p_reason, ''));
  v_user public.users%ROWTYPE;
  v_count integer;
BEGIN
  IF NOT public.pke_is_platform_admin() THEN
    RAISE EXCEPTION 'platform admin required' USING ERRCODE = '42501';
  END IF;
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'admin actor context is required' USING ERRCODE = '42501';
  END IF;
  IF v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' THEN
    RAISE EXCEPTION 'valid email is required' USING ERRCODE = '22023';
  END IF;
  IF length(v_name) < 2 OR length(v_name) > 160 THEN
    RAISE EXCEPTION 'name length must be 2 to 160 characters' USING ERRCODE = '22023';
  END IF;
  IF length(v_reason) < 5 OR length(v_reason) > 500 THEN
    RAISE EXCEPTION 'audit reason length must be 5 to 500 characters' USING ERRCODE = '22023';
  END IF;

  SELECT count(*)::integer INTO v_count
    FROM public.users AS existing_user
   WHERE lower(existing_user.email) = v_email;
  IF v_count > 1 THEN
    RAISE EXCEPTION 'email matches multiple existing PKE accounts' USING ERRCODE = '23505';
  END IF;

  SELECT existing_user.* INTO v_user
    FROM public.users AS existing_user
   WHERE lower(existing_user.email) = v_email
   FOR UPDATE;

  IF FOUND THEN
    IF v_user.neon_auth_user_id IS NOT NULL THEN
      RAISE EXCEPTION 'email is already linked to an Auth identity' USING ERRCODE = '23505';
    END IF;
    IF v_user.is_active IS DISTINCT FROM false OR v_user.password_hash IS NOT NULL THEN
      RAISE EXCEPTION 'existing PKE account is not an eligible pending account' USING ERRCODE = '23505';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.approval_events ae
       WHERE ae.entity_type = 'user'
         AND ae.entity_id = v_user.id
         AND ae.action = 'admin_user_provisioned'
         AND ae.status = 'pending'
    ) THEN
      IF v_user.role::text = 'pm'
         AND NOT EXISTS (
           SELECT 1 FROM public.approval_events ae
            WHERE ae.entity_type = 'user'
              AND ae.entity_id = v_user.id
              AND ae.action = 'admin_user_provisioned'
              AND ae.status IN ('pending', 'succeeded')
         ) THEN
        INSERT INTO public.approval_events
          (entity_type, entity_id, action, approved_by, status, project_id, created_at, updated_at)
        VALUES
          ('user', v_user.id, 'admin_user_provisioned', v_actor_id, 'pending', NULL, now(), now());

        INSERT INTO public.audit_events
          (actor_user_id, actor_type, actor_role, action, target_type, target_id,
           reason, after_snapshot, metadata, outcome)
        VALUES
          (v_actor_id, 'user', 'admin', 'user.provisioning_restarted_for_legacy_pm',
           'user', v_user.id, v_reason,
           jsonb_build_object('email', v_user.email, 'name', v_user.name,
             'role', v_user.role::text, 'is_active', false, 'auth_linked', false),
           jsonb_build_object('provisioning_state', 'pending_auth', 'legacy_pm_reprovisioned', true),
           'success');
      ELSE
        RAISE EXCEPTION 'pending account lacks its eligible Admin provisioning audit record' USING ERRCODE = '23505';
      END IF;
    END IF;
    RETURN QUERY SELECT v_user.id, v_user.email, v_user.name, v_user.role::text,
                        v_user.is_active, v_user.neon_auth_user_id, 'pending_auth'::text;
    RETURN;
  END IF;

  INSERT INTO public.users (email, name, role, password_hash, is_active, created_at, updated_at)
  VALUES (v_email, v_name, 'viewer', NULL, false, now(), now())
  RETURNING * INTO v_user;

  INSERT INTO public.approval_events
    (entity_type, entity_id, action, approved_by, status, project_id, created_at, updated_at)
  VALUES
    ('user', v_user.id, 'admin_user_provisioned', v_actor_id, 'pending', NULL, now(), now());

  INSERT INTO public.audit_events
    (actor_user_id, actor_type, actor_role, action, target_type, target_id,
     reason, after_snapshot, metadata, outcome)
  VALUES
    (v_actor_id, 'user', 'admin', 'user.provisioned', 'user', v_user.id,
     v_reason,
     jsonb_build_object('email', v_email, 'name', v_name, 'is_active', false, 'auth_linked', false),
     jsonb_build_object('provisioning_state', 'pending_auth'),
     'success');

  RETURN QUERY SELECT v_user.id, v_user.email, v_user.name, v_user.role::text,
                      v_user.is_active, v_user.neon_auth_user_id, 'pending_auth'::text;
END;
$function$;

ALTER FUNCTION public.pke_admin_provision_user(text,text,text) OWNER TO neondb_owner;
REVOKE ALL ON FUNCTION public.pke_admin_provision_user(text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pke_admin_provision_user(text,text,text) TO app_runtime_secure;

DO $verify$
DECLARE
  v_rls_enabled boolean;
  v_force_rls boolean;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.pm_appointments'::regclass
       AND tgname = 'pke_pm_appointment_eligibility_guard'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'PM appointment eligibility trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.project_pm_ownership'::regclass
       AND tgname = 'pke_project_pm_ownership_eligibility_guard'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Project PM ownership eligibility trigger is missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.users'::regclass
       AND tgname = 'pke_user_deactivation_pm_cleanup'
       AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'User deactivation PM cleanup trigger is missing';
  END IF;

  SELECT c.relrowsecurity, c.relforcerowsecurity
    INTO v_rls_enabled, v_force_rls
    FROM pg_class c
   WHERE c.oid = 'public.project_pm_ownership'::regclass;

  IF v_rls_enabled IS DISTINCT FROM true OR v_force_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Existing Project PM ownership RLS must remain enabled and forced';
  END IF;

  SELECT c.relrowsecurity, c.relforcerowsecurity
    INTO v_rls_enabled, v_force_rls
    FROM pg_class c
   WHERE c.oid = 'public.project_pm_ownership_events'::regclass;

  IF v_rls_enabled IS DISTINCT FROM true OR v_force_rls IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Existing Project PM ownership event RLS must remain enabled and forced';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'project_pm_ownership'
       AND column_name IN ('pm_user_id', 'appointment_id')
       AND is_nullable <> 'YES'
  ) OR EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'project_pm_ownership_events'
       AND column_name = 'to_pm_user_id'
       AND is_nullable <> 'YES'
  ) THEN
    RAISE EXCEPTION 'PM unassignment columns must be nullable';
  END IF;

  IF has_function_privilege('app_runtime_secure', 'public.pke_guard_pm_appointment_eligibility()', 'EXECUTE')
     OR has_function_privilege('app_runtime_secure', 'public.pke_guard_project_pm_ownership_eligibility()', 'EXECUTE')
     OR has_function_privilege('app_runtime_secure', 'public.pke_after_user_deactivation_pm_cleanup()', 'EXECUTE') THEN
    RAISE EXCEPTION 'Runtime role must not execute PM lifecycle trigger functions directly';
  END IF;

  IF NOT has_function_privilege('app_runtime_secure', 'public.pke_admin_set_user_active(uuid,boolean,text)', 'EXECUTE')
     OR NOT has_function_privilege('app_runtime_secure', 'public.pke_admin_set_pm_appointment_status(uuid,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('app_runtime_secure', 'public.pke_admin_provision_user(text,text,text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Existing Admin PM lifecycle and provisioning function grants must remain intact';
  END IF;
END;
$verify$;

COMMIT;
