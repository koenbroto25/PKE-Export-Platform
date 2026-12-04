-- Migration 122: Platform Admin internal workspace access across Projects.
-- Platform Admin is not a Project member; no synthetic memberships or role assignments are created.
-- Partner portals and restricted financial actions remain explicitly excluded.
BEGIN;

CREATE OR REPLACE FUNCTION public.pke_platform_admin_project_permission_allowed(
  p_permission_code text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT CASE
    WHEN p_permission_code IS NULL OR btrim(p_permission_code) = '' THEN false
    WHEN p_permission_code LIKE 'buyer.%'
      OR p_permission_code LIKE 'supplier.%'
      OR p_permission_code LIKE 'funder.%'
      OR p_permission_code LIKE 'transporter.%'
      OR p_permission_code IN (
        'buyer.shipment.view',
        'supplier.view',
        'funder.view',
        'record_truck_trips',
        'verify_checkpoints'
      ) THEN false
    WHEN p_permission_code LIKE 'payment.%' AND p_permission_code <> 'payment.view' THEN false
    WHEN p_permission_code LIKE 'finance.%' AND p_permission_code <> 'finance.view' THEN false
    WHEN p_permission_code LIKE 'accounting.%' AND p_permission_code <> 'accounting.view' THEN false
    ELSE true
  END
$function$;

REVOKE ALL ON FUNCTION public.pke_platform_admin_project_permission_allowed(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pke_platform_admin_project_permission_allowed(text) TO app_runtime_secure;

CREATE OR REPLACE FUNCTION public.pke_has_project_permission(
  p_project_id uuid,
  p_permission_code text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT (
      public.pke_is_platform_admin()
      AND public.pke_platform_admin_project_permission_allowed(p_permission_code)
      AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = p_project_id)
    )
    OR EXISTS (
      SELECT 1
        FROM public.project_role_assignments a
        JOIN public.project_members pm
          ON pm.id = a.project_member_id
         AND pm.project_id = a.project_id
         AND pm.user_id = a.user_id
        JOIN public.project_roles pr
          ON pr.id = a.project_role_id
         AND pr.project_id = a.project_id
        JOIN public.project_role_permissions prp
          ON prp.project_role_id = pr.id
         AND prp.project_id = pr.project_id
        JOIN public.permissions perm ON perm.id = prp.permission_id
        JOIN public.projects proj ON proj.id = a.project_id
        JOIN public.users u ON u.id = a.user_id
       WHERE a.project_id = p_project_id
         AND a.user_id = NULLIF(current_setting('app.current_user_id', true),'')::uuid
         AND a.is_active = true
         AND a.revoked_at IS NULL
         AND (a.expires_at IS NULL OR a.expires_at > now())
         AND pm.is_active = true
         AND pm.deactivated_at IS NULL
         AND (pm.expires_at IS NULL OR pm.expires_at > now())
         AND pr.is_active = true
         AND proj.is_active = true
         AND u.is_active = true
         AND perm.is_active = true
         AND perm.code = p_permission_code
         AND NOT (
           pr.role_code = 'funder'
           AND (
             p_permission_code LIKE 'finance.%'
             OR p_permission_code LIKE 'accounting.%'
             OR p_permission_code LIKE 'reports.%'
             OR p_permission_code LIKE 'payment.%'
             OR p_permission_code IN ('report.view', 'view_financial', 'view_rab')
           )
         )
    )
$function$;

CREATE OR REPLACE FUNCTION public.pke_has_any_project_permission(
  p_permission_code text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT (
      public.pke_is_platform_admin()
      AND public.pke_platform_admin_project_permission_allowed(p_permission_code)
    )
    OR EXISTS (
      SELECT 1
        FROM public.project_role_assignments a
        JOIN public.project_members pm
          ON pm.id = a.project_member_id AND pm.project_id = a.project_id AND pm.user_id = a.user_id
        JOIN public.project_roles pr
          ON pr.id = a.project_role_id AND pr.project_id = a.project_id
        JOIN public.project_role_permissions prp
          ON prp.project_role_id = pr.id AND prp.project_id = pr.project_id
        JOIN public.permissions perm ON perm.id = prp.permission_id
        JOIN public.projects proj ON proj.id = a.project_id
        JOIN public.users u ON u.id = a.user_id
       WHERE a.user_id = NULLIF(current_setting('app.current_user_id', true),'')::uuid
         AND a.is_active = true AND a.revoked_at IS NULL
         AND (a.expires_at IS NULL OR a.expires_at > now())
         AND pm.is_active = true AND pm.deactivated_at IS NULL
         AND (pm.expires_at IS NULL OR pm.expires_at > now())
         AND pr.is_active = true AND proj.is_active = true
         AND u.is_active = true AND perm.is_active = true
         AND perm.code = p_permission_code
         AND NOT (
           pr.role_code = 'funder'
           AND (
             p_permission_code LIKE 'finance.%'
             OR p_permission_code LIKE 'accounting.%'
             OR p_permission_code LIKE 'reports.%'
             OR p_permission_code LIKE 'payment.%'
             OR p_permission_code IN ('report.view', 'view_financial', 'view_rab')
           )
         )
    )
$function$;

CREATE OR REPLACE FUNCTION public.pke_has_any_project_access()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT public.pke_is_platform_admin()
    OR EXISTS (
      SELECT 1
        FROM public.project_members pm
        JOIN public.projects p ON p.id = pm.project_id
        JOIN public.users u ON u.id = pm.user_id
       WHERE pm.user_id = NULLIF(current_setting('app.current_user_id',true),'')::uuid
         AND pm.is_active = true
         AND pm.deactivated_at IS NULL
         AND (pm.expires_at IS NULL OR pm.expires_at > now())
         AND p.is_active = true
         AND u.is_active = true
    )
$function$;

-- Defense in depth: platform principals never inherit Buyer portal identity.
CREATE OR REPLACE FUNCTION public.pke_has_buyer_permission(
  p_buyer_id uuid,
  p_permission_code text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public'
AS $function$
  SELECT NOT public.pke_is_platform_admin()
    AND EXISTS (
      SELECT 1
        FROM public.projects p
        JOIN public.contract_programs cp ON cp.id = p.contract_program_id
       WHERE cp.buyer_id = p_buyer_id
         AND public.pke_has_project_permission(p.id, p_permission_code)
    )
$function$;

DO $verify$
DECLARE v_admin uuid;
BEGIN
  SELECT id INTO v_admin FROM public.users WHERE role::text='admin' AND is_active=true ORDER BY created_at LIMIT 1;
  IF v_admin IS NULL THEN RAISE EXCEPTION 'No active Platform Admin fixture is available for Migration 122 verification.'; END IF;
  IF NOT public.pke_platform_admin_project_permission_allowed('project.view')
     OR NOT public.pke_platform_admin_project_permission_allowed('operations.view')
     OR NOT public.pke_platform_admin_project_permission_allowed('finance.view') THEN
    RAISE EXCEPTION 'Platform Admin internal workspace permission allowlist is incomplete.';
  END IF;
  IF public.pke_platform_admin_project_permission_allowed('buyer.shipment.view')
     OR public.pke_platform_admin_project_permission_allowed('supplier.view')
     OR public.pke_platform_admin_project_permission_allowed('payment.execute')
     OR public.pke_platform_admin_project_permission_allowed('payment.approve')
     OR public.pke_platform_admin_project_permission_allowed('finance.update')
     OR public.pke_platform_admin_project_permission_allowed('accounting.post')
     OR public.pke_platform_admin_project_permission_allowed('accounting.reverse') THEN
    RAISE EXCEPTION 'Migration 122 would expose a prohibited partner or financial action.';
  END IF;
END
$verify$;

COMMIT;
