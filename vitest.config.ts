import { defineConfig } from "vitest/config";

export default defineConfig({
  // P0 fix: prefer .ts over .js so vitest loads the current TypeScript source
  // instead of stale pre-TypeScript .js orphan files. Without this, imports
  // like `from "./auth.js"` resolve to src/auth.js (stale) instead of
  // src/auth.ts (current), causing tests to run against outdated code.
  resolve: {
    extensions: [".ts", ".js", ".jsx", ".tsx", ".json", ".mjs", ".mts", ".cjs", ".cts"],
  },
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
    exclude: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/.{idea,git,cache,output,temp}/**",
      "src/integration/**",
    ],
  },
});
