/**
 * Single-connection Pool facade for rollback-isolated real-handler acceptance.
 * One in-flight request is allowed. Authentication reads may precede BEGIN;
 * writes are rejected unless the request middleware opened the transaction.
 */
type QueryResultLike = { rows: any[]; [key: string]: any };
type QueryClient = { query(text: string, values?: any[]): Promise<QueryResultLike> };
const transactionControl = /^\s*(BEGIN|COMMIT|ROLLBACK)\s*;?\s*$/i;
const readOnlyStatement = /^\s*(SELECT|SHOW|EXPLAIN)\b/i;

export class AcceptanceApiPoolAdapter {
  private readonly client: QueryClient;
  private borrowed = false;
  private inTransaction = false;
  private unclosedTransactions = 0;
  private poisoned = false;

  constructor(client: QueryClient) { this.client = client; }

  async query(text: string, values?: any[]): Promise<QueryResultLike> {
    if (this.poisoned) throw new Error("Acceptance API pool is poisoned after an unclosed transaction.");
    if (this.inTransaction && !this.borrowed) throw new Error("Acceptance API transaction has no active borrowed client.");
    if (this.inTransaction) return this.client.query(text, values);
    if (!readOnlyStatement.test(text)) throw new Error("Acceptance API pool rejected a write outside the request transaction.");
    return this.client.query(text, values);
  }

  async connect(): Promise<{ query: (text: string, values?: any[]) => Promise<QueryResultLike>; release: () => void }> {
    if (this.poisoned) throw new Error("Acceptance API pool is poisoned after an unclosed transaction.");
    if (this.borrowed) throw new Error("Acceptance API pool allows only one borrowed client at a time.");
    this.borrowed = true;
    let released = false;
    return {
      query: async (text: string, values?: any[]) => {
        if (released) throw new Error("Acceptance API client has already been released.");
        const control = transactionControl.exec(text);
        if (control) {
          const command = control[1].toUpperCase();
          if (command === "BEGIN") {
            if (this.inTransaction) throw new Error("Acceptance API transaction is already active.");
            const result = await this.client.query(text, values);
            this.inTransaction = true;
            return result;
          }
          if (!this.inTransaction) throw new Error(`Cannot ${command} without an active acceptance transaction.`);
          const result = await this.client.query(text, values);
          this.inTransaction = false;
          return result;
        }
        if (!this.inTransaction && !readOnlyStatement.test(text)) {
          throw new Error("Acceptance API client rejected a write outside the request transaction.");
        }
        return this.client.query(text, values);
      },
      release: () => {
        if (released) return;
        released = true;
        if (this.inTransaction) { this.unclosedTransactions++; this.poisoned = true; }
        this.borrowed = false;
      },
    };
  }

  async end(): Promise<void> { this.assertClean(); }
  assertClean(): void {
    if (this.poisoned) throw new Error("Acceptance API pool is poisoned after an unclosed transaction.");
    if (this.borrowed) throw new Error("Acceptance API client is still borrowed.");
    if (this.inTransaction) throw new Error("Acceptance API transaction is still active.");
    if (this.unclosedTransactions > 0) throw new Error(`${this.unclosedTransactions} acceptance transaction(s) were released without COMMIT/ROLLBACK.`);
  }
  get isInTransaction(): boolean { return this.inTransaction; }
  get isBorrowed(): boolean { return this.borrowed; }
  get unclosedTransactionCount(): number { return this.unclosedTransactions; }
}
