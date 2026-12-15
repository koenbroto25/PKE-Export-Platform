export type AcceptanceDependencyInput = {
  nodeEnv: string | undefined;
  manualTrialEnabled: boolean;
  pool: unknown;
  storage: unknown;
};

const requiredStorageMethods = [
  "status", "validateObjectKey", "validateFileMetadata", "presignedUpload",
  "presignedDownload", "uploadObject", "verifyObject", "deleteObject",
] as const;

/** Fail-closed validation shared by the API injection seam and its contract tests. */
export function validateAcceptanceDependencies(input: AcceptanceDependencyInput): {
  pool: { query: (...args: any[]) => any; connect: (...args: any[]) => any };
  storage: Record<string, (...args: any[]) => any>;
} {
  if (input.nodeEnv !== "test" || input.manualTrialEnabled) {
    throw new Error("Acceptance dependency injection is available only in NODE_ENV=test outside Manual Trial mode.");
  }
  const pool = input.pool as { query?: unknown; connect?: unknown } | undefined;
  const storage = input.storage as Record<string, unknown> | undefined;
  if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function" ||
      !storage || requiredStorageMethods.some((method) => typeof storage[method] !== "function")) {
    throw new Error("Acceptance dependencies require a query/connect pool and a complete storage adapter.");
  }
  return {
    pool: pool as { query: (...args: any[]) => any; connect: (...args: any[]) => any },
    storage: storage as Record<string, (...args: any[]) => any>,
  };
}
