import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { internalServerErrorPayload, requestRejectedPayload } from "./http-errors.js";

describe("safe HTTP error payloads", () => {
  it("does not expose internal server error details", () => {
    expect(internalServerErrorPayload()).toEqual({
      error: "Internal server error.",
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  it("normalizes every HTTP 500 response through the safe server-error payload", () => {
    const source = readFileSync(join(process.cwd(), "src", "index.ts"), "utf8");
    const all500 = source.match(/\\.status\\(500\\)\\.json\\(/g) || [];
    const safe500 = source.match(/\\.status\\(500\\)\\.json\\(internalServerErrorPayload\\(\\)\\)/g) || [];
    expect(all500.length).toBeGreaterThan(0);
    expect(safe500.length).toBe(all500.length);
  });

  it("uses a generic message for rejected client requests", () => {
    expect(requestRejectedPayload()).toEqual({
      error: "Request could not be completed.",
      code: "REQUEST_REJECTED",
    });
  });
});
