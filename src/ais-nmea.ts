export type AisNmeaPosition = {
  messageType: 1 | 2 | 3 | 18 | 27;
  mmsi: string;
  latitude: number;
  longitude: number;
  sogKnots: number | null;
  cogDegrees: number | null;
  navigationStatus: number | null;
  receivedAt: string;
  observedAt: null;
  reviewStatus: "pending";
  displayable: false;
};

export type AisNmeaDecodeResult =
  | { ok: true; position: AisNmeaPosition }
  | { ok: false; code: string; message: string };

const failure = (code: string, message: string): AisNmeaDecodeResult => ({
  ok: false, code, message
});

function checksumValid(sentence: string): boolean {
  if (!sentence.startsWith("!") || !sentence.includes("*")) return false;
  const star = sentence.lastIndexOf("*");
  if (star !== sentence.length - 3) return false;
  const checksum = sentence.slice(star + 1);
  if (!/^[0-9a-f]{2}$/i.test(checksum)) return false;
  const expected = Number.parseInt(checksum, 16);
  let actual = 0;
  for (let i = 1; i < star; i++) actual ^= sentence.charCodeAt(i);
  return actual === expected;
}

function decodeArmoredPayload(payload: string, fillBits: number): string | null {
  if (!payload || !Number.isInteger(fillBits) || fillBits < 0 || fillBits > 5) return null;
  let bits = "";
  for (const char of payload) {
    const code = char.charCodeAt(0);
    if (code < 48 || code > 119) return null;
    let value = code - 48;
    if (value > 40) value -= 8;
    if (value < 0 || value > 63) return null;
    bits += value.toString(2).padStart(6, "0");
  }
  if (fillBits > bits.length) return null;
  return bits.slice(0, bits.length - fillBits);
}

function unsigned(bits: string, start: number, length: number): number {
  return Number.parseInt(bits.slice(start, start + length), 2);
}

function signed(bits: string, start: number, length: number): number {
  const value = unsigned(bits, start, length);
  const sign = 2 ** (length - 1);
  return value >= sign ? value - 2 ** length : value;
}

/**
 * Decode a complete, single-fragment AIS NMEA position sentence.
 * AIS position payloads do not carry an absolute observation timestamp. The
 * caller must obtain provider time separately; this decoder records receive
 * time only and deliberately leaves observedAt null.
 */
export function decodeAisNmeaPosition(
  sentenceInput: string,
  receivedAtInput: string
): AisNmeaDecodeResult {
  const sentence = sentenceInput.trim();
  const receivedAt = Number.isFinite(Date.parse(receivedAtInput))
    ? new Date(receivedAtInput).toISOString()
    : null;
  if (!receivedAt) return failure("AIS_RECEIVE_TIME_INVALID", "A valid receiver timestamp is required.");
  if (sentence.length > 1024 || !checksumValid(sentence))
    return failure("AIS_NMEA_CHECKSUM_INVALID", "AIS NMEA sentence checksum is missing or invalid.");

  const fields = sentence.slice(1, sentence.lastIndexOf("*")).split(",");
  if (!["AIVDM", "AIVDO"].includes(fields[0]))
    return failure("AIS_NMEA_SENTENCE_UNSUPPORTED", "Only AIVDM and AIVDO sentences are supported.");
  const fragmentCount = Number(fields[1]);
  const fragmentNumber = Number(fields[2]);
  if (fragmentCount !== 1 || fragmentNumber !== 1)
    return failure("AIS_NMEA_FRAGMENT_REQUIRED", "Multipart AIS sentences must be reassembled by the feed adapter before decoding.");
  const payload = fields[5] || "";
  const fillBits = Number(fields[6]);
  const bits = decodeArmoredPayload(payload, fillBits);
  if (!bits || bits.length < 38)
    return failure("AIS_NMEA_PAYLOAD_INVALID", "AIS payload or fill-bit count is invalid.");

  const messageType = unsigned(bits, 0, 6);
  if (![1, 2, 3, 18, 27].includes(messageType))
    return failure("AIS_MESSAGE_TYPE_UNSUPPORTED", "AIS message type does not contain a supported position report.");

  const mmsi = String(unsigned(bits, 8, 30)).padStart(9, "0");
  if (!/^\d{9}$/.test(mmsi) || /^0{9}$/.test(mmsi))
    return failure("AIS_MMSI_INVALID", "AIS message contains an invalid MMSI.");

  let lonRaw: number, latRaw: number, sogRaw: number, cogRaw: number;
  let lonScale: number, latScale: number, sogUnavailable: number, cogUnavailable: number;
  let navigationStatus: number | null = null;
  if (messageType >= 1 && messageType <= 3) {
    if (bits.length < 128) return failure("AIS_NMEA_PAYLOAD_TRUNCATED", "Class A position report is truncated.");
    navigationStatus = unsigned(bits, 38, 4);
    sogRaw = unsigned(bits, 50, 10);
    lonRaw = signed(bits, 61, 28);
    latRaw = signed(bits, 89, 27);
    cogRaw = unsigned(bits, 116, 12);
    lonScale = 600000; latScale = 600000; sogUnavailable = 1023; cogUnavailable = 3600;
  } else if (messageType === 18) {
    if (bits.length < 124) return failure("AIS_NMEA_PAYLOAD_TRUNCATED", "Class B position report is truncated.");
    sogRaw = unsigned(bits, 46, 10);
    lonRaw = signed(bits, 57, 28);
    latRaw = signed(bits, 85, 27);
    cogRaw = unsigned(bits, 112, 12);
    lonScale = 600000; latScale = 600000; sogUnavailable = 1023; cogUnavailable = 3600;
  } else {
    if (bits.length < 94) return failure("AIS_NMEA_PAYLOAD_TRUNCATED", "Long-range position report is truncated.");
    navigationStatus = unsigned(bits, 40, 4);
    sogRaw = unsigned(bits, 79, 6);
    lonRaw = signed(bits, 44, 18);
    latRaw = signed(bits, 62, 17);
    cogRaw = unsigned(bits, 85, 9);
    lonScale = 600; latScale = 600; sogUnavailable = 63; cogUnavailable = 511;
  }

  const longitude = lonRaw / lonScale;
  const latitude = latRaw / latScale;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
    return failure("AIS_POSITION_UNAVAILABLE", "AIS position is unavailable or outside valid WGS84 bounds.");

  const sogKnots = sogRaw === sogUnavailable ? null : sogRaw / 10;
  const cogDegrees = cogRaw === cogUnavailable || cogRaw * (messageType === 27 ? 1 : 0.1) >= 360
    ? null
    : cogRaw * (messageType === 27 ? 1 : 0.1);

  return {
    ok: true,
    position: {
      messageType: messageType as 1 | 2 | 3 | 18 | 27,
      mmsi,
      latitude,
      longitude,
      sogKnots,
      cogDegrees,
      navigationStatus,
      receivedAt,
      observedAt: null,
      reviewStatus: "pending",
      displayable: false
    }
  };
}
