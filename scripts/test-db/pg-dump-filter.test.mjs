import test from "node:test";
import assert from "node:assert/strict";
import { stripPlatformOwnedDefaultPrivileges } from "./pg-dump-filter.mjs";

test("omits only Neon cloud_admin default ACLs and preserves application grants", () => {
  const dump = [
    "GRANT SELECT ON TABLE public.projects TO app_runtime_secure;",
    "ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON TABLES TO neon_superuser;",
    "ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO neon_superuser;",
    "ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner GRANT EXECUTE ON FUNCTIONS TO neondb_owner;",
    "GRANT USAGE ON SCHEMA public TO app_runtime_secure;",
  ].join("\n");

  const result = stripPlatformOwnedDefaultPrivileges(dump);
  assert.equal(result.removed, 2);
  assert.match(result.sql, /GRANT SELECT ON TABLE public\.projects TO app_runtime_secure;/);
  assert.match(result.sql, /ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner/);
  assert.match(result.sql, /GRANT USAGE ON SCHEMA public TO app_runtime_secure;/);
  assert.doesNotMatch(result.sql, /ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin/);
});

test("fails closed when the source Neon default ACL inventory changes", () => {
  assert.throws(
    () => stripPlatformOwnedDefaultPrivileges("ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin GRANT ALL ON TABLES TO neon_superuser;"),
    /Expected to omit 2 Neon cloud_admin default-privilege statements; found 1/,
  );
});

test("fails closed on an incomplete platform default ACL statement", () => {
  assert.throws(
    () => stripPlatformOwnedDefaultPrivileges("ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin GRANT ALL ON TABLES"),
    /Incomplete cloud_admin default-privilege statement/,
  );
});
