import { defineConfig } from "vitest/config";

export default defineConfig({
  // Prefer TypeScript for extensionless imports in this TS-first backend.
  // IMPORTANT: resolve.extensions does not rewrite explicit ".js" specifiers.
  // For explicit imports such as "./auth.js", stale adjacent .js files must
  // be removed so Vite can fall back to the corresponding .ts source.
  // src/test/resolution-probe.test.ts guards that fallback behavior.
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
