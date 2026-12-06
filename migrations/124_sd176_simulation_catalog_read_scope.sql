-- PKE Migration 124: narrowly expose the single SD-176 simulation scenario to the runtime role.
-- No write privileges are added. Existing SELECT grants remain unchanged.
-- This policy is intentionally limited by immutable scenario code, project UUID,
-- simulation_only=true, and scenario_status='simulation'.

CREATE POLICY p17b_simulation_sd176_runtime_read
ON public.p17b_logistics_simulation_scenarios
FOR SELECT
TO app_runtime_secure
USING (
  scenario_code = 'SD-176-ALL-MODULES'
  AND project_id = 'd0000000-0000-4000-8000-000000000002'::uuid
  AND simulation_only IS TRUE
  AND scenario_status = 'simulation'
);
