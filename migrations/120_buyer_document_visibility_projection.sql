-- Migration 120: Buyer document visibility is explicit, Project-scoped and read-only.
-- PREPARED ONLY: validate on an isolated Neon branch. Production application requires its own release approval.
BEGIN;

DROP POLICY IF EXISTS buyer_project_export_documents_read ON public.project_export_documents;
CREATE POLICY buyer_project_export_documents_read
  ON public.project_export_documents
  FOR SELECT TO app_runtime_secure
  USING (
    status = 'approved'
    AND upload_verified_at IS NOT NULL
    AND sha256_checksum IS NOT NULL
    AND object_key IS NOT NULL
    AND storage_bucket = 'pke-private-documents'
    AND legal_hold IS FALSE
    AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
    AND EXISTS (
      SELECT 1
        FROM public.buyer_auth_user_mappings m
        JOIN public.users u
          ON u.id = m.user_id
         AND u.is_active IS TRUE
         AND u.neon_auth_user_id IS NOT NULL
        JOIN public.buyers b
          ON b.id = m.buyer_id
         AND b.is_active IS TRUE
       WHERE m.user_id = public.pke_current_user_id()
         AND m.mapping_status = 'active'
         AND EXISTS (
           SELECT 1
             FROM public.buyer_visibility_grants g
            WHERE g.project_id = project_export_documents.project_id
              AND g.buyer_id = m.buyer_id
              AND g.shipment_id IS NULL
              AND g.scope = 'documents_view'
              AND g.status = 'active'
              AND (g.expires_at IS NULL OR g.expires_at > now())
         )
    )
  );

COMMENT ON POLICY buyer_project_export_documents_read
  ON public.project_export_documents
  IS 'Buyer may read metadata only for approved, upload-verified, non-expired, non-held Project documents when an active identity mapping and Project-wide documents_view grant exist. Download authorization is separately enforced by the API and documents_download grant.';

COMMIT;
