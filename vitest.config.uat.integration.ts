import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/integration/uat-readonly.test.ts"],
    testTimeout: 30000,
    hookTimeout: 10000,
    pool: "forks",
    fileParallelism: false,
  },
});
