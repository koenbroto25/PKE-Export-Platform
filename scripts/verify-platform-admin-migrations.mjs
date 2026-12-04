import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const expected = new Map([
  ["migrations/122_platform_admin_cross_project_workspace_access.sql", "1a7d61ac30480e361f35504f923d7ed290c441020385ab9fab2e8823ba9aaad5"],
  ["migrations/123_restore_project_permission_and_document_resolvers.sql", "d6dd14cd71a2091d6ed96160881b564b7c45a516115344c548e20f632ffe3b35"],
]);

let failed = false;
for (const [path, expectedSha256] of expected) {
  const actualSha256 = createHash("sha256").update(readFileSync(path)).digest("hex");
  const pass = actualSha256 === expectedSha256;
  console.log(`${pass ? "PASS" : "FAIL"} ${path} SHA-256 ${actualSha256}`);
  if (!pass) failed = true;
}
if (failed) process.exit(1);
