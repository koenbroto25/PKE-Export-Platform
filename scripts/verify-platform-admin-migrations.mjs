import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const expected = new Map([
  ["migrations/122_platform_admin_cross_project_workspace_access.sql", "486ee7a0dc33cdbfd3a45c5ba1ae39e241f7ad42ac53ff214ef6ce1fd38940fa"],
  ["migrations/123_restore_project_permission_and_document_resolvers.sql", "884aa7caf4334b12147b15333d41be32d3f0df601cab389672a6ba0ce587e6e3"],
]);

let failed = false;
for (const [path, expectedSha256] of expected) {
  const actualSha256 = createHash("sha256").update(readFileSync(path)).digest("hex");
  const pass = actualSha256 === expectedSha256;
  console.log(`${pass ? "PASS" : "FAIL"} ${path} SHA-256 ${actualSha256}`);
  if (!pass) failed = true;
}
if (failed) process.exit(1);
