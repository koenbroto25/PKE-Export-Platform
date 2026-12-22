export type FieldQueueStatus = "queued" | "syncing" | "synced" | "failed" | "conflict" | "needs-review";
export type FieldDraft = {
  id: string;
  principalId: string;
  projectId: string;
  assignmentId: string;
  assignmentLabel?: string;
  kind: string;
  note: string;
  capturedAt: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  gpsCapturedAt?: string;
  evidenceName?: string;
  evidenceType?: string;
  evidenceSize?: number;
  evidenceBlob?: Blob;
  checksum?: string;
  serverSubmissionId?: string;
  serverReceivedAt?: string;
  evidenceObjectKey?: string;
  status: FieldQueueStatus;
  lastError?: string;
};

const DB_NAME = "pke-field-local";
const DB_VERSION = 4;
const STORE = "drafts"; // v3 plaintext store retained only as a migration source.
const ENCRYPTED_STORE = "encrypted-drafts";
const ASSIGNMENT_STORE = "assignment-cache"; // v3 plaintext store retained only as a migration source.
const ENCRYPTED_ASSIGNMENT_STORE = "encrypted-assignment-cache";
const KEY_DB_NAME = "pke-field-keys";
const KEY_DB_VERSION = 1;
const KEY_STORE = "principal-keys";
const SCHEMA_VERSION = 4;
const KEY_SUFFIX = "::field-capture-aeskw-v1";

export class FieldEncryptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FieldEncryptionError";
  }
}

export type FieldAssignmentCache = {
  cacheKey: string;
  principalId: string;
  projectId: string;
  cachedAt: string;
  assignments: Array<{
    id: string;
    title: string;
    status: string;
    priority?: string;
    due_at?: string | null;
    assignee_user_id?: string | null;
    owner_role_code?: string;
  }>;
};

type EncryptedDraftRecord = {
  id: string;
  principalId: string;
  projectId: string;
  keyId: string;
  schemaVersion: number;
  wrappedDek: ArrayBuffer;
  metadataIv: ArrayBuffer;
  metadataCiphertext: ArrayBuffer;
  evidenceIv?: ArrayBuffer;
  evidenceCiphertext?: ArrayBuffer;
};

type EncryptedAssignmentCacheRecord = {
  cacheKey: string;
  principalId: string;
  projectId: string;
  keyId: string;
  schemaVersion: number;
  wrappedDek: ArrayBuffer;
  iv: ArrayBuffer;
  ciphertext: ArrayBuffer;
};

type PrincipalKeyRecord = { keyId: string; principalId: string; key: CryptoKey };

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function requireCrypto(): Crypto {
  if (typeof globalThis.crypto === "undefined" || !globalThis.crypto.subtle) {
    throw new FieldEncryptionError("Enkripsi Field Capture tidak tersedia di browser ini. Draft tidak disimpan dalam bentuk plaintext.");
  }
  return globalThis.crypto;
}

function requirePrincipal(principalId: string): string {
  const value = String(principalId || "").trim();
  if (!value) throw new FieldEncryptionError("principalId diperlukan untuk enkripsi Field Capture.");
  return value;
}

function keyIdFor(principalId: string): string {
  return requirePrincipal(principalId) + KEY_SUFFIX;
}

function makeAad(principalId: string, projectId: string, recordId: string, fieldName: string): ArrayBuffer {
  return asArrayBuffer(textEncoder.encode(JSON.stringify([principalId, projectId, recordId, SCHEMA_VERSION, fieldName])));
}

function randomIv(): ArrayBuffer {
  return asArrayBuffer(requireCrypto().getRandomValues(new Uint8Array(12)));
}

function asArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes)).map((value) => value.toString(16).padStart(2, "0")).join("");
}

async function sha256Blob(blob: Blob): Promise<string> {
  const digest = await requireCrypto().subtle.digest("SHA-256", await blob.arrayBuffer());
  return hex(digest);
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object" && !(value instanceof Blob)) {
    return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort().map((key) => [
      key,
      stableValue((value as Record<string, unknown>)[key]),
    ]));
  }
  return value;
}

function stableJson(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

function openDbRaw(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new FieldEncryptionError("IndexedDB tidak tersedia; draft Field Capture tidak dapat disimpan dengan aman."));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      let drafts: IDBObjectStore;
      if (!db.objectStoreNames.contains(STORE)) {
        drafts = db.createObjectStore(STORE, { keyPath: "id" });
      } else {
        drafts = request.transaction!.objectStore(STORE);
      }
      if (!drafts.indexNames.contains("projectId")) drafts.createIndex("projectId", "projectId");
      if (!drafts.indexNames.contains("status")) drafts.createIndex("status", "status");
      if (!drafts.indexNames.contains("principalId")) drafts.createIndex("principalId", "principalId");

      if (!db.objectStoreNames.contains(ENCRYPTED_STORE)) {
        const encrypted = db.createObjectStore(ENCRYPTED_STORE, { keyPath: "id" });
        encrypted.createIndex("principalId", "principalId");
        encrypted.createIndex("projectId", "projectId");
      }

      let assignments: IDBObjectStore;
      if (!db.objectStoreNames.contains(ASSIGNMENT_STORE)) {
        assignments = db.createObjectStore(ASSIGNMENT_STORE, { keyPath: "cacheKey" });
      } else {
        assignments = request.transaction!.objectStore(ASSIGNMENT_STORE);
      }
      if (!assignments.indexNames.contains("principalId")) assignments.createIndex("principalId", "principalId");
      if (!assignments.indexNames.contains("projectId")) assignments.createIndex("projectId", "projectId");

      if (!db.objectStoreNames.contains(ENCRYPTED_ASSIGNMENT_STORE)) {
        const encryptedAssignments = db.createObjectStore(ENCRYPTED_ASSIGNMENT_STORE, { keyPath: "cacheKey" });
        encryptedAssignments.createIndex("principalId", "principalId");
        encryptedAssignments.createIndex("projectId", "projectId");
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("Cannot open Field Capture local store"));
    request.onblocked = () => reject(new FieldEncryptionError("Penyimpanan Field Capture sedang digunakan tab lain. Tutup tab PKE lain lalu coba lagi."));
  });
}

export function openFieldDraftDb(): Promise<IDBDatabase> {
  return openDbRaw();
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new FieldEncryptionError("IndexedDB tidak tersedia untuk penyimpanan kunci Field Capture."));
    const request = indexedDB.open(KEY_DB_NAME, KEY_DB_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(KEY_STORE)) {
        request.result.createObjectStore(KEY_STORE, { keyPath: "keyId" });
      }
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error("Cannot open Field Capture key store"));
    request.onblocked = () => reject(new FieldEncryptionError("Key store Field Capture sedang digunakan tab lain. Tutup tab PKE lain lalu coba lagi."));
  });
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed"));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB transaction aborted"));
  });
}

async function getPrincipalKeyRecord(keyId: string): Promise<PrincipalKeyRecord | undefined> {
  const db = await openKeyDb();
  try {
    const tx = db.transaction(KEY_STORE, "readonly");
    const done = transactionDone(tx);
    const row = await requestResult(tx.objectStore(KEY_STORE).get(keyId)) as PrincipalKeyRecord | undefined;
    await done;
    return row;
  } finally {
    db.close();
  }
}

async function hasEncryptedRowsForPrincipal(db: IDBDatabase, principalId: string): Promise<boolean> {
  const tx = db.transaction([ENCRYPTED_STORE, ENCRYPTED_ASSIGNMENT_STORE], "readonly");
  const done = transactionDone(tx);
  const draftRequest = tx.objectStore(ENCRYPTED_STORE).index("principalId").count(principalId);
  const cacheRequest = tx.objectStore(ENCRYPTED_ASSIGNMENT_STORE).index("principalId").count(principalId);
  const [drafts, caches] = await Promise.all([requestResult(draftRequest), requestResult(cacheRequest)]);
  await done;
  return drafts > 0 || caches > 0;
}

async function getOrCreateWrappingKey(principalId: string, db: IDBDatabase): Promise<PrincipalKeyRecord> {
  const normalized = requirePrincipal(principalId);
  const keyId = keyIdFor(normalized);
  const existing = await getPrincipalKeyRecord(keyId);
  if (existing?.key) return existing;

  if (await hasEncryptedRowsForPrincipal(db, normalized)) {
    throw new FieldEncryptionError("Kunci enkripsi Field Capture untuk akun ini tidak ditemukan. Draft tetap terkunci dan tidak akan dibaca, ditimpa, atau dikirim sebagai plaintext.");
  }

  const wrappingKey = await requireCrypto().subtle.generateKey(
    { name: "AES-KW", length: 256 },
    false,
    ["wrapKey", "unwrapKey"],
  );
  const record: PrincipalKeyRecord = { keyId, principalId: normalized, key: wrappingKey };
  const keyDb = await openKeyDb();
  try {
    const tx = keyDb.transaction(KEY_STORE, "readwrite");
    const request = tx.objectStore(KEY_STORE).add(record);
    try {
      await requestResult(request);
      await transactionDone(tx);
      return record;
    } catch (error) {
      try { tx.abort(); } catch { /* already aborted */ }
      const winner = await getPrincipalKeyRecord(keyId);
      if (winner?.key) return winner;
      throw error;
    }
  } finally {
    keyDb.close();
  }
}

async function getExistingWrappingKey(keyId: string): Promise<CryptoKey> {
  const record = await getPrincipalKeyRecord(keyId);
  if (!record?.key) {
    throw new FieldEncryptionError("Kunci enkripsi Field Capture tidak tersedia. Draft tetap tersimpan dalam ciphertext dan tidak ada fallback plaintext.");
  }
  return record.key;
}

async function encryptJson(
  db: IDBDatabase,
  principalId: string,
  projectId: string,
  recordId: string,
  fieldName: string,
  value: unknown,
): Promise<{ keyId: string; wrappedDek: ArrayBuffer; iv: ArrayBuffer; ciphertext: ArrayBuffer }> {
  const wrapping = await getOrCreateWrappingKey(principalId, db);
  const cryptoApi = requireCrypto();
  const dek = await cryptoApi.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const wrappedDek = await cryptoApi.subtle.wrapKey("raw", dek, wrapping.key, "AES-KW");
  const iv = randomIv();
  const ciphertext = await cryptoApi.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: makeAad(principalId, projectId, recordId, fieldName), tagLength: 128 },
    dek,
    asArrayBuffer(textEncoder.encode(JSON.stringify(value))),
  );
  return { keyId: wrapping.keyId, wrappedDek, iv, ciphertext };
}

async function decryptJson<T>(
  principalId: string,
  projectId: string,
  recordId: string,
  fieldName: string,
  keyId: string,
  wrappedDek: ArrayBuffer,
  iv: ArrayBuffer,
  ciphertext: ArrayBuffer,
): Promise<T> {
  const cryptoApi = requireCrypto();
  const wrappingKey = await getExistingWrappingKey(keyId);
  let dek: CryptoKey;
  try {
    dek = await cryptoApi.subtle.unwrapKey(
      "raw",
      wrappedDek,
      wrappingKey,
      "AES-KW",
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  } catch {
    throw new FieldEncryptionError("Kunci draft Field Capture tidak cocok atau rusak. Data dipertahankan dan tidak dibuka sebagai plaintext.");
  }
  try {
    const plaintext = await cryptoApi.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: makeAad(principalId, projectId, recordId, fieldName), tagLength: 128 },
      dek,
      ciphertext,
    );
    return JSON.parse(textDecoder.decode(plaintext)) as T;
  } catch {
    throw new FieldEncryptionError("Verifikasi autentikasi ciphertext Field Capture gagal. Data dipertahankan dan tidak dibuka sebagai plaintext.");
  }
}

async function encryptDraftRecord(draft: FieldDraft, db: IDBDatabase): Promise<EncryptedDraftRecord> {
  const principalId = requirePrincipal(draft.principalId);
  const projectId = String(draft.projectId || "").trim();
  if (!projectId || !draft.id) throw new FieldEncryptionError("Identitas Project dan draft diperlukan untuk enkripsi.");
  const { evidenceBlob, ...metadataBase } = draft;
  const metadata: Omit<FieldDraft, "evidenceBlob"> = { ...metadataBase };
  if (evidenceBlob) {
    const checksum = await sha256Blob(evidenceBlob);
    if (draft.checksum && draft.checksum.toLowerCase() !== checksum) {
      throw new FieldEncryptionError("Checksum foto lokal tidak cocok. Draft tidak disimpan.");
    }
    metadata.checksum = checksum;
    metadata.evidenceSize = evidenceBlob.size;
  }

  const wrapping = await getOrCreateWrappingKey(principalId, db);
  const cryptoApi = requireCrypto();
  const dek = await cryptoApi.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const wrappedDek = await cryptoApi.subtle.wrapKey("raw", dek, wrapping.key, "AES-KW");
  const metadataIv = randomIv();
  const metadataCiphertext = await cryptoApi.subtle.encrypt(
    { name: "AES-GCM", iv: metadataIv, additionalData: makeAad(principalId, projectId, draft.id, "draft_metadata"), tagLength: 128 },
    dek,
    asArrayBuffer(textEncoder.encode(JSON.stringify(metadata))),
  );

  let evidenceIv: ArrayBuffer | undefined;
  let evidenceCiphertext: ArrayBuffer | undefined;
  if (evidenceBlob) {
    const iv = randomIv();
    const bytes = await evidenceBlob.arrayBuffer();
    evidenceCiphertext = await cryptoApi.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: makeAad(principalId, projectId, draft.id, "evidence_blob"), tagLength: 128 },
      dek,
      bytes,
    );
    evidenceIv = iv;
  }

  return {
    id: draft.id,
    principalId,
    projectId,
    keyId: wrapping.keyId,
    schemaVersion: SCHEMA_VERSION,
    wrappedDek,
    metadataIv,
    metadataCiphertext,
    ...(evidenceIv && evidenceCiphertext ? { evidenceIv, evidenceCiphertext } : {}),
  };
}

async function decryptDraftRecord(record: EncryptedDraftRecord): Promise<FieldDraft> {
  if (record.schemaVersion !== SCHEMA_VERSION) {
    throw new FieldEncryptionError("Versi enkripsi draft tidak didukung. Data dipertahankan untuk pemulihan.");
  }
  const wrappingKey = await getExistingWrappingKey(record.keyId);
  const cryptoApi = requireCrypto();
  let dek: CryptoKey;
  try {
    dek = await cryptoApi.subtle.unwrapKey("raw", record.wrappedDek, wrappingKey, "AES-KW",
      { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  } catch {
    throw new FieldEncryptionError("Kunci draft Field Capture tidak cocok atau rusak. Data dipertahankan.");
  }
  let metadata: Omit<FieldDraft, "evidenceBlob">;
  try {
    const plaintext = await cryptoApi.subtle.decrypt(
      { name: "AES-GCM", iv: record.metadataIv, additionalData: makeAad(record.principalId, record.projectId, record.id, "draft_metadata"), tagLength: 128 },
      dek,
      record.metadataCiphertext,
    );
    metadata = JSON.parse(textDecoder.decode(plaintext)) as Omit<FieldDraft, "evidenceBlob">;
  } catch {
    throw new FieldEncryptionError("Autentikasi metadata draft gagal. Data dipertahankan dan tidak dibuka sebagai plaintext.");
  }

  let evidenceBlob: Blob | undefined;
  if (record.evidenceCiphertext && record.evidenceIv) {
    try {
      const plaintext = await cryptoApi.subtle.decrypt(
        { name: "AES-GCM", iv: record.evidenceIv, additionalData: makeAad(record.principalId, record.projectId, record.id, "evidence_blob"), tagLength: 128 },
        dek,
        record.evidenceCiphertext,
      );
      evidenceBlob = new Blob([plaintext], { type: metadata.evidenceType || "application/octet-stream" });
      const checksum = await sha256Blob(evidenceBlob);
      if (metadata.evidenceSize !== evidenceBlob.size || metadata.checksum?.toLowerCase() !== checksum) {
        throw new FieldEncryptionError("Checksum atau ukuran foto draft tidak cocok. Data dipertahankan.");
      }
    } catch (error) {
      if (error instanceof FieldEncryptionError) throw error;
      throw new FieldEncryptionError("Autentikasi foto bukti gagal. Data dipertahankan dan tidak dibuka sebagai plaintext.");
    }
  } else if (metadata.status !== "synced" && metadata.evidenceName) {
    // Existing failed/interrupted captures may intentionally retain metadata while a user reattaches evidence.
    // Do not fabricate a Blob or fall back to any plaintext source.
    evidenceBlob = undefined;
  }
  return { ...metadata, ...(evidenceBlob ? { evidenceBlob } : {}) };
}

async function encryptAssignmentCacheRecord(cache: FieldAssignmentCache, db: IDBDatabase): Promise<EncryptedAssignmentCacheRecord> {
  const principalId = requirePrincipal(cache.principalId);
  const projectId = String(cache.projectId || "").trim();
  const cacheKey = principalId + "::" + projectId;
  if (!projectId || cache.cacheKey !== cacheKey) throw new FieldEncryptionError("Identitas cache assignment tidak valid untuk enkripsi.");
  const encrypted = await encryptJson(db, principalId, projectId, cacheKey, "assignment_cache", cache);
  return {
    cacheKey,
    principalId,
    projectId,
    keyId: encrypted.keyId,
    schemaVersion: SCHEMA_VERSION,
    wrappedDek: encrypted.wrappedDek,
    iv: encrypted.iv,
    ciphertext: encrypted.ciphertext,
  };
}

async function decryptAssignmentCacheRecord(record: EncryptedAssignmentCacheRecord): Promise<FieldAssignmentCache> {
  if (record.schemaVersion !== SCHEMA_VERSION) throw new FieldEncryptionError("Versi enkripsi cache assignment tidak didukung.");
  return decryptJson<FieldAssignmentCache>(
    record.principalId, record.projectId, record.cacheKey, "assignment_cache",
    record.keyId, record.wrappedDek, record.iv, record.ciphertext,
  );
}

async function getByKey<T>(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const tx = db.transaction(storeName, "readonly");
  const value = await requestResult(tx.objectStore(storeName).get(key)) as T | undefined;
  await transactionDone(tx);
  return value;
}

async function getAllByPrincipal<T>(db: IDBDatabase, storeName: string, principalId: string): Promise<T[]> {
  const tx = db.transaction(storeName, "readonly");
  const done = transactionDone(tx);
  const values = await requestResult(tx.objectStore(storeName).index("principalId").getAll(principalId)) as T[];
  await done;
  return values;
}

async function putRecord(db: IDBDatabase, storeName: string, value: unknown): Promise<void> {
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
}

async function deleteRecord(db: IDBDatabase, storeName: string, key: IDBValidKey): Promise<void> {
  const tx = db.transaction(storeName, "readwrite");
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
}

async function deleteByPrincipalAndProject(
  db: IDBDatabase,
  storeName: string,
  principalId: string,
  projectId?: string,
): Promise<number> {
  const rows = await getAllByPrincipal<Record<string, unknown>>(db, storeName, principalId);
  const selected = rows.filter((row) => !projectId || row.projectId === projectId);
  if (!selected.length) return 0;
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);
  for (const row of selected) store.delete(String(row.id ?? row.cacheKey));
  await transactionDone(tx);
  return selected.length;
}

async function verifyDraftCopy(original: FieldDraft, restored: FieldDraft): Promise<void> {
  const expected: Record<string, unknown> = { ...original };
  const actual: Record<string, unknown> = { ...restored };
  delete expected.evidenceBlob;
  delete actual.evidenceBlob;
  if (original.evidenceBlob) {
    const checksum = await sha256Blob(original.evidenceBlob);
    if (original.checksum && original.checksum.toLowerCase() !== checksum) {
      throw new FieldEncryptionError("Checksum sumber draft lama tidak cocok; salinan plaintext dipertahankan.");
    }
    expected.checksum = checksum;
    expected.evidenceSize = original.evidenceBlob.size;
    if (!restored.evidenceBlob || await sha256Blob(restored.evidenceBlob) !== checksum) {
      throw new FieldEncryptionError("Verifikasi hasil migrasi foto gagal; salinan plaintext dipertahankan.");
    }
  } else if (restored.evidenceBlob) {
    throw new FieldEncryptionError("Migrasi menghasilkan foto yang tidak ada pada sumber; salinan plaintext dipertahankan.");
  }
  if (stableJson(expected) !== stableJson(actual)) {
    throw new FieldEncryptionError("Verifikasi hasil migrasi metadata draft gagal; salinan plaintext dipertahankan.");
  }
}

export async function migrateLegacyFieldData(principalId: string): Promise<{ drafts: number; assignmentCaches: number }> {
  const principal = requirePrincipal(principalId);
  const db = await openDbRaw();
  let migratedDrafts = 0;
  let migratedCaches = 0;
  try {
    const legacyDrafts = await getAllByPrincipal<FieldDraft>(db, STORE, principal);
    for (const legacy of legacyDrafts) {
      const existing = await getByKey<EncryptedDraftRecord>(db, ENCRYPTED_STORE, legacy.id);
      if (existing) {
        const restored = await decryptDraftRecord(existing);
        await verifyDraftCopy(legacy, restored);
        await deleteRecord(db, STORE, legacy.id);
        migratedDrafts++;
        continue;
      }
      const encrypted = await encryptDraftRecord(legacy, db);
      await putRecord(db, ENCRYPTED_STORE, encrypted);
      const persisted = await getByKey<EncryptedDraftRecord>(db, ENCRYPTED_STORE, legacy.id);
      if (!persisted) throw new FieldEncryptionError("Salinan terenkripsi draft tidak ditemukan setelah penyimpanan; sumber plaintext dipertahankan.");
      const restored = await decryptDraftRecord(persisted);
      await verifyDraftCopy(legacy, restored);
      await deleteRecord(db, STORE, legacy.id);
      migratedDrafts++;
    }

    const legacyCaches = await getAllByPrincipal<FieldAssignmentCache>(db, ASSIGNMENT_STORE, principal);
    for (const legacy of legacyCaches) {
      const existing = await getByKey<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, legacy.cacheKey);
      if (existing) {
        const restored = await decryptAssignmentCacheRecord(existing);
        if (stableJson(legacy) !== stableJson(restored)) {
          throw new FieldEncryptionError("Verifikasi hasil migrasi cache assignment gagal; salinan plaintext dipertahankan.");
        }
        await deleteRecord(db, ASSIGNMENT_STORE, legacy.cacheKey);
        migratedCaches++;
        continue;
      }
      const encrypted = await encryptAssignmentCacheRecord(legacy, db);
      await putRecord(db, ENCRYPTED_ASSIGNMENT_STORE, encrypted);
      const persisted = await getByKey<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, legacy.cacheKey);
      if (!persisted) throw new FieldEncryptionError("Salinan terenkripsi cache assignment tidak ditemukan; sumber plaintext dipertahankan.");
      const restored = await decryptAssignmentCacheRecord(persisted);
      if (stableJson(legacy) !== stableJson(restored)) {
        throw new FieldEncryptionError("Verifikasi hasil migrasi cache assignment gagal; salinan plaintext dipertahankan.");
      }
      await deleteRecord(db, ASSIGNMENT_STORE, legacy.cacheKey);
      migratedCaches++;
    }
  } finally {
    db.close();
  }
  return { drafts: migratedDrafts, assignmentCaches: migratedCaches };
}

export function validateFieldDraftInput(input: Omit<FieldDraft, "id" | "capturedAt" | "status" | "checksum">): string[] {
  const errors: string[] = [];
  if (!input.principalId?.trim()) errors.push("principalId is required");
  if (!input.projectId?.trim()) errors.push("projectId is required");
  if (!input.assignmentId?.trim()) errors.push("assignmentId is required");
  if (!input.note?.trim()) errors.push("note is required");
  if (input.note?.length > 4000) errors.push("note must be at most 4000 characters");

  const gpsProvided = input.latitude !== undefined || input.longitude !== undefined || input.accuracy !== undefined || input.gpsCapturedAt !== undefined;
  if (gpsProvided) {
    if (typeof input.latitude !== "number" || !Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) errors.push("latitude must be within -90..90");
    if (typeof input.longitude !== "number" || !Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) errors.push("longitude must be within -180..180");
    if (typeof input.accuracy !== "number" || !Number.isFinite(input.accuracy) || input.accuracy <= 0) errors.push("GPS accuracy must be positive and finite");
    if (!input.gpsCapturedAt || !Number.isFinite(Date.parse(input.gpsCapturedAt))) errors.push("gpsCapturedAt must be a valid timestamp");
  }

  const evidenceProvided = Boolean(input.evidenceBlob) || input.evidenceName !== undefined || input.evidenceType !== undefined || input.evidenceSize !== undefined;
  if (evidenceProvided) {
    if (!(input.evidenceBlob instanceof Blob)) errors.push("evidenceBlob is required when evidence metadata is supplied");
    if (!input.evidenceName?.trim()) errors.push("evidenceName is required");
    if (!/^image\/(jpeg|png|webp)$/i.test(input.evidenceType || "")) errors.push("evidenceType must be JPEG, PNG or WebP");
    if (input.evidenceBlob && (input.evidenceBlob.size <= 0 || input.evidenceBlob.size > 15 * 1024 * 1024)) errors.push("evidenceBlob size must be 1 byte to 15 MB");
    if (input.evidenceBlob && input.evidenceType !== input.evidenceBlob.type) errors.push("evidenceType must match Blob MIME type");
    if (input.evidenceBlob && input.evidenceSize !== input.evidenceBlob.size) errors.push("evidenceSize must match Blob size");
  }
  return errors;
}

export async function createFieldDraft(input: Omit<FieldDraft, "id" | "capturedAt" | "status" | "checksum">): Promise<FieldDraft> {
  const errors = validateFieldDraftInput(input);
  if (errors.length) throw new Error(errors.join("; "));
  let checksum: string | undefined;
  if (input.evidenceBlob) checksum = await sha256Blob(input.evidenceBlob);
  return {
    ...input,
    id: requireCrypto().randomUUID(),
    capturedAt: new Date().toISOString(),
    status: "queued",
    ...(checksum ? { checksum } : {}),
  };
}

export async function saveFieldDraft(draft: FieldDraft): Promise<void> {
  const principalId = requirePrincipal(draft.principalId);
  await migrateLegacyFieldData(principalId);
  const db = await openDbRaw();
  try {
    const encrypted = await encryptDraftRecord(draft, db);
    await putRecord(db, ENCRYPTED_STORE, encrypted);
    const persisted = await getByKey<EncryptedDraftRecord>(db, ENCRYPTED_STORE, draft.id);
    if (!persisted) throw new FieldEncryptionError("Draft terenkripsi tidak ditemukan setelah penyimpanan.");
    const restored = await decryptDraftRecord(persisted);
    await verifyDraftCopy(draft, restored);
  } finally {
    db.close();
  }
}

export async function listFieldDrafts(principalId: string, projectId: string): Promise<FieldDraft[]> {
  const principal = requirePrincipal(principalId);
  await migrateLegacyFieldData(principal);
  const db = await openDbRaw();
  try {
    const rows = await getAllByPrincipal<EncryptedDraftRecord>(db, ENCRYPTED_STORE, principal);
    const drafts = await Promise.all(rows.filter((row) => row.projectId === projectId).map(decryptDraftRecord));
    return drafts.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
  } finally {
    db.close();
  }
}

export async function deleteFieldDraft(id: string): Promise<void> {
  const db = await openDbRaw();
  try {
    await deleteRecord(db, ENCRYPTED_STORE, id);
    await deleteRecord(db, STORE, id);
  } finally {
    db.close();
  }
}

export async function deleteFieldDrafts(principalId: string, projectId: string): Promise<number> {
  const principal = requirePrincipal(principalId);
  const db = await openDbRaw();
  try {
    const encrypted = await getAllByPrincipal<EncryptedDraftRecord>(db, ENCRYPTED_STORE, principal);
    const legacy = await getAllByPrincipal<FieldDraft>(db, STORE, principal);
    const ids = new Set([
      ...encrypted.filter((row) => row.projectId === projectId).map((row) => row.id),
      ...legacy.filter((row) => row.projectId === projectId).map((row) => row.id),
    ]);
    const tx = db.transaction([ENCRYPTED_STORE, STORE], "readwrite");
    for (const id of ids) {
      tx.objectStore(ENCRYPTED_STORE).delete(id);
      tx.objectStore(STORE).delete(id);
    }
    await transactionDone(tx);
    return ids.size;
  } finally {
    db.close();
  }
}

export async function saveFieldAssignmentCache(
  principalId: string,
  projectId: string,
  assignments: FieldAssignmentCache["assignments"],
): Promise<void> {
  const principal = requirePrincipal(principalId);
  await migrateLegacyFieldData(principal);
  const cacheKey = principal + "::" + projectId;
  const cache: FieldAssignmentCache = { cacheKey, principalId: principal, projectId, cachedAt: new Date().toISOString(), assignments };
  const db = await openDbRaw();
  try {
    const encrypted = await encryptAssignmentCacheRecord(cache, db);
    await putRecord(db, ENCRYPTED_ASSIGNMENT_STORE, encrypted);
    const persisted = await getByKey<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, cacheKey);
    if (!persisted) throw new FieldEncryptionError("Cache assignment terenkripsi tidak ditemukan setelah penyimpanan.");
    const restored = await decryptAssignmentCacheRecord(persisted);
    if (stableJson(cache) !== stableJson(restored)) throw new FieldEncryptionError("Verifikasi cache assignment terenkripsi gagal.");
  } finally {
    db.close();
  }
}

export async function getFieldAssignmentCache(principalId: string, projectId: string): Promise<FieldAssignmentCache | null> {
  const principal = requirePrincipal(principalId);
  await migrateLegacyFieldData(principal);
  const cacheKey = principal + "::" + projectId;
  const db = await openDbRaw();
  try {
    const record = await getByKey<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, cacheKey);
    return record ? await decryptAssignmentCacheRecord(record) : null;
  } finally {
    db.close();
  }
}

export async function deleteFieldAssignmentCache(principalId: string, projectId: string): Promise<void> {
  const principal = requirePrincipal(principalId);
  const cacheKey = principal + "::" + projectId;
  const db = await openDbRaw();
  try {
    const tx = db.transaction([ENCRYPTED_ASSIGNMENT_STORE, ASSIGNMENT_STORE], "readwrite");
    tx.objectStore(ENCRYPTED_ASSIGNMENT_STORE).delete(cacheKey);
    tx.objectStore(ASSIGNMENT_STORE).delete(cacheKey);
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteFieldAssignmentCachesForPrincipal(principalId: string): Promise<number> {
  const principal = requirePrincipal(principalId);
  const db = await openDbRaw();
  try {
    const encrypted = await getAllByPrincipal<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, principal);
    const legacy = await getAllByPrincipal<FieldAssignmentCache>(db, ASSIGNMENT_STORE, principal);
    const keys = new Set([...encrypted.map((row) => row.cacheKey), ...legacy.map((row) => row.cacheKey)]);
    const tx = db.transaction([ENCRYPTED_ASSIGNMENT_STORE, ASSIGNMENT_STORE], "readwrite");
    for (const key of keys) {
      tx.objectStore(ENCRYPTED_ASSIGNMENT_STORE).delete(key);
      tx.objectStore(ASSIGNMENT_STORE).delete(key);
    }
    await transactionDone(tx);
    return keys.size;
  } finally {
    db.close();
  }
}

async function deletePrincipalKey(principalId: string): Promise<void> {
  const keyDb = await openKeyDb();
  try {
    const tx = keyDb.transaction(KEY_STORE, "readwrite");
    tx.objectStore(KEY_STORE).delete(keyIdFor(principalId));
    await transactionDone(tx);
  } finally {
    keyDb.close();
  }
}

export async function deleteFieldLocalDataForPrincipal(principalId: string): Promise<{ drafts: number; assignmentCaches: number }> {
  const principal = requirePrincipal(principalId);
  const db = await openDbRaw();
  let drafts = 0;
  let assignmentCaches = 0;
  try {
    const [encryptedDrafts, legacyDrafts, encryptedCaches, legacyCaches] = await Promise.all([
      getAllByPrincipal<EncryptedDraftRecord>(db, ENCRYPTED_STORE, principal),
      getAllByPrincipal<FieldDraft>(db, STORE, principal),
      getAllByPrincipal<EncryptedAssignmentCacheRecord>(db, ENCRYPTED_ASSIGNMENT_STORE, principal),
      getAllByPrincipal<FieldAssignmentCache>(db, ASSIGNMENT_STORE, principal),
    ]);
    drafts = new Set([...encryptedDrafts.map((row) => row.id), ...legacyDrafts.map((row) => row.id)]).size;
    assignmentCaches = new Set([...encryptedCaches.map((row) => row.cacheKey), ...legacyCaches.map((row) => row.cacheKey)]).size;
    const tx = db.transaction([ENCRYPTED_STORE, STORE, ENCRYPTED_ASSIGNMENT_STORE, ASSIGNMENT_STORE], "readwrite");
    for (const row of encryptedDrafts) tx.objectStore(ENCRYPTED_STORE).delete(row.id);
    for (const row of legacyDrafts) tx.objectStore(STORE).delete(row.id);
    for (const row of encryptedCaches) tx.objectStore(ENCRYPTED_ASSIGNMENT_STORE).delete(row.cacheKey);
    for (const row of legacyCaches) tx.objectStore(ASSIGNMENT_STORE).delete(row.cacheKey);
    await transactionDone(tx);
  } finally {
    db.close();
  }
  await deletePrincipalKey(principal);
  return { drafts, assignmentCaches };
}
