import { describe, expect, it } from "vitest";
import { finiteNumber, formatCurrencyIDR, formatDateTime, formatNumber } from "../../frontend/src/formatters";

describe("workspace display formatters", () => {
  it("formats real zero values while preserving missing and malformed numeric values as unknown", () => {
    expect(finiteNumber(0)).toBe(0);
    expect(finiteNumber("0")).toBe(0);
    for (const value of [null, undefined, "", "  ", "not-a-number", Number.NaN, Number.POSITIVE_INFINITY, true]) {
      expect(finiteNumber(value)).toBeNull();
      expect(formatNumber(value)).toBe("—");
      expect(formatCurrencyIDR(value)).toBe("—");
    }
    expect(formatNumber(0, 0)).toBe("0");
    expect(formatNumber("1250.5", 1)).toContain("1.250,5");
    expect(formatCurrencyIDR(0)).toContain("0");
  });

  it("renders valid timestamps and safely falls back for missing or malformed timestamps", () => {
    expect(formatDateTime("2026-12-18T04:00:00.000Z")).not.toBe("—");
    expect(formatDateTime(new Date("2026-12-18T04:00:00.000Z"))).not.toBe("—");
    expect(formatDateTime(1797566400000)).not.toBe("—");
    for (const value of [null, undefined, "", "not-a-date", "Invalid Date", Number.NaN, true]) {
      expect(formatDateTime(value)).toBe("—");
    }
  });
});
