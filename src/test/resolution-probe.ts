// Resolution probe — .ts version
// This file exists alongside resolution-probe.js to test which one
// Vite/vitest actually loads when an explicit .js import is used.
// The .js version was deleted as part of the stale-file cleanup.
// This file remains as the resolution target for the probe test.
export const RESOLUTION_PROBE_SOURCE = "typescript";
export const RESOLUTION_PROBE_FILE = "resolution-probe.ts";
