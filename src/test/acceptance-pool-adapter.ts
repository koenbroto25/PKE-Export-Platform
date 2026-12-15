/**
 * Transaction-bound pool adapter for isolated acceptance tests.
 *
 * Every query/connect call is pinned to one pg.Client and therefore one
 * transaction. Connected clients must be released before commit/rollback.
 * The adapter deliberately has no independent pool or fallback connection.
 */
import type { Client, QueryResult, QueryResultRow } from "pg";

export class TransactionBoundPoolAdapter {
  private readonly client: Client;
  private inTransaction = false;
  private readonly activeClients = new Set<WrappedClient>();

  constructor(client: Client) { this.client = client; }

  async begin(): Promise<void> {
    if (this.inTransaction) throw new Error("Transaction already in progress; call rollback() or commit() first.");
    await this.client.query("BEGIN");
    this.inTransaction = true;
  }

  private assertTransaction(): void {
    if (!this.inTransaction) throw new Error("No active transaction; call begin() first.");
  }

  private assertNoBorrowedClients(): void {
    if (this.activeClients.size > 0) {
      throw new Error(`Cannot finish transaction while ${this.activeClients.size} connected client(s) remain unreleased.`);
    }
  }

  async rollback(): Promise<void> {
    if (!this.inTransaction) return;
    this.assertNoBorrowedClients();
    await this.client.query("ROLLBACK");
    this.inTransaction = false;
  }

  async commit(): Promise<void> {
    if (!this.inTransaction) return;
    this.assertNoBorrowedClients();
    await this.client.query("COMMIT");
    this.inTransaction = false;
  }

  get isInTransaction(): boolean { return this.inTransaction; }

  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> {
    try { this.assertTransaction(); } catch (error) { return Promise.reject(error); }
    return this.client.query<R>(text, params) as Promise<QueryResult<R>>;
  }

  async connect(): Promise<WrappedClient> {
    this.assertTransaction();
    let wrapped!: WrappedClient;
    wrapped = new WrappedClient(this.client, () => this.inTransaction, () => this.activeClients.delete(wrapped));
    this.activeClients.add(wrapped);
    return wrapped;
  }

  async end(): Promise<void> {
    if (this.inTransaction) throw new Error("Cannot end adapter with an active transaction; rollback() first.");
    if (this.activeClients.size > 0) throw new Error("Cannot end adapter while connected clients remain unreleased.");
  }

  on(_event: string, _listener: (...args: unknown[]) => void): this { return this; }
  get activeClientCount(): number { return this.activeClients.size; }
}

export class WrappedClient {
  private readonly client: Client;
  private readonly isTransactionActive: () => boolean;
  private readonly onRelease: () => void;
  private released = false;

  constructor(client: Client, isTransactionActive: () => boolean, onRelease: () => void) {
    this.client = client;
    this.isTransactionActive = isTransactionActive;
    this.onRelease = onRelease;
  }

  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>> {
    if (this.released) return Promise.reject(new Error("Connected client has already been released."));
    if (!this.isTransactionActive()) return Promise.reject(new Error("No active transaction; connected client is no longer valid."));
    return this.client.query<R>(text, params) as Promise<QueryResult<R>>;
  }

  release(): void {
    if (this.released) return;
    this.released = true;
    this.onRelease();
  }

  on(_event: string, _listener: (...args: unknown[]) => void): this { return this; }
}
