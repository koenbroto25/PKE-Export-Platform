import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const API = readFileSync(join(ROOT, "src", "p17-maritime.ts"), "utf8");
const MIGRATION = readFileSync(join(ROOT, "migrations", "098_p17b_port_identity_geospatial.sql"), "utf8");
const UI = readFileSync(join(ROOT, "frontend", "src", "PortNetworkPage.tsx"), "utf8");

describe("P17-B port identity and PKS-linked geospatial governance (current contract)", () => {
  it("exposes Admin-only external port identity and geospatial review endpoints", () => {
    for (const route of [
      "/api/v1/admin/maritime/port-crosswalk",
      "/api/v1/admin/maritime/port-crosswalk/:id/review",
      "/api/v1/admin/maritime/port-geospatial-features",
      "/api/v1/admin/maritime/port-geospatial-features/:id/review",
    ]) expect(API).toContain(route);
    expect(API).toContain("requireAuth,requireAdmin");
  });

  it("requires active source rights and field-purpose authorization for port identity", () => {
    expect(API).toContain("s.rights_status='approved'");
    expect(API).toContain("s.internal_processing_allowed IS TRUE");
    expect(API).toContain("s.rights_expires_at>now()");
    expect(API).toContain("fp.field_code='port_identity'");
    expect(API).toContain("fp.purpose_code='internal_operations'");
    expect(API).toContain("fp.allowed IS TRUE");
  });

  it("requires independent maker-checker review for port crosswalk and geospatial records", () => {
    expect(API).toContain("created_by<>req_user_id()");
    expect(API).toContain("PORT_CROSSWALK_MAKER_CHECKER");
    expect(API).toContain("PORT_GEO_MAKER_CHECKER");
    expect(MIGRATION).toContain("created_by uuid REFERENCES public.users(id)");
    expect(MIGRATION).toContain("reviewed_by uuid REFERENCES public.users(id)");
    expect(MIGRATION).toContain("source_reference text NOT NULL");
  });

  it("validates canonical port/PKS linkage, GeoJSON geometry, checksum, licence and dataset version", () => {
    expect(API).toContain("validGeoJson(featureType,geometry)");
    expect(API).toContain("geometrySha256");
    expect(API).toContain("datasetVersion");
    expect(API).toContain("licenseCode");
    expect(API).toContain("field_code='geometry_geojson'");
    expect(MIGRATION).toContain("REFERENCES public.ports(id)");
    expect(MIGRATION).toContain("REFERENCES public.pks_sites(id)");
    expect(MIGRATION).toContain("geometry_geojson jsonb NOT NULL");
    expect(MIGRATION).toContain("geometry_sha256");
    expect(MIGRATION).toContain("license_code");
    expect(MIGRATION).toContain("dataset_version");
    expect(MIGRATION).toContain("version_no integer NOT NULL DEFAULT 1");
  });

  it("extends the existing PKS-to-port route relation without duplicating P16 master tables", () => {
    expect(MIGRATION).toContain("ALTER TABLE public.pks_port_routes");
    expect(MIGRATION).toContain("route_geometry_feature_id");
    expect(MIGRATION).not.toMatch(/CREATE TABLE public\\.(ports|pks_sites|pks_port_routes)/);
    expect(MIGRATION).toContain("pks_port_routes_verified_priority_idx");
  });

  it("ranks only operational, verified PKS-to-port routes with verified PKE terminal, loading and warehouse evidence", () => {
    expect(API).toContain("pks_port_routes pr");
    expect(API).toContain("ps.verification_status='verified'");
    expect(API).toContain("ps.operating_status='operational'");
    expect(API).toContain("pr.verified_at IS NOT NULL");
    expect(API).toContain("verified_pke_terminal_count");
    expect(API).toContain("verified_loading_equipment_count");
    expect(API).toContain("verified_warehouse_count");
    expect(API).toContain("pke_capability_status");
    expect(API).toContain("evidence_candidate_only");
    expect(API).toContain("distance_km ASC NULLS LAST");
    expect(UI).toContain("Prioritas rute PKS → port ekspor PKE");
    expect(UI).toContain("Rujukan utama PKE");
    expect(UI).toContain("produsen:");
    expect(UI).toContain("layanan loading PKE");
    expect(UI).toContain("PKS operasional dan terverifikasi");
  });

  it("keeps crosswalk Admin-only and geospatial access controlled by Project permission policies", () => {
    expect(MIGRATION).toContain("p17b_crosswalk_admin_select");
    expect(MIGRATION).toContain("p17b_geo_admin_all");
    expect(MIGRATION).toContain("p17b_geo_project_read");
    expect(MIGRATION).toContain("pke_p16_project_port_permission");
    expect(MIGRATION).toContain("pke_has_project_permission");
  });
});
