import { describe, expect, it, vi } from "vitest";
import type { Client } from "pg";
import { TransactionBoundPoolAdapter } from "./acceptance-pool-adapter";

function mockClient() {
  const statements: string[] = [];
  const client = {
    query: vi.fn(async (sql: string) => {
      statements.push(sql);
      return { rows: [], rowCount: 0 };
    }),
  } as unknown as Client;
  return { client, statements };
}

describe("transaction-bound acceptance pool adapter safety", () => {
  it("pins pool.query and pool.connect queries to the same transaction client", async () => {
    const { client, statements } = mockClient();
    const adapter = new TransactionBoundPoolAdapter(client);
    await adapter.begin();
    await adapter.query("SELECT 1");
    const borrowed = await adapter.connect();
    await borrowed.query("SELECT 2");
    borrowed.release();
    await adapter.rollback();
    expect(statements).toEqual(["BEGIN", "SELECT 1", "SELECT 2", "ROLLBACK"]);
    expect(adapter.isInTransaction).toBe(false);
    expect(adapter.activeClientCount).toBe(0);
  });

  it("refuses to commit or rollback while a connected client is borrowed", async () => {
    const { client, statements } = mockClient();
    const adapter = new TransactionBoundPoolAdapter(client);
    await adapter.begin();
    const borrowed = await adapter.connect();
    await expect(adapter.commit()).rejects.toThrow(/remain unreleased/);
    await expect(adapter.rollback()).rejects.toThrow(/remain unreleased/);
    expect(statements).toEqual(["BEGIN"]);
    borrowed.release();
    await adapter.rollback();
    expect(statements).toEqual(["BEGIN", "ROLLBACK"]);
  });

  it("invalidates borrowed clients after release and transaction end", async () => {
    const { client } = mockClient();
    const adapter = new TransactionBoundPoolAdapter(client);
    await adapter.begin();
    const borrowed = await adapter.connect();
    borrowed.release();
    await expect(borrowed.query("SELECT 1")).rejects.toThrow(/already been released/);
    await adapter.rollback();
    await expect(adapter.connect()).rejects.toThrow(/No active transaction/);
    await expect(adapter.query("SELECT 1")).rejects.toThrow(/No active transaction/);
  });

  it("does not silently end an adapter with an active transaction", async () => {
    const { client } = mockClient();
    const adapter = new TransactionBoundPoolAdapter(client);
    await adapter.begin();
    await expect(adapter.end()).rejects.toThrow(/active transaction/);
    await adapter.rollback();
    await expect(adapter.end()).resolves.toBeUndefined();
  });

  it("makes release idempotent and tracks borrowed clients accurately", async () => {
    const { client } = mockClient();
    const adapter = new TransactionBoundPoolAdapter(client);
    await adapter.begin();
    const borrowed = await adapter.connect();
    expect(adapter.activeClientCount).toBe(1);
    borrowed.release();
    borrowed.release();
    expect(adapter.activeClientCount).toBe(0);
    await adapter.rollback();
  });
});
