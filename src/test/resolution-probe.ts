// Resolution probe target for explicit .js import fallback.
// Intentionally, no resolution-probe.js counterpart exists. The test imports
// "./resolution-probe.js" and verifies that Vite falls back to this TypeScript
// module. Reintroducing a stale JavaScript shadow should make the test fail.
export const RESOLUTION_PROBE_SOURCE = "typescript";
export const RESOLUTION_PROBE_FILE = "resolution-probe.ts";
