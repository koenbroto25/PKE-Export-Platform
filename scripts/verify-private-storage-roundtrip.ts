import { createHash, randomUUID } from "node:crypto";
import { privateStorage } from "../src/storage.ts";

// Real provider round-trip using a uniquely namespaced synthetic object only.
// Requires PKE_STORAGE_ENDPOINT, PKE_STORAGE_ACCESS_KEY_ID and
// PKE_STORAGE_SECRET_ACCESS_KEY (plus optional PKE_STORAGE_REGION).
const requiredEnvironment = [
  "PKE_STORAGE_ENDPOINT/AWS_ENDPOINT_URL_S3",
  "PKE_STORAGE_REGION/AWS_REGION",
  "PKE_STORAGE_ACCESS_KEY_ID/AWS_ACCESS_KEY_ID",
  "PKE_STORAGE_SECRET_ACCESS_KEY/AWS_SECRET_ACCESS_KEY",
] as const;
const missingEnvironment = requiredEnvironment.filter((name) => {
  const aliases = name.split("/");
  return !aliases.some((key) => Boolean(process.env[key]?.trim()));
});
if (missingEnvironment.length) {
  throw new Error(`Storage acceptance requires all four server-side settings; missing: ${missingEnvironment.join(", ")}.`);
}

const status = privateStorage.status();
if (!status.available || status.bucket !== "pke-private-documents") {
  throw new Error(status.reason || "Private storage is unavailable or the configured bucket is incorrect.");
}

const objectKey = `uat-acceptance/storage-roundtrip/${randomUUID()}.txt`;
const payload = Buffer.from("PKE synthetic private-storage acceptance payload; no business data.");
const expectedSha256 = createHash("sha256").update(payload).digest("hex");
let operationError: unknown;
let cleanupError: unknown;

try {
  const verified = await privateStorage.uploadObject(objectKey, "text/plain", payload, expectedSha256);
  if (verified.size !== payload.length || verified.sha256 !== expectedSha256) {
    throw new Error("Provider read-back verification did not match the synthetic payload.");
  }
  console.log("PASS: real provider PUT → HEAD → GET and SHA-256 verification.");
} catch (error) {
  operationError = error;
} finally {
  try {
    await privateStorage.deleteObject(objectKey);
    console.log("PASS: synthetic object cleanup.");
  } catch (error) {
    cleanupError = error;
  }
}

if (cleanupError) {
  throw new Error("Storage acceptance cleanup failed; inspect only the unique uat-acceptance/storage-roundtrip object key.");
}
if (operationError) {
  throw operationError;
}
console.log("PASS: private storage round-trip acceptance completed with no retained test object.");
