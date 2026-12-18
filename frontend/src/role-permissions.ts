export type WorkspacePageKey =
  | 'dashboard' | 'projects' | 'contracts' | 'operations' | 'finance' | 'compliance'
  | 'reports' | 'notifications' | 'access' | 'journal-entries' | 'shipment-allocations'
  | 'cash-advances' | 'payment-instructions' | 'my-work' | 'people-work' | 'project-detail' | 'project-edit' | 'project-configuration' | 'project-roles' | 'project-members' | 'buyer' | 'supplier' | 'transporter'
  | 'warehouse' | 'warehouse_manager' | 'funder' | 'field' | 'p1-workflows' | 'pks-sites' | 'port-network' | 'maritime-operations' | 'training';

export interface WorkspaceAccessUser {
  role?: string;
  platformAdmin?: boolean;
  isAdmin?: boolean;
  manualTrialMode?: boolean;
  selectedProjectId?: string;
  projectPermissions?: string[];
  projectPermissionsLoading?: boolean;
  projectPermissionsError?: string;
  buyerPortalEnabled?: boolean;
  globalPmAppointed?: boolean;
  projectMemberships?: Array<{
    isActive?: boolean;
    projectId?: string;
    roleAssignments?: Array<{ roleCode?: string; isActive?: boolean; roleIsActive?: boolean; revokedAt?: string | null; expiresAt?: string | null }>;
  }>;
}

const PAGE_PERMISSION_REQUIREMENTS: Record<string, readonly string[]> = {
  dashboard: ['project.view', 'reports.view', 'report.view', 'operations.view', 'logistics.view', 'finance.view', 'inventory.view', 'warehouse.view', 'shipment.view', 'shipping.view', 'documents.view', 'accounting.view', 'workflow.view', 'audit.view', 'supplier.view'],
  contracts: ['contract.view'],
  operations: ['operations.view', 'logistics.create', 'logistics.update', 'warehouse.view', 'inventory.view', 'shipping.view'],
  finance: ['finance.view', 'finance.create', 'finance.update', 'finance.delete'],
  compliance: ['documents.view', 'documents.review', 'documents.verify', 'documents.create', 'documents.update', 'compliance.view', 'compliance.assess', 'audit.view', 'workflow.view', 'project.view', 'quality.result.review'],
  reports: ['reports.view', 'report.view'],
  access: ['project.members.view', 'project.members.manage', 'project.roles.manage'],
  'journal-entries': ['accounting.view'],
  'shipment-allocations': ['shipping.view'],
  'cash-advances': ['finance.view', 'finance.cash_advance.request'],
  'payment-instructions': ['payment.view'],
  buyer: ['buyer.shipment.view'],
  supplier: ['supplier.view'],
  transporter: ['record_truck_trips', 'verify_checkpoints'],
  warehouse: ['warehouse.view', 'inventory.view'],
  warehouse_manager: ['warehouse.view', 'inventory.view'],
  funder: ['funder.view'],
  'pks-sites': ['pks.site.view'],
  'port-network': ['port.view', 'warehouse.view', 'documents.view', 'documents.create', 'documents.update', 'pke.logistics.master.view', 'pke.logistics.master.change_request.manage'],
  'maritime-operations': ['voyage.view', 'vessel.view', 'vessel.nomination.review', 'shipping.view', 'shipment.view'],
  'p1-workflows': ['procurement.po.view','procurement.commitment.view','procurement.commitment.manage','procurement.po.manage','procurement.match.view','operations.view','quality.sample.view','quality.result.view','quality.release.view','hse.inspection.view','hse.action.view','dispatch.view','shipping.view','shipping.survey.view','shipping.ack.view','shipping.laytime.view','lc.view','audit.finding.view','audit.finding.respond'],
};

const PLATFORM_ADMIN_FORBIDDEN_PERMISSIONS = new Set([
  // Owner policy: payment execution and payment workflow actions stay outside PKE.
  'payment.approve', 'payment.execute', 'payment.request', 'payment.reconcile',
  // Preserve independent Accounting maker-checker controls.
  'accounting.post', 'accounting.reverse',
]);

export function hasProjectPermission(permission: string, user?: WorkspaceAccessUser): boolean {
  if (!user) return false;
  // Platform Admin is a platform principal, not a Project member. Its workspace
  // access must not depend on selected-project membership or project permission
  // loading. Explicitly prohibited financial actions remain denied.
  if (user.platformAdmin === true || user.isAdmin === true) {
    if (PLATFORM_ADMIN_FORBIDDEN_PERMISSIONS.has(permission)) return false;
    // Platform Admin may inspect Finance/Accounting data, but these modules are
    // reporting-only; operational financial mutations remain role-scoped.
    if (permission.startsWith('finance.') && permission !== 'finance.view') return false;
    if (permission.startsWith('accounting.') && permission !== 'accounting.view') return false;
    if (permission.startsWith('payment.') && permission !== 'payment.view') return false;
    return true;
  }
  if (!user.selectedProjectId || user.projectPermissionsLoading || user.projectPermissionsError) return false;
  return (user.projectPermissions || []).includes(permission);
}

export function hasAnyProjectPermission(permissions: readonly string[], user?: WorkspaceAccessUser): boolean {
  return permissions.some(permission => hasProjectPermission(permission, user));
}

export function hasActiveProjectMembership(user: WorkspaceAccessUser): boolean {
  return (user.projectMemberships || []).some(membership => membership.isActive === true);
}

function hasSelectedProjectMembership(user: WorkspaceAccessUser): boolean {
  return (user.projectMemberships || []).some(membership =>
    membership.isActive === true && (!user.selectedProjectId || membership.projectId === user.selectedProjectId)
  );
}

function activeProjectRoleCodes(user: WorkspaceAccessUser): string[] {
  const membership = (user.projectMemberships || []).find(item =>
    item.isActive === true && (!user.selectedProjectId || item.projectId === user.selectedProjectId)
  );
  return (membership?.roleAssignments || [])
    .filter(assignment => assignment.isActive === true && assignment.roleIsActive !== false && !assignment.revokedAt &&
      (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now()))
    .map(assignment => String(assignment.roleCode || "").toLowerCase())
    .filter(Boolean);
}

const FIELD_CAPTURE_ROLES = new Set([
  'field_manager','transport_manager','dispatcher','transporter','driver','checker',
  'warehouse_manager','warehouse_officer','warehouse','master_of_loading','loading_supervisor','loading_operator',
  'pks_site_manager','production_manager','packing_supervisor','qc_officer','laboratory_officer','qa_manager','hse_officer',
  'marine_surveyor','terminal_representative','shipping_agent'
]);

const PARTNER_PORTAL_ONLY_ROLES = new Set(['buyer', 'supplier', 'external_provider', 'funder']);
function hasNonPortalOperationalRole(user: WorkspaceAccessUser): boolean {
  const allMemberships = user.projectMemberships || [];
  const matchingMemberships = allMemberships.filter(membership =>
    !user.selectedProjectId || membership.projectId === user.selectedProjectId
  );
  const activeMemberships = matchingMemberships.filter(membership => membership.isActive === true);
  const assignmentMetadataPresent = matchingMemberships.some(membership =>
    Array.isArray(membership.roleAssignments) && membership.roleAssignments.length > 0
  );
  const roleCodes = activeProjectRoleCodes(user);
  const legacyRoleCode = String(user.role || '').toLowerCase().replace(/[\\s-]+/g, '_');
  // Preserve explicitly granted legacy capabilities only when the account has no
  // membership/assignment metadata and is not a known partner-only principal. A known
  // membership on another Project, or an inactive/revoked/expired assignment here,
  // must fail closed rather than falling through to the legacy capability allowance.
  if (PARTNER_PORTAL_ONLY_ROLES.has(legacyRoleCode) && !assignmentMetadataPresent) return false;
  if (allMemberships.length > 0 && matchingMemberships.length === 0) return false;
  if (matchingMemberships.length > 0 && activeMemberships.length === 0) return false;
  if (assignmentMetadataPresent) return roleCodes.some(roleCode => !PARTNER_PORTAL_ONLY_ROLES.has(roleCode));
  return allMemberships.length === 0 || activeMemberships.length > 0;
}

const FINANCE_PAGE_ROLES = new Set(["pm", "project_admin", "finance", "internal_auditor", "cashier"]);
const REPORT_PAGE_ROLES = new Set(["pm", "project_admin", "internal_auditor", "finance", "accounting", "cashier", "viewer"]);
function hasAuthorizedRoleForPage(user: WorkspaceAccessUser, allowedRoles: Set<string>): boolean {
  return activeProjectRoleCodes(user).some(roleCode => allowedRoles.has(roleCode));
}

export function hasPageAccess(pageKey: WorkspacePageKey | string, user: WorkspaceAccessUser): boolean {
  // People & Work is a platform-wide identity/governance surface, unlike Project-scoped Access & Role.
  if (pageKey === 'people-work') return user.platformAdmin === true;
  if (pageKey === 'notifications') return true;
  // Platform Admin can enter every internal workspace/project page without
  // being assigned a role in each Project. Partner portals remain identity-
  // scoped and Training remains restricted to the isolated Manual Trial.
  if ((user.platformAdmin === true || user.isAdmin === true) &&
      !['buyer', 'supplier', 'transporter', 'warehouse', 'warehouse_manager', 'funder', 'training'].includes(pageKey)) {
    return true;
  }
  if (pageKey === 'training') return user.manualTrialMode === true && (user.isAdmin === true || user.platformAdmin === true || hasActiveProjectMembership(user));
  if (pageKey === 'port-network') return user.platformAdmin === true || (hasNonPortalOperationalRole(user) && hasAnyProjectPermission(PAGE_PERMISSION_REQUIREMENTS['port-network'], user));
  if (pageKey === 'maritime-operations') return Boolean(user.selectedProjectId) && (user.platformAdmin === true || (hasNonPortalOperationalRole(user) && hasAnyProjectPermission(PAGE_PERMISSION_REQUIREMENTS['maritime-operations'], user)));
  if (pageKey === 'access') return user.platformAdmin === true || hasAnyProjectPermission(['project.members.view', 'project.members.manage', 'project.roles.manage'], user);
  if (pageKey === 'project-detail') return hasProjectPermission('project.view', user);
  if (pageKey === 'project-edit') return hasProjectPermission('project.update', user);
  if (pageKey === 'project-configuration') return hasProjectPermission('project.configuration.manage', user);
  if (pageKey === 'project-roles') return hasProjectPermission('project.roles.manage', user);
  if (pageKey === 'project-members') return hasAnyProjectPermission(['project.members.view', 'project.members.manage'], user);
  if (pageKey === 'compliance') {
    const permissions = new Set(user.projectPermissions || []);
    const externalOnly = new Set(['supplier.view', 'buyer.requirement.view', 'buyer.shipment.view', 'documents.view', 'shipment.view', 'product.view', 'logistics.view', 'record_truck_trips', 'verify_checkpoints']);
    return PAGE_PERMISSION_REQUIREMENTS.compliance.some(permission => permission !== 'project.view' && !externalOnly.has(permission) && permissions.has(permission));
  }
  const projectPermissionsResolved = Boolean(user.selectedProjectId) && !user.projectPermissionsLoading && !user.projectPermissionsError;
  if (pageKey === 'field') return projectPermissionsResolved && (user.projectPermissions || []).length > 0 && activeProjectRoleCodes(user).some(roleCode => FIELD_CAPTURE_ROLES.has(roleCode));
  if (pageKey === 'my-work') return projectPermissionsResolved && (user.projectPermissions || []).length > 0 && activeProjectRoleCodes(user).some(roleCode => roleCode !== "funder");
  if (pageKey === 'projects') return user.platformAdmin === true || user.globalPmAppointed === true || hasActiveProjectMembership(user);
  if (pageKey === 'funder') return activeProjectRoleCodes(user).includes('funder') && hasProjectPermission('funder.view', user);
  if (pageKey === 'pks-sites') return user.platformAdmin === true || hasProjectPermission('pks.site.view', user);
  if (pageKey === 'p1-workflows') return hasAnyProjectPermission(PAGE_PERMISSION_REQUIREMENTS['p1-workflows'], user);
  // Manual Trial Buyer persona may open its own portal before identity mapping finishes; the API remains the source of truth and returns no data until the server confirms the Buyer entity.
  if (pageKey === 'buyer') return user.buyerPortalEnabled === true || (user.manualTrialMode === true && (user.role === 'buyer' || user.isAdmin === true || user.platformAdmin === true));
  if (pageKey === 'supplier' && user.manualTrialMode === true && user.role === 'supplier') return true;
  if (!user.selectedProjectId || user.projectPermissionsLoading || user.projectPermissionsError) {
    return pageKey === 'dashboard' && hasActiveProjectMembership(user);
  }
  if (pageKey === 'dashboard') {
    // Every active Project role receives a scoped landing dashboard. Domain data
    // remains permission-gated by the dashboard and the API/RLS layer.
    return hasSelectedProjectMembership(user);
  }
  const permissions = new Set(user.projectPermissions || []);
  if (pageKey === 'maritime-operations') return ['voyage.view', 'vessel.view', 'vessel.nomination.review', 'shipping.view', 'shipment.view'].some(permission => permissions.has(permission));
  if (pageKey === 'supplier') return permissions.has('supplier.view') && permissions.has('shipment.view');
  if (pageKey === 'transporter') return ['dispatch.view','record_truck_trips','verify_checkpoints','warehouse.view','warehouse.receipt.create'].some(permission => permissions.has(permission));
  if (pageKey === 'finance') {
    return hasAuthorizedRoleForPage(user, FINANCE_PAGE_ROLES) &&
      PAGE_PERMISSION_REQUIREMENTS.finance.some(permission => permissions.has(permission));
  }
  if (pageKey === 'reports') {
    return hasAuthorizedRoleForPage(user, REPORT_PAGE_ROLES) &&
      PAGE_PERMISSION_REQUIREMENTS.reports.some(permission => permissions.has(permission));
  }
  const required = PAGE_PERMISSION_REQUIREMENTS[pageKey];
  if (!required) return false;
  return required.some(permission => permissions.has(permission));
}

export function visiblePageKeys(user: WorkspaceAccessUser): WorkspacePageKey[] {
  const keys: WorkspacePageKey[] = ['dashboard', 'projects', 'contracts', 'operations', 'finance', 'compliance', 'journal-entries', 'shipment-allocations', 'cash-advances', 'payment-instructions', 'reports', 'notifications', 'access', 'people-work', 'buyer', 'supplier', 'transporter', 'warehouse', 'funder', 'field', 'p1-workflows', 'pks-sites', 'port-network', 'maritime-operations', 'training'];
  return keys.filter(key => hasPageAccess(key, user));
}
