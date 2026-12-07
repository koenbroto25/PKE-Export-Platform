const PLATFORM_DEFAULT_PRIVILEGE_ROLE = "cloud_admin";
const EXPECTED_OMITTED_STATEMENTS = 2;

/**
 * Neon exposes platform-owned default ACLs in pg_default_acl. pg_dump includes
 * ALTER DEFAULT PRIVILEGES FOR ROLE cloud_admin statements, but neondb_owner
 * must not impersonate or alter the platform's cloud_admin role in the
 * isolated restore. Those two public-schema defaults grant privileges to
 * neon_superuser and are not application runtime grants.
 *
 * Preserve all object-level GRANT/REVOKE statements and all other default ACLs.
 */
export function stripPlatformOwnedDefaultPrivileges(sql, expectedCount = EXPECTED_OMITTED_STATEMENTS) {
  const output = [];
  let skipping = false;
  let removed = 0;

  for (const line of String(sql).split(/\r?\n/)) {
    if (!skipping && /^\s*ALTER\s+DEFAULT\s+PRIVILEGES\s+FOR\s+ROLE\s+"?cloud_admin"?\b/i.test(line)) {
      skipping = true;
    }

    if (skipping) {
      if (line.includes(";")) {
        skipping = false;
        removed += 1;
      }
      continue;
    }

    output.push(line);
  }

  if (skipping) {
    throw new Error("Incomplete cloud_admin default-privilege statement in pg_dump output.");
  }
  if (removed !== expectedCount) {
    throw new Error(
      "Expected to omit " + expectedCount + " Neon cloud_admin default-privilege statements; found " + removed + ".",
    );
  }

  return { sql: output.join("\n"), removed };
}
