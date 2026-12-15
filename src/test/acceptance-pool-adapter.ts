/**
 * Transaction-bound pool adapter for acceptance tests.
 *
 * Wraps a single pg.Client so that all pool.query() and pool.connect()
 * calls route through the same transaction.
 */
import type { Client, QueryResult, QueryResultRow } from "pg";

export class TransactionBoundPoolAdapter {
  private client: Client;
  private inTransaction = false;
  private activeClients = new Set<WrappedClient>();

  constructor(client: Client) {
    this.client = client;
  }

  async begin(): Promise<void> {
    if (this.inTransaction) throw new Error("Transaction already in progress; call rollback() or commit() first.");
    await this.client.query("BEGIN");
    this.inTransaction = true;
  }

  async rollback(): Promise<void> {
    if (!this.inTransaction) return;
    await this.client.query("ROLLBACK");
    this.inTransaction = false;
    this.activeClients.clear();
  }

  async commit(): Promise<void> {
    if (!this.inTransaction) return;
    await this.client.query("COMMIT");
    this.inTransaction = false;
    this.activeClients.clear();
  }

  get isInTransaction(): boolean { return this.inTransaction; }

  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> {
    if (!this.inTransaction) return Promise.reject(new Error("No active transaction; call begin() first."));
    return this.client.query<R>(text, params) as Promise<QueryResult<R>>;
  }

  connect(): Promise<WrappedClient> {
    if (!this.inTransaction) return Promise.reject(new Error("No active transaction; call begin() first."));
    const wrapped = new WrappedClient(this.client, () => {});
    this.activeClients.add(wrapped);
    return Promise.resolve(wrapped);
  }

  async end(): Promise<void> { this.activeClients.clear(); }
  on(_event: string, _listener: (...args: unknown[]) => void): this { return this; }
  get activeClientCount(): number { return this.activeClients.size; }
}

export class WrappedClient {
  private client: Client;
  private releaseFn: () => void;
  constructor(client: Client, releaseFn: () => void) { this.client = client; this.releaseFn = releaseFn; }
  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> { return this.client.query<R>(text, params) as Promise<QueryResult<R>>; }
  release(): void { this.releaseFn(); }
  on(_event: string, _listener: (...args: unknown[]) => void): this { return this; }
}
