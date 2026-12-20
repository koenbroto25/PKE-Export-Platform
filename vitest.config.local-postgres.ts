import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/test-db/local-postgres.acceptance.test.ts"],
    environment: "node",
    testTimeout: 15000,
    hookTimeout: 15000,
    pool: "forks",
    fileParallelism: false,
    maxWorkers: 1,
    minWorkers: 1,
    isolate: true,
  },
});
