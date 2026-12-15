-- PKE Production migration 030
-- Validate the five pre-existing foreign keys after a read-only orphan check returned zero.
-- No rows are inserted, updated, or deleted by this migration.

ALTER TABLE public.buyers
  VALIDATE CONSTRAINT buyers_country_code_fkey;

ALTER TABLE public.pks_sites
  VALIDATE CONSTRAINT pks_sites_country_code_fkey;

ALTER TABLE public.ports
  VALIDATE CONSTRAINT ports_country_code_fkey;

ALTER TABLE public.projects
  VALIDATE CONSTRAINT projects_export_country_code_fkey;

ALTER TABLE public.project_members
  VALIDATE CONSTRAINT project_members_project_role_same_project_fkey;
