import { describe, expect, it } from "vitest";
import { decodeAisNmeaPosition } from "./ais-nmea.js";

function setBits(bits: string[], start: number, length: number, value: number) {
  const encoded = (value >>> 0).toString(2).padStart(length, "0").slice(-length);
  for (let i = 0; i < length; i++) bits[start + i] = encoded[i];
}
function signedBits(bits: string[], start: number, length: number, value: number) {
  setBits(bits, start, length, value < 0 ? 2 ** length + value : value);
}
function armor(bits: string): { payload: string; fill: number } {
  const fill = (6 - bits.length % 6) % 6;
  const padded = bits + "0".repeat(fill);
  let payload = "";
  for (let i = 0; i < padded.length; i += 6) {
    const value = Number.parseInt(padded.slice(i, i + 6), 2);
    const code = value < 40 ? value + 48 : value + 56;
    payload += String.fromCharCode(code);
  }
  return { payload, fill };
}
function sentenceFromBody(body: string) {\n  let checksum = 0;\n  for (const char of body) checksum ^= char.charCodeAt(0);\n  return `!${body}*${checksum.toString(16).toUpperCase().padStart(2, "0")}`;\n}\nfunction sentenceFor(bits: string) {
  const { payload, fill } = armor(bits);
  const body = `AIVDM,1,1,,A,${payload},${fill}`;
  let checksum = 0;
  for (const char of body) checksum ^= char.charCodeAt(0);
  return `!${body}*${checksum.toString(16).toUpperCase().padStart(2, "0")}`;
}
function classAReport() {
  const bits = Array(168).fill("0");
  setBits(bits, 0, 6, 1);
  setBits(bits, 8, 30, 563000111);
  setBits(bits, 38, 4, 5);
  setBits(bits, 50, 10, 75);
  signedBits(bits, 61, 28, 3 * 600000);
  signedBits(bits, 89, 27, Math.round(1.25 * 600000));
  setBits(bits, 116, 12, 900);
  return sentenceFor(bits.join(""));
}

describe("AIS NMEA position decoder", () => {
  it("decodes a class-A position while keeping receive time separate from provider observation time", () => {
    const result = decodeAisNmeaPosition(classAReport(), "2026-12-06T04:00:00Z");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.position).toMatchObject({
      messageType: 1, mmsi: "563000111", latitude: 1.25, longitude: 3,
      sogKnots: 7.5, cogDegrees: 90, navigationStatus: 5,
      observedAt: null, reviewStatus: "pending", displayable: false
    });
  });

  it("rejects invalid checksums", () => {
    const result = decodeAisNmeaPosition(classAReport().replace(/.$/, "0"), "2026-12-06T04:00:00Z");
    expect(result).toMatchObject({ ok: false, code: "AIS_NMEA_CHECKSUM_INVALID" });
  });

  it("rejects multipart messages until the provider adapter reassembles them", () => {
    const result = decodeAisNmeaPosition("!AIVDM,2,1,4,A,abc,0*00", "2026-12-06T04:00:00Z");
    expect(result).toMatchObject({ ok: false, code: "AIS_NMEA_CHECKSUM_INVALID" });
  });

  it("rejects messages without a provider timestamp instead of treating receiver time as observation time", () => {
    const result = decodeAisNmeaPosition(classAReport(), "not-a-time");
    expect(result).toMatchObject({ ok: false, code: "AIS_RECEIVE_TIME_INVALID" });
  });

  it("rejects unsupported AIS message types", () => {
    const bits = Array(168).fill("0");
    setBits(bits, 0, 6, 5);
    setBits(bits, 8, 30, 563000111);
    const result = decodeAisNmeaPosition(sentenceFor(bits.join("")), "2026-12-06T04:00:00Z");
    expect(result).toMatchObject({ ok: false, code: "AIS_MESSAGE_TYPE_UNSUPPORTED" });
  });
});
