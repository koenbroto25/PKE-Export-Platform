import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// This test deterministically proves which file vitest loads when an
// explicit .js extension is used in an import statement.
//
// Background: Vite's resolve.extensions does NOT redirect explicit .js imports.
// The fix was to delete stale .js orphan files so that vitest falls through
// from .js (not found) to .ts (found).
//
// This test imports from "./resolution-probe.js" — there is no .js file,
// only resolution-probe.ts. If vitest correctly falls through to .ts,
// RESOLUTION_PROBE_SOURCE should be "typescript".

import { RESOLUTION_PROBE_SOURCE, RESOLUTION_PROBE_FILE } from "./resolution-probe.js";

describe("Vitest module resolution for explicit .js imports", () => {
  it.each(["../auth.js", "../schema.js", "../db.js", "../runtime-security.js", "../index.js"])(
    "keeps critical stale JavaScript shadow absent: %s",
    (relativePath) => {
      const staleShadowPath = fileURLToPath(new URL(relativePath, import.meta.url));
      expect(existsSync(staleShadowPath)).toBe(false);
    },
  );

  it("loads the .ts file when no stale .js file exists", () => {
    // When src/auth.js (stale) was deleted, vitest correctly resolves
    // `from "./auth.js"` to src/auth.ts (current TypeScript source).
    // This probe proves that behavior with a dedicated test pair.
    console.log(`Resolution probe loaded: ${RESOLUTION_PROBE_FILE} (source: ${RESOLUTION_PROBE_SOURCE})`);
    expect(RESOLUTION_PROBE_SOURCE).toBe("typescript");
  });

  it("proves which file was loaded by checking the file identifier", () => {
    // This assertion makes it impossible to accidentally pass by
    // both files having the same values
    expect(RESOLUTION_PROBE_FILE).toBe("resolution-probe.ts");
  });
});
