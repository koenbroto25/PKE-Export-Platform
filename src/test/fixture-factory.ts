/**
 * Acceptance fixture factory.
 * Creates deterministic test fixtures with synthetic SD- prefixed identifiers.
 */
import { randomUUID } from "node:crypto";

export type FixtureUser = { id: string; email: string; name: string; role: string; is_active: boolean; neon_auth_user_id: string | null; password_hash: string | null };
export type FixtureProject = { id: string; name: string; description: string; status: string; settlement_unit: string; target_quantity: number; export_country_code: string; is_active: boolean; contract_program_id: string | null };
export type FixtureShipment = { shipment_code: string; quantity: number; unit_code: string; voyage_id: string | null; pks_site_id: string | null; destination_port_id: string | null; contract_reference: string | null; planned_departure_at: string | null; planned_arrival_at: string | null };
export type FixtureJournalEntry = { id: string; project_id: string; entry_type: string; description: string; status: string; entry_date: string };
export type FixtureCostObligation = { id: string; project_id: string; cost_category: string; description: string; basis: string; quantity: number; unit: string; unit_price: number; currency_code: string; exchange_rate: number; estimated_total: number; approval_status: string };

const SD = "SD-ACCEPTANCE";

export class FixtureFactory {
  private counter = 0;
  nextId(): string { this.counter++; return randomUUID(); }
  get nextSeq(): number { return ++this.counter; }

  createAdminUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-admin-${this.counter}@test.pke.local`, name: "Acceptance Admin", role: "admin", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createPmUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-pm-${this.counter}@test.pke.local`, name: "Acceptance PM", role: "pm", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createPmCandidate(): FixtureUser { return { id: this.nextId(), email: `${SD}-candidate-${this.counter}@test.pke.local`, name: "Acceptance PM Candidate", role: "pm", is_active: false, neon_auth_user_id: null, password_hash: null }; }
  createFinanceUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-finance-${this.counter}@test.pke.local`, name: "Acceptance Finance", role: "finance", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createAccountingUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-accounting-${this.counter}@test.pke.local`, name: "Acceptance Accounting", role: "accounting", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createAccountingCheckerUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-checker-${this.counter}@test.pke.local`, name: "Acceptance Accounting Checker", role: "accounting_checker", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createBuyerUser(): FixtureUser { return { id: this.nextId(), email: `${SD}-buyer-${this.counter}@test.pke.local`, name: "Acceptance Buyer", role: "buyer", is_active: true, neon_auth_user_id: this.nextId(), password_hash: null }; }
  createProject(): FixtureProject { return { id: this.nextId(), name: `${SD}-PROJECT-${this.counter}`, description: "Acceptance test project", status: "active", settlement_unit: "MT", target_quantity: 125, export_country_code: "CN", is_active: true, contract_program_id: null }; }
  createShipment(projectId: string): { projectId: string } & FixtureShipment { return { projectId, shipment_code: `SD-SHIP-${this.counter}-${Date.now().toString(36).toUpperCase()}`, quantity: 100, unit_code: "MT", voyage_id: null, pks_site_id: null, destination_port_id: null, contract_reference: `SD-CONTRACT-${this.counter}`, planned_departure_at: null, planned_arrival_at: null }; }
  createJournalEntry(projectId: string): FixtureJournalEntry { return { id: this.nextId(), project_id: projectId, entry_type: "manual", description: `${SD} journal entry`, status: "draft", entry_date: new Date().toISOString().slice(0, 10) }; }
  createCostObligation(projectId: string): FixtureCostObligation { return { id: this.nextId(), project_id: projectId, cost_category: "operational", description: `${SD} cost obligation`, basis: "Acceptance test estimate", quantity: 100, unit: "MT", unit_price: 500000, currency_code: "IDR", exchange_rate: 1, estimated_total: 50000000, approval_status: "draft" }; }
  reset(): void { this.counter = 0; }

  static insertUserSql(u: FixtureUser): { sql: string; params: unknown[] } {
    return { sql: `INSERT INTO public.users (id, email, name, role, is_active, neon_auth_user_id, password_hash, created_at, updated_at) VALUES ($1::uuid, $2::text, $3::text, $4::text, $5::boolean, $6::uuid, $7::text, now(), now())`, params: [u.id, u.email, u.name, u.role, u.is_active, u.neon_auth_user_id, u.password_hash] };
  }
  static insertProjectSql(p: FixtureProject): { sql: string; params: unknown[] } {
    return { sql: `INSERT INTO public.projects (id, name, description, status, settlement_unit, target_quantity, export_country_code, is_active, created_at, updated_at) VALUES ($1::uuid, $2::text, $3::text, $4::text, $5::text, $6::numeric, $7::text, $8::boolean, now(), now())`, params: [p.id, p.name, p.description, p.status, p.settlement_unit, p.target_quantity, p.export_country_code, p.is_active] };
  }
}
