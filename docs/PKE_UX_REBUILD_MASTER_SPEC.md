# PKE UX Rebuilding Master Specification
## UX Transformation Blueprint — Admin & Project Manager First

**Status:** OWNER-REQUESTED DESIGN SPECIFICATION — proposed target, not implementation evidence  
**Version:** 1.0  
**Date:** 24 November 2026  
**Repository:** `koenbroto25/PKE-Export-Platform`  
**Working branch:** `p20/platform-continuation-20261123`  
**Product:** PKE Export Intelligence & Project Control Platform

---

## 1. Executive decision

PKE must be rebuilt around the work users need to complete, not around the database tables, API endpoints, or the chronological history of development phases.

**UX is a first-order product requirement.** It is not a cosmetic pass after backend completion. The interface must make every authorized capability discoverable, explain what needs attention, preserve project context, and guide each role to its next valid action.

The first two personas to optimize are:

1. **Platform Admin / Project Admin** — governance, user lifecycle, project provisioning, PM appointment, role and access control, master-data governance, operational oversight, and system health.
2. **Project Manager (PM)** — end-to-end Project execution, coordination across functions, task ownership, approvals, blockers, exceptions, readiness, and management visibility.

The redesign must still serve all other internal and external roles through role-appropriate workspaces. It must not turn Admin or PM into universal superusers: visibility and actions remain constrained by verified identity, project assignment, permissions, workflow state, and backend/RLS enforcement.

### Product outcome

A user should be able to answer these questions without hunting through unrelated menus:

- Where am I working: platform-wide or inside a specific Project?
- What is my responsibility here?
- What needs my attention now?
- What can I do next, and what evidence or approval is required?
- What is blocked, by whom, and what is the next hand-off?
- Which information is verified, proposed, estimated, stale, or unavailable?
- Where did this quantity, status, document, or decision come from?
- Can I open the underlying object and trace its complete history?

### Non-goals

- This document does not authorize Production database changes, migrations, seed imports, or live operational transactions.
- It does not authorize Vercel deployment or browser UAT.
- It does not activate RAG, AI Knowledge, or chatbot functionality.
- It does not authorize redesign of the P07 Finance accounting engine. Finance UX may improve presentation and navigation while preserving the P07 Finance v1.2 baseline and accounting semantics.
- It does not claim that a proposed page or action already exists in the backend.

---

## 2. Baseline observations from the current branch

The following are source-inspection observations, not a complete visual or browser audit:

- The application shell and route composition are concentrated in `frontend/src/App.tsx`.
- The current primary navigation is grouped as Workspace, Eksekusi, Kontrol, Sistem, and Stakeholder. It contains routes for dashboard, projects, PKS/sites, port network, maritime operations, contracts, operations, P1 workflows, my work, finance, compliance, journal entries, shipment allocations, cash advances, payment instructions, reports, notifications, access, and stakeholder portals.
- The selected Project is held in the app shell and project permissions are loaded for that context.
- Page visibility is derived in `frontend/src/role-permissions.ts`; the API/RLS remains the actual security boundary.
- `RoleDashboardPage.tsx` already contains role-specific metadata for Platform Admin, Project Admin, PM, and operational, finance, compliance, maritime, and partner roles. This is a useful foundation, but role links and summaries do not by themselves guarantee a complete role workflow.
- Existing operational workspaces such as `PortNetworkPage.tsx` and `MaritimeOperationsWorkspace.tsx` expose substantial domain capability, but users still need a coherent cross-module journey and a consistent way to find the next action.
- The master implementation plan header in this branch is Rev2.56. It is the execution/status source of truth. This specification is a deliberately requested UX design artifact; it is subordinate to the master plan and must not become a parallel execution ledger.

**Important:** A complete page-by-page audit, component inventory, permission/API trace, responsive inspection, and role-based browser UAT have not been performed by this document. Those are required implementation activities. Do not label a page “complete” based only on a route, component, or menu entry.

---

## 3. Core UX principles — mandatory

### 3.1 Task-first, role-aware

The first screen must prioritize the user's work queue and decisions, not a generic collection of KPI cards. A role dashboard must answer: “What should I do next?”

### 3.2 Project context is persistent and explicit

Every Project-scoped screen must show the active Project identity, Project status, and relevant context. A user must never unknowingly act in the wrong Project.

- Provide a persistent Project switcher.
- Show a clear “Platform-wide” context for platform governance screens.
- For Project operations, require a valid Project context where the API requires one.
- Preserve context when navigating between Project 360 and its workspaces.
- Warn before discarding unsaved work when switching Project.
- Deep links must validate access to the referenced Project and object.

### 3.3 One coherent platform, differentiated role experiences

Use one design system, shared interaction patterns, and consistent object semantics. Do not force every role into the same dashboard or sidebar.

### 3.4 Progressive disclosure

Show the most important summary first. Put detailed evidence, metadata, history, and advanced controls behind tabs, expandable sections, or object detail pages. Avoid exposing every database field on the first screen.

### 3.5 Actionable status

Every status must answer:
- What does it mean?
- Who owns the next action?
- What is blocking progress?
- What action is permitted?
- What evidence is required?
- What happens after the action?

A status label without an owner, reason, or next step is insufficient for workflow-critical objects.

### 3.6 Provenance and freshness

Visually distinguish:
- Verified / independently reviewed
- Submitted / awaiting review
- Proposed / candidate
- Estimated / calculated
- Simulation-only
- Stale / expired
- Rejected / superseded
- Unavailable / not integrated

Show source, last-updated time, reviewer, evidence reference, and freshness where relevant. Never label last-known AIS data as “Live” unless a live feed and freshness SLA actually support it.

### 3.7 Permission-safe by design

- UI visibility is usability, not authorization.
- Backend authorization and database RLS must independently enforce every read and write.
- A disabled action must explain the missing permission, missing assignment, missing prerequisite, or unsupported backend capability without revealing restricted data.
- Never infer authority from role display text, URL parameters, client state, or a hidden button.
- Preserve maker-checker separation and independent review.
- Do not expose contract, financial, buyer, or supplier data to field roles unless explicitly authorized.

### 3.8 No false affordances

Do not render a button that implies a transaction can be completed when the required API, permission, schema, or workflow is absent. Use a truthful “Not available yet” or read-only state, with the reason and dependency recorded.

### 3.9 Operational speed and accessibility

- Common actions should be reachable in one or two deliberate navigation steps.
- Use plain Bahasa Indonesia for primary operational labels; retain standard domain terms where they are clearer.
- Support keyboard navigation, visible focus, semantic labels, contrast, scalable text, and screen-reader announcements.
- Optimize desktop for Admin/PM control work and mobile for field execution.

---

## 4. Target information architecture

Use five top-level navigation groups. The actual menu is permission-filtered and role-prioritized; this is the target information architecture, not a claim that every module is implemented.

### A. WORKSPACE
- My Dashboard
- My Tasks
- Approvals
- Notifications
- My Projects
- Recent Items
- Saved Views (only when persistence is implemented)

### B. PROJECT OPERATIONS
- Project 360
- Contract & Delivery Plan
- Procurement
- Supply & Supplier Coordination
- Product & Quality
- Inventory & Warehouse
- Transport & Field
- Port & Terminal
- Shipping & Vessel
- Compliance & Export Documents
- Finance & Settlement
- Project Reports

### C. MASTER & PARTNERS
- Organizations
- Suppliers
- PKS / KCP Facilities
- Products
- Ports & Terminals
- Warehouses
- Vessels
- Buyers
- Routes & Logistics Network
- Transporters

### D. CONTROL & INTELLIGENCE
- Executive Control Tower
- Portfolio Overview
- Operational Performance
- Compliance Intelligence
- Audit Trail
- Data Quality & Provenance
- Integration Health
- AI Knowledge (hidden/disabled until separately approved and activated)

### E. ADMINISTRATION
- User Directory
- Invitations & Identity Linking
- Role Catalog
- Permission Matrix
- Project Membership
- PM Appointment
- Master Data Governance
- Approval Policies
- System Configuration
- Security & Audit
- Integration Configuration

### Navigation behavior

- Admin receives a platform-wide navigation mode and a Project-scoped mode.
- PM receives a Project-first navigation mode with Project 360 as the anchor.
- Other internal roles see their assigned workspace and task queue first.
- External partners receive separate portal shells, not the internal sidebar with a few hidden menu items.
- Group headings may collapse; active location and breadcrumbs remain visible.
- Add a global command/search entry point for authorized objects and actions.
- Do not put every sub-page in the persistent sidebar. Use workspace landing pages and contextual tabs.

---

## 5. Experience model: two contexts

### 5.1 Platform context

Used primarily by Platform Admin and authorized governance users.

Focus:
- Cross-Project portfolio and lifecycle
- User identity and account status
- PM appointment and Project ownership
- Role/permission governance
- Master-data stewardship and change review
- System/integration health
- Audit, exceptions, and platform-level alerts

Platform context must not silently inherit a Project context or imply access to all Project business records.

### 5.2 Project context

Used by PM and assigned Project members.

Focus:
- Project 360
- Project-specific work queue
- milestones and readiness
- contract, supply, quality, inventory, transport, port, shipping, documents, and finance
- exceptions, approvals, and hand-offs
- Project audit trail and reports

A Project Admin may administer Project membership/configuration within assigned authority; that does not automatically confer Platform Admin privileges.

---

## 6. Priority workspace 1 — Platform Admin Control Center

### 6.1 Purpose

Make platform governance understandable and efficient. Admin should not have to navigate through operational pages to discover user, Project, assignment, or system issues.

### 6.2 Landing dashboard

Recommended layout:

**Top context strip**
- Platform context indicator
- Active environment / data context (read-only label)
- Current user and effective admin scope
- Global search
- Notification/approval inbox

**Priority action panel**
- Pending user invitations / identity linking
- Projects awaiting provisioning or review
- Projects without an appointed active PM
- PM appointment requests awaiting action
- Access/role change requests awaiting review
- Master-data change requests
- Critical integration/system exceptions

**Portfolio snapshot**
- Total Projects by lifecycle state
- Active Projects
- Projects with no PM
- Projects blocked by governance
- Projects requiring master-data review

**Governance health**
- Users with incomplete identity mapping
- Inactive, expired, or conflicting assignments
- Orphaned Project membership/role assignment findings
- Pending maker-checker approvals
- Recent high-risk admin actions

**Recent activity**
- User/role changes
- Project provisioning
- PM appointment/replacement
- Master-data review outcomes
- Security and integration events

Do not display fabricated counts. Empty, loading, failed, and permission-limited states must be explicit.

### 6.3 Admin workspace pages

1. **User Directory**
   - Search by name, email, organization, identity state, active status.
   - Filters: invited, active, suspended, identity-link pending, access review required.
   - User detail: identity mapping, organization, memberships, active roles, expiry, audit history.
   - Actions only when supported: invite, resend invitation, suspend/reactivate, initiate identity-link flow, request access change.
   - Never expose secrets, authentication tokens, or private credentials.

2. **Project Provisioning**
   - Project list with lifecycle, owner, PM, start/end dates, operational readiness, access status.
   - Guided creation with clear stages: identity, contract/reference, scope, dates, initial governance, PM appointment.
   - Draft/save/review/activate states must be explicit.
   - Project activation must not be implied by simply creating a record.

3. **PM Appointment**
   - Dedicated workflow rather than an incidental field on Project edit.
   - Show eligible candidates and why they are eligible, based on verified membership/permissions.
   - Display current PM, proposed PM, effective date, scope, and impact.
   - Require explicit confirmation and audit record.
   - Replacement/revocation must preserve history; never silently overwrite prior appointment.
   - If backend lacks a distinct appointment workflow, show the capability as pending implementation rather than simulating it in UI.

4. **Role & Permission Governance**
   - Separate role catalog, permission catalog, role-to-permission mapping, and user-to-Project assignment.
   - Show effective permissions in a human-readable “Why can/can’t this user do this?” view.
   - Distinguish platform roles from Project roles.
   - Display assignment source, scope, active state, start/end/expiry, reviewer, and audit history.
   - Maker-checker for sensitive access grants/revocations where required by policy.

5. **Master Data Governance**
   - Organization, supplier, PKS/KCP, product, port, terminal, warehouse, vessel, route, buyer.
   - Search and deduplicate; show canonical record and linked references.
   - Separate proposed, submitted, reviewed, verified, rejected, and superseded records.
   - Change requests must show source/evidence, reviewer, reason, and downstream impact.
   - Do not bulk-import unverified master data.

6. **Platform Health**
   - API availability/health where measured
   - Auth/identity integration state
   - Database/runtime connectivity state
   - Object storage status
   - External data-source status and freshness
   - Background job/queue state where implemented
   - Failed integration events and retry eligibility
   - Each indicator must identify its source and last check time; no green “healthy” badge without an actual check.

7. **Admin Audit**
   - Filter by actor, target object, action, Project, time, and outcome.
   - Show before/after where legally and technically appropriate.
   - Protect sensitive fields and credentials.
   - Link each event to the affected object and relevant approval.

### 6.4 Admin success criteria

- Admin can identify Projects without a valid PM from one screen.
- Admin can open a user and understand identity, Project membership, effective role, scope, and expiry without joining data manually.
- Admin can trace a PM appointment or access change to its requester, reviewer, decision, and timestamp.
- Admin can distinguish platform-wide governance from Project operations.
- Admin exception rows with a Work Item identity link directly to that exact item in the Project-scoped My Work queue; do not force a second manual search.
- No Admin control bypasses backend permission checks or maker-checker rules.

---

## 7. Priority workspace 2 — Project Manager Cockpit

### 7.1 Purpose

PM is the operational integrator. The PM experience must connect every Project workstream and expose what is blocked, what is due, who owns the next step, and whether the export is genuinely ready.

### 7.2 PM landing page: Project 360

The PM landing page is the primary operational home. It should be a focused control cockpit, not a wall of unrelated charts.

**A. Project header**
- Project code and name
- Buyer / contract reference where authorized
- Lifecycle state
- Planned shipment/quantity and unit
- Current active milestone
- PM and core team
- Project health with explainable contributing factors
- Project switcher

**B. “Needs my attention”**
- Approvals awaiting PM action
- Overdue tasks and unacknowledged instructions
- Unassigned work items
- Critical quality or inventory holds
- Quantity variance
- Dispatch/truck exceptions
- Port/berth/loading blockers
- Vessel or voyage exceptions
- Missing/expired export documents
- Finance obligations/due dates within PM visibility
- Each item links directly to the relevant object and permitted action.

**C. Milestone timeline**
- Contract activation
- Supply confirmation
- Product/quality release
- Allocation and procurement
- Dispatch and receiving
- Warehouse/stock readiness
- Port and terminal readiness
- Vessel nomination / voyage
- Compliance/document readiness
- Loading and quantity reconciliation
- Departure, arrival, discharge, delivery
- Finance reconciliation and settlement

Only render milestones supported by the Project workflow and real data. Show not started, in progress, blocked, awaiting review, complete, or not applicable with clear criteria.

**D. Workstream readiness**
- Contract & buyer requirement
- Supply & supplier capacity
- Product & quality
- Procurement & allocation
- Inventory & warehouse
- Transport
- Port & terminal
- Shipping & vessel
- Compliance & documents
- Finance & settlement

Each workstream card shows:
- status and confidence/provenance
- outstanding tasks
- blocker count
- accountable owner
- next milestone
- last updated time
- open workspace action

**E. Quantity and logistics overview**
- Contracted quantity
- Confirmed supply
- Allocated quantity
- Received quantity
- Available / reserved / quarantined / in-transit stock
- Port received quantity
- Loaded quantity
- Reconciled shipment quantity

All quantities must include unit and source. Never combine unlike units or statuses into one unexplained total.

**F. Team and ownership**
- Workstream owner
- Task assignee
- Due date
- Acknowledgement state
- Escalation path
- Recent hand-offs

**G. Project activity**
- Chronological events across workstreams
- Actor, action, object, timestamp, source, and outcome
- Link to full audit history

### 7.3 PM task inbox

A PM must have one prioritized queue across modules.

Required filters:
- Assigned to me
- Assigned to my team
- Awaiting my approval
- Overdue
- Due soon
- Blocked
- Unassigned
- High risk
- By workstream
- By supplier/facility/port/vessel where authorized

Every task row/card must include:
- concise title
- Project and object reference
- reason it exists
- priority and due date
- current owner
- dependency/blocker
- next valid action
- action permissions
- activity/last update

Provide bulk actions only for safe, homogeneous operations. Never bulk-approve or bulk-release high-risk transactions by default.

### 7.4 PM approvals and exception handling

Create a unified approval inbox, while preserving domain-specific review rules.

- Group by approval type and risk.
- Show requester, object, Project, evidence, policy/rule, and prior decisions.
- Show conflicts of interest or maker-checker restrictions.
- Require a reason for reject/return where policy requires.
- Show the consequence of approval before confirmation.
- Never conflate “submitted”, “approved”, “verified”, “paid”, “released”, or “completed”.
- PM may only approve actions for which explicit permission and workflow authority exist.

### 7.5 PM Project 360 drill-downs

The PM must be able to move from the overview into these connected workspaces without losing Project context:

1. Contract & Buyer Requirements
2. Procurement & Supply
3. Product & Quality
4. Inventory & Warehouse
5. Transport & Field
6. Port & Terminal
7. Shipping & Vessel
8. Compliance & Export Documents
9. Finance & Settlement
10. Reports & Audit

---

## 8. Experiences for every other role

Each role gets a task-first landing page and only the domain workspace necessary for its assigned responsibilities. A role may have multiple active assignments; the UI must derive effective access from verified assignments and permissions, not a hard-coded single-role assumption.

| Role / persona | Primary landing focus | Main workspace and visible scope |
|---|---|---|
| Project Admin | Project configuration and governance queue | Project profile, members, roles, documents, audit; Finance read-only unless separately granted |
| Procurement Officer | Buyer demand, supplier matching, quotations, PR/PO tasks | Procurement, supply, supplier/facility profiles, allocation |
| Contract Manager | Contract lifecycle and buyer requirements | Contracts, delivery schedule, contract documents, hand-off to PM |
| PKS / Site Manager | Facility readiness, capacity, supply commitments | Assigned PKS/KCP, capacity submissions, orders, dispatch schedule |
| Production Manager | Production readiness and supply plan | Assigned facility, production data only where integrated |
| Packing Supervisor | Packing work queue and lot traceability | Packing/stuffing tasks, quantities, lot evidence |
| QC Officer / Lab Officer | Sampling and test work queue | Sample records, test results, evidence; no release authority unless granted |
| QA Manager | Independent quality review | Quality holds, release/hold decisions, review evidence |
| HSE Officer | Inspection and corrective actions | HSE checklist, risk, findings, corrective-action queue |
| Warehouse Manager | Facility stock and warehouse exceptions | Receiving, lots, balances, reservations, holds, movements, reconciliation |
| Warehouse Officer | Assigned receiving and dispatch tasks | Mobile-friendly receipt, weighbridge, evidence, hand-off |
| Inventory Controller | Lot balance, movement, aging and variance | Inventory intelligence, lot traceability, reservation and reconciliation |
| Transport Manager | Fleet, dispatch and trip exceptions | Dispatch board, trip assignment, route, ETA and exception management |
| Dispatcher | Trips needing vehicle/driver assignment | Dispatch queue and assigned trips |
| Driver / Transporter | My Assigned Trips | Mobile trip detail, route, checkpoint, photo/weighbridge evidence, offline queue, sync |
| Checker / Field Checker | Assigned checkpoint verification | Mobile verification, discrepancy, evidence review |
| Port Operations | Port call, berth, terminal and loading queue | Port operations and loading operations |
| Master of Loading | Shipment loading readiness | Vessel, loading plan, tickets, tally, quantity reconciliation |
| Shipping / Vessel Coordinator | Nomination, voyage and port-call readiness | Vessel lookup, nomination, assessment, voyage, AIS freshness, shipment timeline |
| Regulatory & Compliance Officer | Rule changes and document readiness | Regulatory registry, country pack, checklist, review, expiry, impact assessment |
| Finance Officer / Cashier | Obligations, payments and evidence | Finance workbench with explicit maker/checker boundaries |
| Accountant | Accounting and reconciliation | AP/AR, journals, GL, settlement, read/review permissions |
| Internal Auditor | Findings and audit evidence | Read-only cross-domain evidence within authorized scope |
| Buyer | Assigned contracts and shipments | Separate Buyer Portal with granted shipment, quantity, COA, documents, timeline, claims |
| Supplier | Assigned orders and capacity requests | Separate Supplier Portal with organization/facility, capability, quotation, dispatch, quality |
| Funder | Authorized funding and reporting scope | Separate Funder Portal; only explicitly granted data |

**Role combinations:** If a user has multiple active roles, provide a role/workspace switcher or combined task inbox, but never merge permissions into an unexplained “highest role”. Display the active scope for each action.

---

## 9. Domain workspace specifications

### 9.1 Project 360

Project is the connective tissue, not a duplicate of master data. The Project references canonical organizations, facilities, products, ports, warehouses, vessels, and partners through explicit participation, allocation, assignment, and transaction relationships.

### 9.2 Procurement & Supply

Provide a connected sequence:
- Buyer requirement
- Supplier/facility discovery
- Capacity and availability submission
- Matching and comparison
- Quotation / offer
- Purchase request and purchase order (only where implemented)
- Commitment / reservation
- Allocation
- Dispatch hand-off

Show why a supplier or facility is eligible. Distinguish verified capacity from submitted or estimated capacity. Do not invent PO workflows if backend support is absent.

### 9.3 Product & Quality

Provide:
- Product catalog and specification
- Sampling request
- Sample custody
- Lab result and method
- QA review
- COA generation/verification
- Release / hold decision

Every result needs source, unit, method, timestamp, reviewer, and evidence. Quality release must be an explicit authorized decision.

### 9.4 Inventory & Warehouse Intelligence

Stock must never be shown as a single unexplained total.

Provide:
- Stock by facility
- Stock by lot
- Available quantity
- Reserved quantity
- Quarantined quantity
- In-transit quantity
- Warehouse balance
- Stock aging
- Lot traceability
- Quantity variance

Every lot detail must connect:
- origin PKS/KCP and source receipt
- physical location and warehouse/bin where available
- custody and hand-off history
- quality status and COA
- reservation/allocation
- movement history
- linked Project/shipment
- reconciliation and adjustment audit

### 9.5 Transport & Field PWA

Field checker, driver, and transporter must not use the desktop Admin/PM dashboard.

Mobile-first screens:
- My Assigned Trips
- Trip Detail
- QR Scan
- Departure
- Checkpoint
- Arrival
- Weighbridge Evidence
- Photo Evidence
- GPS Accuracy
- Offline Queue
- Sync Status
- Exception Report

Design rules:
- one primary task per screen
- large reachable action controls
- clear connectivity and sync state
- safe retry and duplicate-submit protection
- timestamp and location accuracy visible
- offline actions queued with an explicit pending state
- sensitive contract/financial details hidden unless separately authorized

### 9.6 Port & Loading Operations

Separate four workspaces:
1. Port & Terminal Directory
2. Port Operations
3. Loading Operations
4. Port Logistics Intelligence

Expose port, terminal, berth, depth and datum, tide reference, anchorage, loading services/equipment, port warehouse, berth availability, port call, loading queue, loading ticket, tally, and quantity reconciliation.

The operational chain must be traceable:
**PKS → land transport → port → terminal → port warehouse → loading → vessel.**

Port recommendation must use operational suitability and verified evidence, not distance alone. Show the basis, constraints, freshness, and confidence of each assessment.

### 9.7 Shipping & Vessel Control Tower

Provide:
- Vessel Master and lookup
- Vessel nomination
- Vessel-Port assessment
- Voyage
- Port call
- AIS position and freshness
- Loading progress
- Shipment events
- Shipping documents
- Departure, arrival, discharge, delivery

Use **Shipment 360** as the main shipment page. Clearly identify last-known position vs live feed, source, timestamp, and age.

### 9.8 Compliance & Export Documents

Provide:
- Regulatory Source Registry
- Regulatory Rule Management
- Country Pack
- Document Catalog
- Project Document Checklist
- Upload
- Review
- Expiry Monitoring
- Compliance Assessment
- Exception Approval
- Amendment Impact

Document statuses must be explicit: draft, submitted, under review, verified, expired, superseded, rejected. A single green readiness indicator must never conceal a critical pending requirement. Show readiness by requirement and country/rule version.

### 9.9 Finance & Accounting

Preserve the P07 Finance v1.2 accounting baseline. Improve user comprehension of:
- RAB
- Budget Version
- Commitment
- Payment Obligation
- Payment Request
- Payment Instruction
- Payment Evidence
- AP/AR
- Cash Advance
- General Ledger
- FX Exposure
- Project Settlement

Use a Project Finance Summary with separate Budget, Commitment, Accrual, Actual Expense, Cash Paid, and EAC. “Payment Instruction Created” must never look like “Paid”. Preserve maker-checker and accounting period controls.

### 9.10 Reporting & Intelligence

Three levels:
1. Executive Overview
2. Operational Performance
3. Detailed Reports

KPIs, only when supported by trustworthy data:
- supply availability
- stock by lot/location/status
- truck cycle time
- warehouse occupancy
- port loading productivity
- quantity variance
- shipment on-time
- document readiness
- buyer demand vs fulfillment
- budget/commitment/actual/cash
- AP/AR aging
- Project margin
- FX exposure

Notification Center aggregates approval requests, overdue tasks, document expiry, quality holds, stock variance, truck/vessel exceptions, shipment delays, and finance due dates. Every notification deep-links to the relevant object and action.

### 9.11 Buyer and Supplier portals

Portals must be separate experiences and separate authorization surfaces.

Buyer Portal:
- My Contracts
- My Export Shipments
- Quantity Progress
- Lot / COA Visibility
- Vessel Tracking
- Document Readiness
- Shipment Timeline
- Claims
- Payment Milestones (only if visibility is explicitly granted)

Supplier Portal:
- Organization Profile
- Facility Profile
- Product Capability
- Capacity Submission
- Quotations
- Assigned Orders
- Dispatch Schedule
- Quality Submission
- Claims
- Document Requests

Buyer visibility must depend on verified identity mapping and explicit visibility grants, never URL parameters or email matching alone.

---

## 10. Shared page patterns and interaction standards

### 10.1 Workspace landing page

Every workspace landing page uses a consistent pattern:
1. Page title and plain-language purpose
2. Context (Platform / Project / facility / shipment)
3. Primary action(s), permission-gated
4. Attention summary (blocked, overdue, awaiting review)
5. Search, filter, sort
6. Data table/list with clear empty/loading/error states
7. Detail panel or object navigation
8. Activity/audit trail

### 10.2 Object 360 detail

For Project, contract, supplier, PKS, lot, warehouse receipt, truck trip, port, vessel, voyage, shipment, document, payment, and approval objects, provide a reusable detail layout:

- Overview
- Status and next action
- Related objects
- Timeline / events
- Evidence and documents
- Quantities and reconciliation (where relevant)
- Assignments / ownership
- Audit history
- Permissions-aware actions

### 10.3 Tables

- Default columns must answer the task, not expose every database field.
- Keep filters visible and show active filter chips.
- Support sorting and pagination for large datasets.
- Preserve stable identifiers and human-readable references.
- Show units, dates, time zones, and currencies explicitly.
- Provide export only when authorized and implemented.
- Distinguish no records from failed request and no permission.

### 10.4 Forms and wizards

- Group fields by business meaning.
- Mark required/optional fields and explain why a field is required.
- Validate inline and summarize errors at the top.
- Preserve entered values after recoverable errors.
- Confirm irreversible or high-impact actions.
- Show the resulting workflow state before submission.
- Never silently default critical dates, units, legal entities, currency, Project, or approval identity.
- Use drafts for incomplete multi-step forms where supported.

### 10.5 Status language

Use consistent labels and definitions across the app. Minimum semantic distinction:
- Draft
- Submitted
- Under Review
- Approved
- Verified
- Rejected
- Returned for Correction
- Active
- On Hold / Quarantined
- Expired
- Superseded
- Completed
- Cancelled
- Stale
- Unavailable

Do not reuse a label for different business meanings. “Approved” is not automatically “verified”; “created” is not “paid”; “submitted” is not “released”.

### 10.6 Search

Provide a global search that returns only objects the user may access:
- Project
- contract
- organization / supplier / PKS
- product / lot
- warehouse receipt
- truck trip
- port / terminal
- vessel / voyage
- shipment
- document
- task / approval

Search results show object type, reference, Project, status, last updated, and why it matched. Search must be server-authorized and must not leak the existence of inaccessible records.

### 10.7 Notifications

Every notification includes:
- event and severity
- affected object
- Project
- time and source
- current owner
- required action or reason no action is possible
- direct link to the authorized object
- When a notification references a Work Item, its action must deep-link to that exact Work Item in the authoritative Project-scoped queue (preserve both Project ID and Work Item ID); do not send the user to an undifferentiated queue.
- Do not render the Work Item action when either required identifier is missing. The destination must still load the object through the normal authenticated API and permission checks; URL fragments are navigation hints, never authorization.

Provide read/unread and filters. Avoid duplicate alerts and noisy notifications.

---

## 11. Design system and responsive behavior

### 11.1 Visual direction

Use a calm, high-clarity enterprise operations interface. Avoid dashboard decoration that competes with task priority.

- Consistent spacing, typography, surface hierarchy, and icon semantics.
- Neutral backgrounds; restrained status colors only for meaningful states.
- High contrast for data labels and table content.
- Avoid excessive gradients, oversized KPI cards, dense borders, and repeated decorative badges.
- Use clear Indonesian labels and familiar business language.
- Status colors must always be accompanied by text; never rely on color alone.

### 11.2 Responsive breakpoints

- Desktop: Admin governance, PM Project 360, finance/accounting, audit, wide tables.
- Tablet: approvals, Project overview, operational coordination.
- Mobile: field workflows, driver/checker, quick approvals, notifications, limited object lookup.

Do not merely shrink the desktop sidebar and tables. Provide a mobile navigation model and mobile task flows.

### 11.3 Accessibility baseline

- Keyboard-accessible navigation and dialogs
- Visible focus indicators
- Semantic heading order
- Labels and descriptions for all form fields
- Accessible error and success announcements
- Minimum touch target sizing appropriate for field use
- No color-only status
- Respect reduced-motion settings
- Test zoom and narrow viewport layouts

---

## 12. Page and capability mapping against current frontend

This is an initial route-to-target mapping from source inspection. It is not a complete visual audit.

| Current route / source area | Target destination | UX disposition |
|---|---|---|
| `/` / RoleDashboardPage | Role-specific landing | Rebuild as role task cockpit; retain useful role metadata |
| `/projects` | Portfolio + My Projects | Split platform portfolio from Project member list |
| `/projects/:id` | Project 360 | Promote to the primary PM workspace |
| `/projects/:id/configuration` | Project governance | Contextual Project Admin area |
| `/projects/:id/roles`, `/members`, `/access` | Access & membership | Consolidate into coherent governance workflows with distinct scopes |
| `/pks-sites` | Supply & Facility Network | Expand from master lookup to assigned facility and capacity workflows |
| `/contracts` | Contract & Buyer Requirements | Add timeline, requirement readiness, and PM hand-off |
| `/operations` | Operational Control | Reorganize by workstream and task ownership |
| `/p1-workflows` | Workflow Center | Use as domain workflow surface; do not expose phase labels as user-facing navigation |
| `/my-work` | Unified Task Inbox | Make available consistently to all eligible roles |
| `/port-network` | Port & Terminal workspace | Split directory, operations, loading, and intelligence views |
| `/maritime-operations` | Shipping & Vessel Control Tower | Add Shipment 360 and coherent voyage timeline |
| `/finance`, `/journal-entries`, `/cash-advances`, `/payment-instructions` | Finance & Settlement | Unify navigation and summary; preserve P07 accounting baseline |
| `/compliance` | Compliance & Document Center | Consolidate regulatory, checklist, review, expiry, assessment |
| `/shipment-allocations` | Procurement / Shipment execution | Integrate allocation into Project and shipment journeys |
| `/reports` | Reporting & Intelligence | Separate executive, operational, and detailed reports |
| `/notifications` | Notification Center | Keep as global inbox with object deep links |
| `/buyer`, `/supplier`, `/transporter`, `/warehouse`, `/funder` | Separate stakeholder / field portals | Do not share the internal navigation shell indiscriminately |

### Required full audit output during implementation

For every current route, component, tab, and action, record in the master implementation plan:
- current route/component
- user roles and scope
- permission requirements
- API endpoint(s)
- schema/table dependencies
- workflow state transitions
- existing automated tests
- responsive behavior
- current UX issue
- disposition: keep, redesign, merge, split, remove, or not implemented
- acceptance test and evidence

The audit must include hidden routes, contextual tabs, modal actions, links, and buttons—not only the visible sidebar.

---

## 13. Business journeys that the UX must connect

The application must be tested as end-to-end journeys, not isolated pages.

1. **Partner & Facility Onboarding:** Supplier → organization → PKS/KCP → capacity → verification.
2. **Product & Quality:** Product → specification → sample → lab result → COA → release/hold.
3. **Buyer Matching:** Buyer requirement → supplier matching → quotation → offer.
4. **Contract & Project:** Contract → delivery schedule → allocation → Project activation.
5. **Procurement & Dispatch:** Purchase request → PO → reservation → truck dispatch.
6. **Warehouse & Inventory:** Receiving → weighbridge → QC → storage → packing → traceable stock.
7. **Port & Vessel:** PKS route → port selection → terminal → vessel nomination → port call.
8. **Compliance & Export Documents:** Rule assessment → document checklist → review → readiness.
9. **Loading & Buyer Tracking:** Loading ticket → on-board quantity → departure → buyer visibility.
10. **Finance & Settlement:** Budget → commitment → payment → reconciliation → settlement.
11. **Regulatory Intelligence:** Official source → rule version → impact assessment → reviewer action.

For each journey, test the relevant role hand-offs. Example: dispatch must work for PKS, dispatcher, driver, checker, warehouse, and PM without giving those users identical permissions.

---

## 14. Prioritized implementation roadmap

UX rebuilding is a coordinated program. Do not attempt to redesign every page in one unreviewed change set.

### UX-00 — Audit and UX contract (P0)
- Inventory every route, page, component, tab, modal, action, and role.
- Map UI → permission → API → schema → workflow → tests.
- Identify dead ends, duplicate pages, hidden capabilities, false actions, inconsistent status, and context loss.
- Establish shared design tokens, shell contract, object detail pattern, task model, and acceptance harness.
- Deliver Admin and PM user-flow maps first.

### UX-01 — UX Foundation (P0)
- Role-aware app shell
- Platform vs Project context
- Navigation groups and permission-aware discovery
- Global search
- Unified notification center
- Unified task/approval inbox foundation
- Shared table, filter, form, status, empty/error/loading patterns
- Accessibility and responsive baseline

### UX-02 — Admin Control Center (P0, first user-facing priority)
- Admin landing dashboard
- User directory and identity status
- Project portfolio/provisioning
- PM appointment workflow
- Role/permission governance
- Master-data governance
- Platform health and audit

### UX-03 — PM Project 360 (P0, first user-facing priority)
- Project 360 landing
- PM task inbox
- Approval and exception center
- Milestone timeline
- Workstream readiness
- Team ownership and hand-off
- Quantity/logistics summary
- Project activity/audit

### UX-04 — Core operational workspaces (P1)
- Procurement & Supply
- Product & Quality
- Inventory & Warehouse
- Transport & Field PWA
- Port & Loading
- Shipping & Vessel / Shipment 360

### UX-05 — Compliance and Finance experience (P1)
- Compliance & Document Center
- Finance & Settlement UX
- Preserve P07 Finance v1.2 engine and controls

### UX-06 — Stakeholder portals (P2)
- Buyer
- Supplier / PKS
- Transporter
- Warehouse/field
- Funder, if approved and supported

### UX-07 — Reporting and intelligence (P2)
- Executive overview
- Operational performance
- Detailed reports
- Notification intelligence
- AI Knowledge only after separate approval and activation

### Sequencing rule

UX-00 must inspect the whole application, but implementation begins with UX-01, UX-02, and UX-03. Admin and PM flows must be validated before expanding to all domain workspaces. Existing working backend capability should be surfaced before new backend capability is proposed.

---

## 15. Implementation rules and backend dependency handling

For each proposed screen or action, classify the dependency:

- **A — Existing backend capability:** UI can be implemented against a verified existing endpoint and permission.
- **B — Existing data, missing API:** API work is required before the action becomes available.
- **C — Missing schema/workflow:** record as a backend dependency; do not create an optimistic UI.
- **D — External evidence / owner decision:** show a safe pending/blocked state; do not fabricate data.
- **E — Future/approved-only capability:** keep hidden or clearly disabled until separately authorized.

Each action must have a traceability record:
`UI control → route → API method/path → permission → data object → state transition → audit event → test`.

If any link is missing, the action cannot be marked production-ready.

Do not add database migrations merely to make a visual design work. First determine whether the capability can be represented using existing schema/API contracts. Any required migration remains subject to the project's migration and environment approval rules.

---

## 16. Security and privacy acceptance

- Platform Admin and Project Admin are distinct scopes.
- PM access is limited to assigned Project(s) and explicit permissions.
- Project switching must reload effective permissions and clear stale Project data.
- A deep link to another Project must fail closed.
- External portal data must be bound to verified identity and explicit visibility grants.
- Finance, buyer, supplier, and contract visibility must be role- and object-scoped.
- Admin actions must be audited.
- Sensitive actions must preserve maker-checker separation.
- Client-side page filtering is never the sole access control.
- API/RLS negative tests must prove that unauthorized users cannot retrieve records even if they call endpoints directly.
- Error messages must not leak hidden object existence or sensitive fields.

---

## 17. UX acceptance scorecard

Every UX package must pass all applicable criteria.

| Dimension | Acceptance requirement |
|---|---|
| Discoverability | Every authorized capability is findable through role navigation, task, search, or contextual link |
| Admin efficiency | Admin can find users, Projects, PM appointments, access issues, and governance queues from the Control Center |
| PM efficiency | PM can identify blockers, next actions, owners, due dates, and Project readiness from Project 360 |
| Project context | Every Project-scoped page clearly identifies the active Project |
| Task completion | No dead-end in a backend-supported workflow |
| Action truthfulness | No control promises a transaction that API/permission/state cannot complete |
| Permission | Direct API and RLS tests reject unauthorized access |
| Status clarity | Status meaning, owner, next action, and evidence are understandable |
| Provenance | Verified, proposed, estimated, stale, simulation, and unavailable data are distinguishable |
| Traceability | User can open source object, evidence, event timeline, and audit trail |
| Form usability | Validation, units, date, currency, required fields, and errors are clear |
| Mobile | Field tasks are usable on narrow viewports and weak connectivity |
| Accessibility | Keyboard, focus, labels, contrast, zoom, and screen-reader states pass |
| Consistency | Tables, filters, status, forms, timelines, and object detail patterns are consistent |
| Performance | Loading, pagination, and refresh behavior are predictable; no blocking all-page fetch where avoidable |

### Required task-based usability tests

At minimum, test the following scenarios with representative roles:

**Platform Admin**
1. Find a user with incomplete identity linking and understand the next safe action.
2. Find a Project without an active PM.
3. Appoint or replace a PM through the approved workflow.
4. Inspect a user's effective Project permissions and assignment expiry.
5. Review a master-data change request and trace its evidence.
6. Identify an integration failure and its last successful check.

**Project Manager**
1. Open the correct Project and understand its overall status.
2. Find the three most important blockers and their owners.
3. Locate an overdue task and reassign/escalate only if authorized.
4. Review a pending approval with its evidence and consequences.
5. Trace stock from Project summary to lot, facility, custody, and quality state.
6. Trace dispatch from PKS through transport to port.
7. Review vessel/shipment readiness and AIS freshness.
8. Identify missing export documents and the responsible owner.
9. Understand budget, commitment, accrual, actual, cash paid, and EAC without confusing payment states.

**Other roles**
- Driver completes an assigned trip task and sees sync state.
- Warehouse Officer records/inspects an assigned receipt without seeing unrelated finance data.
- QA reviewer performs only authorized independent review.
- Buyer sees only explicitly granted shipments and documents.
- Supplier sees only assigned orders and submissions.
- Internal Auditor can inspect evidence without modifying audited transactions.

Measure task completion, time to locate the next action, wrong-context errors, permission-denied surprises, form errors, and user confidence. Set numerical targets after baseline measurement rather than inventing current performance.

---

## 18. Required design and implementation deliverables

1. Route/component/action inventory.
2. Role-to-workspace and role-to-task matrix.
3. Admin journey and wireflow.
4. PM Project 360 wireflow.
5. Target information architecture and navigation rules.
6. Shared design-system tokens and reusable component patterns.
7. Page-level UX disposition matrix.
8. UI/API/permission/schema/workflow traceability matrix.
9. Responsive behavior specification.
10. Accessibility checklist and evidence.
11. Role-based task test scripts.
12. Automated UI/component/accessibility tests where applicable.
13. Backend dependency register for missing API/schema/workflow.
14. Before/after evidence and acceptance results.

Execution status, blockers, code mappings, test evidence, and decisions must be recorded in the Master Implementation Plan's living execution ledger and relevant domain sections. This specification defines the UX target; it is not a second implementation-status ledger.

---

## 19. Definition of Done

The UX rebuilding program is not complete because the sidebar looks cleaner or the dashboards have new cards.

A package is complete only when:
- target users can complete its supported tasks end-to-end;
- every visible action maps to a real, authorized backend operation;
- every unsupported action is explicitly disabled or absent;
- Project context and role scope remain correct across navigation and deep links;
- loading, empty, error, stale, and no-permission states are handled;
- object provenance and audit history are accessible;
- desktop/mobile behavior is validated for the relevant persona;
- automated tests and direct API/RLS negative tests pass;
- Admin and PM usability scenarios pass with recorded evidence;
- no P07 Finance accounting semantics or existing security controls have been weakened.

**Overall UX acceptance:** Admin and PM journeys are P0 release gates. PKE must not be declared UX-ready while either persona still needs to manually combine unrelated pages to understand Project state, access governance, blockers, or next actions.

---

## 20. Immediate next execution sequence

1. Read the Master Implementation Plan and preserve its current status/authority rules.
2. Audit all frontend routes, components, actions, role metadata, permission checks, APIs, and responsive styles on the working branch.
3. Produce the route/role/API/schema disposition directly in the Master Implementation Plan's relevant sections/ledger.
4. Implement UX Foundation without changing authorization semantics.
5. Build Admin Control Center.
6. Build PM Project 360 and unified task/approval experience.
7. Run role-specific functional tests and API/RLS negative tests.
8. Continue to operational workspaces in the roadmap order.
9. Keep Vercel deployment/browser UAT skipped until explicitly re-authorized; do not touch Production or apply migrations as part of a visual UX pass.

**Owner priority:** UX usability and discoverability come first. Admin and PM are the first two end-to-end experiences to make coherent, while all other roles receive focused and secure workspaces under the same design system.



## UX-04A — Field Mobile & Offline Detail Contract (25 November 2026)

This work package is the next implementation priority. The UX-00–03 checkpoint validates source/CI contracts only; it does not establish operational field readiness.

### Field task experience
- One assignment-first task list, grouped by actionable state and urgency, scoped to the signed-in user's assignments and active Project.
- Task detail shows location, instructions, checklist, required evidence, previous events, next action, owner and due time where available.
- Context switch and deep-link access must fail closed; stale Project data must be cleared on switch.

### Capture and evidence
- Capture actor/time from trusted app/server context; geolocation is optional with explicit denied/unavailable/low-accuracy states and no fabricated coordinates.
- Photo/document capture stores a local queue record and upload lifecycle; evidence is not marked server-accepted until receipt is confirmed.
- QR/barcode scanning is progressive enhancement with manual entry and validation fallback.
- Evidence metadata must include object/record linkage, capture time, upload time, checksum where supported, source/capture method, and integrity/validation status.

### Offline and sync semantics
- Durable queue survives app restart and network loss.
- Every mutation carries an idempotency token; duplicate retries must not duplicate business records.
- Sync is observable and recoverable: queued, uploading, synced, rejected, conflict, needs-review.
- Conflicts are never silently overwritten. Show conflicting values/source and route to authorized resolution.
- Queue is assignment/project-scoped and must not leak between identities or Projects.
- Logout/account switch must protect locally cached sensitive records; clear or securely isolate cache according to approved policy.

### Acceptance tests
1. User sees only assigned tasks and permitted Project scope.
2. Capture without network survives reload/restart.
3. Repeated sync/retry creates one server mutation.
4. Permission denied for GPS is handled without blocking tasks unless location is a required business gate.
5. Evidence upload failure is visible and retryable; capture is not falsely marked accepted.
6. Conflict and server rejection are visible with safe next actions.
7. Identity/Project switch does not expose cached records from prior scope.
8. Responsive/mobile, keyboard/focus and accessible status semantics pass.
9. API/RLS negative tests reject direct unauthorized reads/writes.
10. Build, typecheck, automated tests and CI pass.

### Dependency disposition
Classify every item as existing backend (A), missing API (B), missing schema/workflow (C), external/owner approval (D), or future/approved-only (E). Do not add schema or migrations solely for UI; record blockers and seek authorization for any DB change.


## UX-04A implementation status

The source checkpoint is tracked in `docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md`. Current code supports local draft capture and IndexedDB persistence only. Server-backed assignment validation, synchronization, upload, conflict resolution, cache security and field UAT remain acceptance blockers. This spec remains the authority for the target UX; implementation checkpoint records evidence/status.


### UX-04A hardening addendum

Local field drafts now partition by authenticated principal and selected Project, with local evidence Blob and checksum. This is not equivalent to server-side authorization. Assignment and Project membership validation, secure cache lifecycle and server sync are still blockers. See the implementation checkpoint.

### Dashboard/export cross-check assessment artifact

Role-level dashboard coverage, open-source cross-check strategy and field-readiness status are consolidated at `docs/UX/Role_Dashboard_Coverage_Export_Crosscheck_OpenSource_FieldReadiness.md`. Dashboard coverage remains partial; export cross-check is design/partial; field readiness is not pass.


---

# Current implementation status and execution correction — 17 December 2026

The UX-00 through UX-07 target architecture and acceptance requirements in this master specification remain authoritative. Older statements in the historical implementation sections are not necessarily current; use the current-source execution audit and field checkpoint below for present implementation status.

## Current-source audit
- The active frontend has 47 React Router route declarations, 26 top-level navigation entries and 40 role metadata entries. Role links are permission-filtered through visiblePageKeys / hasPageAccess, and direct routes use RoleGuard. This is source coverage, not proof of the full role × route × action authorization matrix.
- Admin Control Center, People & Work / Person 360, PM Control Tower, PM Project 360, My Work, operational pages, partner portals and shared UX state primitives are present in the active source.
- Responsive CSS includes 1180, 900, 820, 760, 700, 640 and 560 px breakpoints. The mobile sidebar, visible focus rules, navigation semantics, role-aware menu and project picker are in place. Device/browser, screen-reader and comprehensive keyboard acceptance are still open.
- The active Field Capture implementation has advanced beyond the historical local-only prototype: current source includes principal/Project-scoped IndexedDB drafts and assignment cache, stale-cache disclosure, online assignment revalidation, authenticated evidence upload/checksum verification, idempotent server submission, durable receipt status and maker-checker review UI. This does not establish field/mobile operational readiness; the local browser store remains unencrypted and real device/offline-restart/weak-network tests are open.

## UX revisions shipped in the current source audit
- Removed false-zero presentation from Admin project progress/blocker summaries, Admin People & Work metrics, My Work queue metrics and PM portfolio metrics when the source is loading, failed, malformed or incomplete.
- PM progress bars are only exposed as progressbar controls when all required numeric quantity fields are present and verified; missing evidence is expressed as unknown, not a zero-width bar.
- Invalid freshness and Admin profile timestamps render as unavailable/em dash rather than Invalid Date.
- Mobile navigation is a semantic labelled nav landmark. The menu button exposes expanded state and controls, selecting a route closes the drawer, the Project selector has a screen-reader label, and the static topbar profile chevron was removed because it had no action.
- Single-draft Field Capture retry feedback now reports the latest persisted failure reason, not a stale pre-retry error object.
- Regression contracts were added/extended in Phase L, Phase N and Field Capture review UI contracts. See docs/ux/UX-REVISION_EXECUTION_AUDIT_2026-12-17.md for the source coverage and exact remaining P0/P1 gates.

## Current phase disposition
| UX phase | Disposition |
|---|---|
| UX-00 source inventory / role-navigation | Static source audit completed; dynamic role × route × action + API/RLS tests remain |
| UX-01 design foundation / shell | Core primitives and responsive shell implemented; full accessibility/device acceptance remains |
| UX-02 Admin Control Center | Core source implemented and truthful data states hardened; Admin workflow/API/source-freshness acceptance remains |
| UX-03 PM Project 360 | Core PM cockpit implemented; missing operational integrations and schedule baseline remain |
| UX-04 core operational workspaces | Broad source exists and Field Capture sync/review is implemented; mobile/offline/retry/device acceptance and stage integrations remain |
| UX-05 Compliance / Finance / Accounting | Source and permission contracts exist; complete task-based and maker-checker acceptance remains |
| UX-06 partner portals | Source and scoped identity/grant contracts exist; cross-partner/IDOR and role-based runtime acceptance remains |
| UX-07 reports / intelligence | Dashboard/report surfaces exist; source provenance, freshness and reproducible export acceptance remains |

**Release decision: PARTIAL, not UX-READY.** Do not mark UX-00–UX-07 complete solely because routes, components, CSS, source contracts or CI pass. UX readiness still requires evidence for the P0 release blockers defined in the current execution audit.


---

## UX-02 current-source route boundary update — 17 December 2026

The current static role × route source matrix is now generated and checked in `docs/UX/UX-02_ROLE_ROUTE_MATRIX_SOURCE_2026-12-17.md`. It covers the canonical 40-role catalogue and 31 authenticated RoleGuard routes (377 role-route allow combinations under an explicitly documented synthetic Project fixture). The executable regression is `src/ux/phase-s-role-route-matrix.test.ts`, registered in the root unit-test script.

Two menu/route mismatches were corrected:
- People & Work now has a dedicated `people-work` page key and is visible only to `platformAdmin === true`. Project Admin retains Project-scoped Access & Role but no longer sees a Platform Admin-only People & Work menu.
- Buyer, Supplier, External Provider and Funder-only role assignments no longer enter internal Port Network/Maritime routes from generic document/shipment view permissions alone. Explicitly assigned operational roles, including Shipping Agent and Terminal Representative, keep the routes needed for their assigned scope. Mixed-role users retain the route when they hold an active non-portal operational role.

These changes are **frontend route/navigation gates only**. No API permission, database grant or RLS policy was changed. Server/API/RLS checks remain authoritative.

Updated phase disposition:
- UX-00 static role × route inventory: COMPLETE for the current canonical catalogue and guarded route table.
- UX-02 static role/page visibility matrix and tested Platform Admin vs Project Admin boundary: COMPLETE in source.
- Dynamic browser role × route × action testing, object-scope negative tests and API/RLS verification: PARTIAL / OPEN. Do not mark UX-02 or overall UX release complete until those gates pass.


---

## Responsive acceptance checkpoint — 18 December 2026

At main HEAD `d9f4e3c0886a87e1351420f74009cba7e0d213a6`, the small-phone app header was corrected to wrap below 400 px, with bounded Project selector and truncated breadcrumb; mobile Back/Home/menu affordances preserve 44 px controls. PM Work Queue reason inputs/actions meet 44 px minimum touch sizing at tablet and mobile widths through 820 px.

Phase N regression tests cover both responsive conditions. Exact-head Unit Tests #5855 and Dependency Audit #4196 passed; backend/frontend typecheck, frontend production build and loopback Manual Trial browser acceptance passed. Browser acceptance covers synthetic role/portal/operational journeys only, not real identity or API/RLS authority.

Overall UX-00 static inventory is complete; UX-01 responsive app-shell slice and UX-02 static role-route visibility slice pass their source/automated gates. Overall UX-00–UX-07 release status remains **PARTIAL / NOT UX-READY** until live route/action UAT, API/RLS negatives, human accessibility walkthrough, field-device/offline acceptance and operational integration-source gates close. No Production deployment or database mutation was performed.


## Extended responsive workspace acceptance — 18 December 2026

At main source commit `c16caa5bdf0edb28287b3daf0f52daca8445a811`, the automated browser layout matrix was expanded to the Admin Control Center, People Directory/Person 360 and PM Project 360, in addition to Dashboard, Admin Work Overview and PM Work Queue. The expanded surfaces passed viewport and horizontal-overflow assertions at 320, 360, 375, 390, 414 and 768 px. PM stage-card measurement explicitly expands the Lifecycle & dependencies disclosure first.

Unit Tests #5863 and Dependency Audit Evidence #4204 passed at exact HEAD. Backend build/typecheck, Docker build, frontend typecheck/build, Manual Trial browser journey and private-storage checksum round-trip passed.

This closes only the automated responsive layout slice. It does not replace human keyboard/screen-reader review, device acceptance, live role/action UAT or API/RLS tests. Overall UX remains **PARTIAL / NOT UX-READY**; no Production deployment or database mutation was performed.


## Direct-route negative browser acceptance — 18 December 2026

At source commit `4fa8fbc2eb91c7222dee8b219fae85cbf4b149bc`, the Manual Trial browser suite directly navigates:
- Project Admin → `/people-work` (must be denied), then Project Admin → `/access` (must remain allowed);
- Buyer, Supplier and Funder → `/port-network` and `/maritime-operations` (both must be denied), followed by re-entry to the appropriate partner portal.

Unit Tests #5868 passed (145 test files); Dependency Audit #4209 passed. This is selected synthetic browser coverage and complements, but does not replace, the static 40-role × 31-route matrix. Full live role × action UAT and API/RLS object-scope negative tests remain open. Overall UX is still PARTIAL / NOT RELEASE-READY.

---

## Rev4.78 — Urgency-first, visual work cockpit (18 December 2026)

### Product decision
The dashboard is a work-control surface, not a report gallery or a mirror of database tables. Its first screen must answer: what needs attention now, why it matters, who owns the next step, and where the user can continue.

### Mandatory interaction model
- Role-aware icon-first launcher: concise icon + plain-language label; show only destinations authorized for the active role and selected Project.
- Urgency-first work cards: render only when the current authorized work queue contains genuinely urgent work. Hide the entire section when there is no urgency; do not fill empty space with generic notices or low-value reminders.
- Priority order: overdue/critical → blocked → high priority / due within 24 hours. Keep source order stable within equal priority. Do not infer urgency from missing dates or unknown states.
- Slider: horizontal snap cards with touch/trackpad scrolling, keyboard reachable links, readable reason and due date; never hide the only route to the full queue.
- Every card explains the reason for its urgency and links to the authoritative task workspace. Do not create shadow task data or client-side workflow mutations.
- Unknown, failed, loading, and empty data states are distinct. Failed or unknown queue data must not be represented as zero urgent tasks.
- Detailed metrics, role administration and readiness panels remain in the secondary “Detail dashboard” disclosure.

### Acceptance criteria
- No urgency data means the urgency panel is not rendered.
- Closed/completed/cancelled/rejected tasks never appear as urgent.
- Overdue/critical/blocked/high-priority/due-within-24-hours tasks rank deterministically.
- A task's card shows urgency reason, deadline when present, and a working route to My Work.
- Project scope and role visibility are preserved; no permission or API/RLS behavior is relaxed.
- Slider reflows on mobile and is operable by keyboard, touch and trackpad.
- Automated tests cover classification, ordering, suppression, and no false zero on source failure.


### Company-wide operating model — mandatory expansion

The same simple interaction grammar must work for every employee and external partner, while the visible work remains role- and assignment-specific.

1. **One personal work home.** The landing view answers “What is mine to do next?” and combines only work items the signed-in user is allowed to see. PM may have an authorized team view; individual contributors default to their own assignments. Multi-role users see a clear scope switch, not an unexplained union of permissions.
2. **Urgency is a filter, not a permanent dashboard section.** The urgent slider appears only when verified task facts meet a configured urgency rule. Otherwise it is absent. Normal work remains available in My Work, but does not compete for attention on the landing page.
3. **Every card has a reason.** A card must state the concrete trigger (overdue, blocked, critical priority, approaching due date, rejected/returned, or dependency affecting a milestone), the accountable owner, due date, and next permitted action. Never display a vague “attention required” without evidence.
4. **Progressive detail.** The top screen uses icons, concise labels, visual status and compact cards. Long explanations, audit history, raw fields, analytics and configuration stay in contextual detail drawers/pages. No horizontal scroll on the whole page; only the card rail itself may slide.
5. **One authoritative work item.** A task is created/updated in its domain workflow and appears in the user's work home by reference. Dashboard cards must not create shadow tasks, duplicate data entry or a second completion state.
6. **Action completion must reduce manual work.** Where the backend supports it, the card opens the exact record and permitted action, prefills known context, requests only missing evidence, validates once, and writes one authoritative result. Re-entering Project, supplier, lot, quantity or document data already present is prohibited unless reconfirmation is required for control purposes.
7. **Ownership and hand-off are explicit.** Each actionable item has one accountable next owner, an accepted/awaiting acknowledgement state where applicable, a due date or explicit no-deadline reason, and a traceable hand-off. Reassignment never silently changes authority.
8. **No noise.** Do not show zero-value KPI tiles, empty alerts, generic “all good” banners, repeated reminders, low-value activity feeds or readiness panels without a user decision. Successful/no-action states collapse to a quiet visual confirmation.
9. **Trust before polish.** Urgency is derived only from authoritative workflow fields and validated rules. Unknown date, missing owner, stale source, failed request or insufficient permission is not converted into a false red alert or a false zero. Source/freshness and simulation/production context remain visible where decision-relevant.
10. **Mobile is a work tool.** Field roles receive large tap targets, short forms, camera/evidence capture, offline draft/sync status and a clear retry/recovery path. Admin/PM retain desktop portfolio/control views without forcing field users through desktop tables.

### Company-wide priority contract

Initial deterministic order for the current task queue:
- P0: overdue or explicit critical/emergency priority.
- P1: blocked work that prevents the next valid hand-off.
- P2: high/important priority or due within 24 hours.
- Normal: available in the full work queue, omitted from the landing urgency rail.

The initial code only implements the subset supported by current task payload fields (overdue, critical, blocked, high/important, due within 24 hours). Milestone critical-path impact, dependency age, approval SLA, risk severity, customer impact and owner capacity require explicit backend facts and policy before they may affect ranking.

### Role journey acceptance

For each canonical role, acceptance must trace one real job from arrival → understand assignment → open authoritative record → perform permitted action → submit evidence → receive server result → see next owner/status. A role dashboard is not accepted merely because it renders a menu or KPI. Test representative journeys for Admin, PM, procurement, contract, site/production, quality/lab/HSE, warehouse, transport/driver/checker, port/shipping, compliance, finance/accounting, auditor, buyer, supplier, funder and document roles; then extend coverage to every active role code.

### Measures of simpler work

Measure before/after with task completion time, number of screens/navigation steps, repeated field entries, duplicate records, hand-off delay, overdue work age, failed submissions/retries and percentage of cards that lead to a completed authoritative action. Do not optimize for click reduction if it weakens review, evidence or maker-checker controls.

---

# FINAL COMPANY OPERATING MODEL & EXECUTION CONTRACT — Rev4.79
**Owner direction consolidated:** 19 December 2026  
**Applies to:** all UX phases, all canonical roles, internal employees and authorized external partners  
**Authority:** This addendum extends and operationalizes the existing UX blueprint and Rev4.78. It does not replace earlier domain requirements or authorize unapproved backend, database, security, production or deployment changes.

## 1. Product promise and non-negotiable outcome

**PKE — App for Simpler but Effective Work.**

PKE must reduce the total effort required to complete legitimate company work. It must not merely move paper forms, spreadsheets, messaging and manual follow-up into a more complicated interface.

A feature is not successful because a page exists, a dashboard renders, a task is stored, or CI passes. It is successful only when a real user can complete an authorized business outcome with less avoidable effort while preserving evidence, review, financial control, security and accountability.

Every implementation proposal must answer:
1. Which real business job is being simplified?
2. Which role performs it, in which Project or platform scope?
3. What is the current manual journey and measurable baseline?
4. Which steps, repeated entries, hand-offs or delays will disappear?
5. Which authoritative source supplies each required fact?
6. Which backend/API/workflow capability permits the action?
7. What happens on rejection, timeout, duplicate event, stale data, conflict or unavailable integration?
8. How will the outcome be tested end-to-end and measured after implementation?

Reject or defer a feature that adds administration without removing a more costly activity or satisfying a necessary control.

## 2. Stable product interaction grammar

The following grammar applies consistently, but is permission- and role-specific:

### 2.1 Home / personal work cockpit
- Home opens the user's relevant work context, not a generic KPI gallery.
- The top screen is visual and icon-first: clear icon, short Bahasa Indonesia label, concise state and direct access.
- Show only authorized, assigned or explicitly delegated work.
- A clear scope indicator distinguishes platform-wide, selected Project, team and personal views. Never union scopes implicitly for multi-role users.
- The user can reach Home and Back consistently. Back uses actual navigation history with a safe fallback to the relevant workspace; Home returns to the role-appropriate landing view.
- The main dashboard stays quiet when there is no actionable urgency. No empty urgency container, zero KPI tiles, decorative alerts or generic all-good banner.

### 2.2 Urgency card rail
- A horizontal snap slider is used only for verified urgent items; each card contains title, concrete reason, severity, accountable next owner, due date/SLA when defined, Project/object context and one next permitted action.
- Deterministic precedence: (1) overdue or explicit critical/emergency, (2) blocking dependency that prevents a valid hand-off, (3) high/important or due within 24 hours. Stable ordering within each tier.
- A lower tier may not hide a higher tier; deduplicate by authoritative work-item identity.
- Completed, resolved, cancelled, rejected-as-terminal or superseded items are excluded. Returned/rework items may appear only when an actionable next owner and valid action exist.
- Missing due date, owner, source freshness or workflow state must not be guessed. Show an explicit data-quality/ownership exception in the appropriate authorized queue, not fabricated urgency.
- Loading, permission denied, empty, unavailable and failed are distinct states. Unknown is never represented as zero.
- Cards deep-link to the authoritative record and permitted action. They do not create a second task or completion state.
- The rail is keyboard operable, touch/trackpad friendly, has visible focus, accessible names and reduced-motion behavior. It must not create page-wide horizontal overflow.
- Normal work remains available in My Work and does not occupy the urgency rail.

### 2.3 Icon-first navigation
- Use concise, familiar icons with plain labels and consistent grouping. Icons never replace accessible text labels.
- Show only destinations that the active identity, effective permission, assignment and Project scope authorize.
- Hide irrelevant destinations instead of presenting disabled clutter. When a user follows a deep link without permission, fail closed and show a safe explanation.
- Shared app shell patterns remain consistent; internal workspaces and external partner portals remain appropriately distinct.
- Do not duplicate a feature under multiple menu labels unless the two entry points have distinct, explained purposes.

### 2.4 Progressive disclosure and visual reporting
- Landing screens show decisions, active exceptions and immediate actions.
- Long text, full history, configuration, raw metadata, detailed analytics and rarely used controls belong in a contextual detail page/drawer/expander.
- Reports default to visual summaries (trend, distribution, progress, variance and exception). Each visual must expose definitions, units, period, source, freshness and drill-through.
- A report is hidden when it has no meaningful data or decision. Do not generate misleading empty charts or inferred totals.
- Users can reach source records from every material chart or KPI they are allowed to inspect.

## 3. Unified Work Orchestration — cross-module functional contract

Unified Work Orchestration is the product capability that connects domain events, work items, ownership, dependencies, approvals and evidence. It is not merely a visual inbox.

### 3.1 Authoritative event-to-action lifecycle
1. A source module commits a valid business event or state transition.
2. A deterministic, versioned rule evaluates whether an action is required.
3. The orchestration layer identifies an existing matching open action using a stable deduplication key.
4. If one exists, update its source facts/dependency rather than creating a duplicate. If none exists, create or reference the canonical work item through the approved domain contract.
5. Resolve the eligible next owner from explicit Project membership, role permission, assignment and policy. Never select a person only because their display role looks suitable.
6. Set SLA/due date only from an approved policy or source value. Explain when no deadline is defined.
7. Deliver the action to the recipient's authorized Work Center and notify only through configured channels.
8. Recipient acknowledges, acts, submits required evidence or requests clarification.
9. Required reviewer/maker-checker validates the result where policy requires it.
10. The source workflow commits the authoritative result and emits the next event/hand-off.
11. Audit trail records actor, rule/version, source object, before/after state, decision, owner, timestamps and outcome.

No action may be marked complete based solely on a frontend optimistic state. The server's authoritative response is required.

### 3.2 Required action contract
Every actionable item must expose, where applicable:
- immutable action/work-item identity and idempotency/deduplication key;
- event/source module, source record and Project scope;
- rule ID/version and concise human-readable reason;
- action type and allowed transition;
- current accountable owner, assignee and acknowledgement state;
- due date/SLA source or explicit no-deadline reason;
- prerequisites, dependency graph and blocker reason;
- evidence requirements and submitted evidence references;
- maker/checker/reviewer requirement;
- action status, retry/conflict state and last authoritative update;
- next owner and next expected event after completion.

A missing field that is essential to safe execution blocks automatic assignment or completion and routes to an authorized resolution queue.

### 3.3 Deduplication, retries and event safety
- At-least-once event delivery must not create duplicate business actions.
- Idempotency keys are scoped to source event, action rule/version and relevant object identity.
- Retries are safe and observable. A retry cannot repeat a financial or irreversible business mutation.
- Failed, delayed and dead-letter events are visible to authorized operators with source, attempt count, last error category and safe retry eligibility.
- Rule reprocessing is versioned and auditable; it cannot silently rewrite a completed historical outcome.
- Event ordering and stale event handling must be explicit. Older events cannot regress newer authoritative state.
- A duplicate action already completed remains linked to the source event but is not reopened without an approved new event or explicit authorized rework.

### 3.4 Ownership, reassignment and escalation
- Exactly one accountable next owner is required for an actionable hand-off; supporting collaborators may be many.
- Assignment eligibility is checked server-side against identity, active Project membership, permission and role scope.
- A hand-off records sender, recipient, reason, time and acknowledgement. Unacknowledged hand-offs remain visible to authorized senders/managers.
- Reassignment requires permission and reason; it cannot bypass maker-checker or erase prior accountability.
- Escalation uses configured SLA/policy. No invented timers, hidden auto-escalation or arbitrary owner-capacity ranking.
- If no eligible recipient exists, route to an authorized unassigned-work resolution queue and surface the exception to the responsible manager/Admin.

### 3.5 Dependencies and critical path
- Dependency links must identify predecessor, successor, dependency type, blocking state and source.
- Mark a task blocked only when an authoritative unresolved prerequisite prevents the next valid transition.
- Milestone impact may affect urgency only if the milestone baseline, dependency and impact calculation are backed by verified data and approved rule.
- Circular dependencies are rejected or surfaced as a configuration error.
- Users see what is blocking them, who can resolve it and the permitted escalation path.

### 3.6 Human control and sensitive workflows
- Finance, payment, contract commitment, identity/access, supplier/buyer master data, quality release, export declaration and other regulated/high-impact actions retain their existing authorization, approval and maker-checker requirements.
- AI may summarize, classify, draft or recommend, but cannot grant permission, approve its own proposal, fabricate evidence or execute irreversible actions without the required human authorization.
- If the workflow or policy is not implemented, show a truthful unavailable/pending state; do not simulate a successful hand-off.

## 4. One-time data entry and contextual action forms

- Use canonical records and foreign-key/source references rather than copying labels and facts into multiple modules.
- Prefill only from authorized, current and authoritative sources. Display provenance and allow correction through the proper master-data workflow.
- Ask only for missing information required for the current transition. Do not re-ask for Project, buyer, supplier, product, lot, quantity, unit, vessel, shipment or document data already bound to the source record.
- Reconfirmation is allowed when required by law, policy, safety, financial control or maker-checker evidence; explain why.
- Validate at the appropriate boundary and return field-level actionable errors. Do not discard successfully entered data after transient failure.
- Distinguish save draft, submit, approve, reject, release and finalize. Never collapse these into one ambiguous button.
- Preserve draft recovery, idempotent submission and authoritative success confirmation.
- Forms must not collect sensitive information that is not needed for the current transaction.

## 5. Role and workflow coverage — required deliverable

The canonical 40-role registry already referenced by the source audit is the starting point. Implementers must retrieve the current canonical role codes from source; do not hardcode a new or inferred list into this specification.

Create and maintain a requirement-to-source-to-test matrix with one row per active role and workflow:
- canonical role code and display label;
- internal/partner classification;
- platform or Project scope;
- route/workspace entry point;
- primary business responsibility;
- input facts and authoritative sources;
- actions and permitted state transitions;
- approval/evidence requirements;
- next owner and hand-off;
- API endpoints and authorization rule;
- RLS/object-scope boundary;
- positive and negative test IDs;
- browser journey and acceptance evidence;
- known dependency/blocker and status.

A role is not complete because it has a menu item or dashboard. Its representative golden journey must run end-to-end from assignment to server-confirmed outcome and next owner. Extend representative coverage to every active role code before release.

### Role family coverage
At minimum, explicitly trace:
- Platform Admin and Project Admin governance;
- PM orchestration and Project control;
- contract, buyer requirement and commercial coordination;
- procurement, supplier and supply planning;
- site/production, quality, laboratory and HSE;
- warehouse, inventory, stock movement and checker;
- transport, driver, dispatch and receiving;
- port, terminal, shipping agent, vessel and voyage;
- compliance, export documents and document control;
- finance, accounting, payment instruction and reconciliation;
- auditor and independent reviewer;
- buyer, supplier, funder and other external partner portals.

A role may perform several journeys; a shared journey may involve several roles. Test both sides of every critical hand-off.

## 6. Project 360 and Admin Control Center: operational acceptance

### Admin Control Center
- Admin can identify governance exceptions that genuinely require an Admin decision.
- User, identity, Project assignment, effective permission and expiry are visible in one contextual view, subject to scope.
- PM appointment/replacement is a traceable workflow with eligible candidate validation, effective date, confirmation, history and next-owner consequences.
- System health indicators have an actual source, last check and freshness; unknown is not healthy.
- No action bypasses permission, maker-checker or audit policies.

### PM Project 360
- Project identity/context and lifecycle are always explicit.
- Workstream summaries use real source data with units, provenance and freshness.
- Every exception has owner, reason, impact, permitted action and drill-through.
- Quantities reconcile by unit and state; unlike units or stock states are never added into an opaque total.
- The PM can see team hand-offs and unresolved acknowledgements within authorized team scope.
- Readiness is calculated only from explicit stage criteria; missing data is unknown, never implicitly complete or zero.

### Other roles and partner portals
- Individual contributors land on their own assigned work and relevant tools.
- External partners see their own scoped portal and records, not the internal navigation shell.
- Partner-to-partner and cross-Project data isolation is tested at UI, API and RLS layers.

## 7. Mobile and Field Capture operational contract

- Mobile supports the field user's actual journey: find assigned job, inspect context, capture evidence, save draft, submit, receive server receipt and see next owner.
- Offline drafts are durable across restart, bound to authenticated principal and Project, and cannot leak after identity or Project switch.
- Locally cached sensitive data must be encrypted or otherwise protected by an approved threat-modelled control before operational release; IndexedDB partitioning alone is not security.
- Sync is idempotent and observable: queued, uploading, synced, rejected, conflict and needs-review.
- A receipt is shown only after server acceptance. Local capture is never labelled submitted/approved.
- Retry does not duplicate records or financial/irreversible actions. Conflicts require explicit authorized resolution.
- Test real devices, weak/no network, restart, account switch, expired session, upload failure, checksum mismatch and server rejection.

## 8. Visual reporting and management control

- Build reports from operational source events/records, not manual parallel reporting forms.
- Each chart defines metric, numerator/denominator where relevant, unit, period, timezone, source, freshness and filter scope.
- Distinguish actual, forecast, estimate, simulation and stale data.
- Surface exceptions and trends that support a decision; suppress empty or non-actionable panels.
- Drill-through is permission-checked at the destination; chart visibility never grants record access.
- Exports must be reproducible and traceable to source snapshot/time and applied filters.
- Management sees exception and outcome trends; employees should not be forced to duplicate their operational work into a separate report.

## 9. AI assistance boundaries
- AI features are opt-in/approved and grounded in current authorized application data.
- AI outputs show sources/context and uncertainty; unknown facts remain unknown.
- AI can prepare summaries, draft reports, identify inconsistencies and recommend next actions.
- Human approval is required for sensitive decisions and irreversible business transactions.
- AI cannot expand a user's data scope, infer access from prompt text or use another Project's records.
- AI action execution must call the same permission-checked server workflow as a human action and preserve audit provenance.

## 10. Execution sequence and parallel work rules

The sequence below is mandatory. Work can run in parallel only when file ownership, API contracts, acceptance fixtures and integration boundaries are documented and non-overlapping.

| Phase | Priority | Deliverable | Exit gate |
|---|---|---|---|
| 0. Source & workflow truth | P0 | Requirement-to-source matrix for role × workflow × route × action × API × permission × RLS; current-state/manual journey baseline; inventory of open PR/branch deltas | Each critical journey mapped; unknowns explicitly recorded; no speculative implementation |
| 1. Work orchestration foundation | P0 | Event/action contract, deduplication and idempotency, ownership resolution, dependencies, hand-off/acknowledgement, audit and failure recovery | At least one complete cross-module golden workflow server-confirmed, duplicate-event safe and authorization-negative tested |
| 2. Home, navigation & urgency cockpit | P0 | Role-aware icon-first home, Back/Home, quiet state, urgent slider, authoritative My Work links | UX journeys pass desktop/mobile/keyboard; no false urgency/zero; every card leads to valid permitted action |
| 3. Admin & PM golden journeys | P0 | PM appointment/governance and Project 360 end-to-end workflows | Each step is server-backed, auditable, role-scoped and browser-verified |
| 4. All role journeys | P0 | Requirement-to-source-to-test coverage for every active canonical role and partner portal | Every active role has at least one accepted golden journey; all critical hand-offs pass on both sides |
| 5. Data reuse & contextual forms | P1 | Prefill, canonical references, minimal inputs, draft recovery and validation | Golden journeys contain no avoidable repeated data entry; control-required reconfirmation remains |
| 6. Field/mobile/offline | P1 | Device-ready capture, protected cache, reliable sync and receipt lifecycle | Real-device and weak/offline/restart/security tests pass |
| 7. Visual reporting & management | P1 | Source-derived visual management, provenance and reproducible export | Every key metric traces to source and no parallel manual report is required |
| 8. Independent acceptance & release | P0 gate | Full regression, accessibility, API/RLS, browser/device UAT and release dossier | All mandatory release gates below pass; owner approves release |

### Parallel implementation contract
- No new branch may be created for any reason. All repository work is performed directly on main.
- Before parallel work, the integration lead records exact file ownership, task boundaries, dependencies, APIs and test fixtures in the master implementation plan.
- Do not have multiple implementers edit the same file concurrently. Integrate sequentially on main, re-fetching the latest file before every update.
- Do not ask implementers to improve UX generally; assign one bounded deliverable with explicit source paths and acceptance tests.
- Each implementer must report changed files, commit SHA, tests run, exact test results, unresolved gaps and proof links. Done without evidence is rejected.
- The master implementation plan remains the single execution/status ledger. This specification is the UX product contract; do not create a competing phase/status ledger here.
- Update both documents when a product contract changes: this UX spec for design/behavior, master plan for execution/status/evidence.

## 11. Independent acceptance gates — no CI-only sign-off

### Product and usability
- Representative users from Admin, PM, operational, field and partner roles complete scripted journeys without coaching on the normal path.
- Task completion time, screens/steps, repeated entries, hand-off delay, errors and retries are measured against the Phase 0 baseline.
- Target: at least 95% success across validated routine golden journeys; at least 30% fewer navigation steps on selected journeys; zero avoidable repeated entry in golden journeys.
- No loss of mandatory approval, evidence, audit or maker-checker controls to reduce clicks.

### Functional and orchestration
- Source event produces one canonical action; repeated event/retry produces no duplicate.
- Correct eligible next owner receives it; ineligible user cannot accept/act.
- Blocker/dependency is accurate; completion updates source workflow and creates the correct next hand-off.
- Server response, rejection, timeout and retry are reflected truthfully in UI.
- No orphaned actionable item without an owner or an explicit authorized-resolution route.

### Security and data integrity
- Every sensitive action is tested by positive and negative cases at API and RLS/object-scope layers.
- Cross-Project, cross-partner, direct-object-ID, stale-session and revoked-membership access are denied.
- UI hiding is never counted as security proof.
- No production data changes or migrations without explicit owner approval and separate release evidence.

### Accessibility and device
- Human keyboard-only walkthrough for all critical routes, logical focus order, visible focus, no keyboard traps.
- Screen-reader review of navigation, slider, forms, status, errors and server receipts.
- Contrast verified across design tokens and real components; high contrast and magnification tested.
- Real-device viewport, touch target, orientation, weak network and offline restart accepted.
- Respect reduced motion and accessible names; icons have text alternatives.

### Release dossier
Before UX may be marked READY, attach:
1. Exact main HEAD SHA and clean working-tree/source snapshot.
2. Master plan phase status and requirement-to-source-to-test matrix.
3. Exact-head Unit Tests and Dependency Audit results.
4. Backend/frontend build and typecheck results.
5. Browser acceptance by role and workflow.
6. API/RLS positive and negative test evidence.
7. Human accessibility and real-device/offline reports.
8. Operational usability before/after measurements.
9. Open risks, waivers and their authorized owners.
10. Explicit Product Owner release approval.

## 12. Current execution status — 19 December 2026

This section records verified repository facts at the time of this update, not a claim that the UX is finished.

- Repository default branch is main; user direction is NO NEW BRANCHES under any circumstances. Historical non-main branches and open PRs are cleanup/reconciliation work only; do not treat them as approved development lanes.
- The latest repository audit observed main at 4ac18abc2960435e66ca16b610672da7092259e3 at audit time. Re-fetch main before implementation because HEAD may advance.
- At that observed HEAD, Unit Tests run #6003 and Dependency Audit Evidence run #4344 completed successfully. The Unit Tests job included backend build/API typecheck, Docker production build, frontend typecheck/build, loopback Manual Trial browser acceptance and storage checksum round-trip. These results do not prove every live role/action workflow, human accessibility, real-device offline acceptance or production API/RLS acceptance.
- The earlier Rev4.78 task urgency feature was described as present in repository history; this document update does not independently re-certify its current source behavior.
- Earlier branch comparison observed two historical UX branches diverged from main (urgency branch: 13 commits ahead / 19 behind; blueprint branch: 5 ahead / 19 behind), and PR #30 remained open. Do not merge blindly. Compare every unique commit/file with main and preserve only still-required, tested changes. Close obsolete PR and remove obsolete branches only after proving no unique work is lost. Do not create a new branch to do this.
- Overall UX disposition remains PARTIAL / NOT UX-READY. No Production database, Auth, RLS, business transaction or deployment action is authorized by this specification.

## 13. Mandatory LLM implementation assignment

You are the PKE implementation engineer, not the product owner. Execute the approved product contract above and the existing detailed UX-00–UX-07 requirements.

### First assignment: Phase 0 — audit and executable plan
1. Read this entire specification and PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md.
2. Re-fetch current main HEAD; do not create a branch.
3. Audit source routes/components, canonical role registry, permission helpers, backend route registry, API middleware, DB/RLS policies, Work Item/task engine, source-domain events, notifications, evidence and Field Capture.
4. Build/update the requirement-to-source-to-test matrix. Include exact file paths, function/route names, API method/path, permission key, Project/object scope, existing tests and missing tests.
5. Map at least one end-to-end golden journey for every active role; identify the cross-role hand-off and server-confirmed result.
6. Trace manual baseline and proposed simplification for each golden journey. Quantify only where measurements exist; label estimates as estimates.
7. Produce a gap register classified as existing and proven; existing but unverified; partial; missing API; missing workflow/schema; external dependency; or owner approval required.
8. Identify the smallest safe implementation slices, their file ownership, dependencies and exact acceptance criteria. Do not code before the audit and integration boundaries are reviewed against this contract.
9. Update the master implementation plan with status, owners, evidence, blockers and the next bounded implementation assignment.

### Subsequent implementation rules
- Work directly on main only. Never create a branch, worktree branch, PR-based development lane or alternate branch for parallel work.
- Implement bounded slices sequentially where shared files overlap; use parallelism only for disjoint files and documented interfaces.
- Prefer existing APIs and schema. Any missing API/schema/migration is a recorded blocker requiring owner approval before production-affecting changes.
- Run focused tests after each slice, then exact-head full CI. Do not report a pass from a stale commit.
- The integration lead validates each deliverable against its requirements and asks for correction when source/test evidence is insufficient.
- Continue through the approved phases; do not stop after writing an audit report. After Phase 0, proceed to the highest-priority safe P0 implementation slice while preserving all gates.
- Never merge blindly, force-push, delete branches or change repository protection settings without explicit owner approval. The no-new-branch rule does not itself authorize destructive cleanup.
- No Production DB/Auth/RLS/transaction/deployment changes without explicit owner authorization.

## 14. Change control and precedence

- This specification defines UX behavior and product acceptance.
- PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md defines execution status, owners, commit evidence, blockers and release tracking.
- Existing backend contracts, security policy, finance semantics and owner-approved business rules take precedence over visual convenience.
- Where the spec conflicts with a live API/schema/policy, do not invent behavior. Record the mismatch and request a bounded decision.
- Any proposed change to this product contract must include rationale, affected roles/workflows, security impact, acceptance impact and explicit Product Owner approval.
- Historical progress notes remain historical evidence; they must not be copied forward as current status without re-verification.


---

## 15. Implementation continuation log — 19 December 2026 (main)

This is an implementation/evidence log under Rev4.79; it does not change the product contract or mark UX readiness.

### 15.1 Completed bounded UX slice: urgency card → exact work item
- Dashboard urgency cards previously linked every item to the generic `/my-work` route. This lost the identity of the item that caused the alert and forced the user to search the queue again.
- The card now links to `/my-work#work-item-{id}` when a stable work-item ID is available; the generic queue remains the fallback only when an ID is absent.
- `MyWorkPage` now gives each task card a stable DOM anchor and scrolls to the requested item after the authorized queue has loaded. The route still obtains the work item from the existing Project-scoped API; the URL fragment does not grant access or bypass the server.
- The shared Card component accepts an optional DOM id. No new endpoint, permission, schema, migration or business transition was introduced.
- Contract test `src/ux/phase-u-work-urgency.test.ts` now checks the per-item URL, task anchor and scroll behavior in addition to urgency classification and source-failure suppression.
- Implementation commits on `main`: `957d03bac12c5fbd324770119d992be2e213548e` (My Work anchor/scroll), `02a4853a71e0e4f87bcfaf03c41bf74d9274acfe` (dashboard item-specific link), `1d1403e3780c03c3e59af39d7f13f1c809d62874` (contract test).
- At the last exact-head check, Unit Tests #6008 and Dependency Audit Evidence #4349 were both **in progress** for `1d1403e3780c03c3e59af39d7f13f1c809d62874`. Do not report this slice's CI as passed until both conclude successfully. The immediately preceding baseline at commit `2fe4ad83fbd49f5c9285d353f0dfc72525f32fd5` had Unit Tests #6005 and Dependency Audit #4346 **PASS**.

### 15.2 Phase 0 source findings — evidence-based, not readiness claims
- Canonical role template source exists at `src/role-catalogue.ts`. It defines role code, label, domain, platform/Project scope, internal/external classification, assignment mode, permission codes, restrictions and legacy aliases. It explicitly states that the catalogue itself does not grant access. The requirement-to-source matrix for every active role and workflow is still incomplete.
- The existing Project Work Item API and UI are present in `src/index.ts` and `frontend/src/App.tsx`. The UI supports PM creation, role/user assignment, acknowledgement, start, block, submit, PM resolution, close, reopen, escalation, comments and append-only event history. The existing contract test `src/project-work-items.contract.test.ts` checks forced RLS, PM-only governance permissions, active role/assignee visibility, server-side assignment validation and state transitions.
- The existing P1 domain engine at `src/p1-workflow-engine.ts` defines typed business record types, states, transition rules and validations. This is a domain workflow foundation; it is not evidence by itself that every source-domain event automatically creates/deduplicates a canonical work item and resolves the next eligible owner.
- Field Capture has a substantial server-side foundation: authenticated Project-scoped endpoints, assigned-work validation, upload proxy, checksum verification, idempotent local-capture submission, server receipt and maker-checker review are covered by `src/field-capture-api.contract.test.ts` and the Migration 115–117 contract suite. The browser's local draft/assignment cache remains IndexedDB-based; encryption/protection and real-device/offline threat-model acceptance remain open release gates.
- The Admin Control Center and PM Project 360 components exist, but existence and static contracts do not prove the full appointment/governance or PM operational golden journey under live authorization and server state.

### 15.3 Current disposition and next bounded work
- Completed in this continuation: per-item urgency navigation and its contract coverage, pending exact-head CI result.
- Phase 0: **PARTIAL**. Next produce the complete matrix from canonical role code → page/route → action → API method/path → permission → Project/object scope → RLS boundary → positive/negative test → browser evidence. Include source and test file names, not just module labels.
- Next P0 implementation: select one low-risk cross-module golden journey that already has source APIs and permissions; trace its source event, work item identity, owner eligibility, acknowledgement, evidence/review, authoritative state transition and next hand-off. Add missing idempotency/event linkage only after proving it is absent in current code and without Production schema changes unless separately approved.
- Do not begin a broad new orchestration framework or migration based only on this audit. Reuse the existing Work Item and P1 workflow foundations where contracts permit.
- Continue with the Field Capture cache threat model and live sync acceptance as a separate bounded P1 task. No Production DB/Auth/RLS/business transaction/deployment change was made in this increment.
- Overall UX remains **PARTIAL / NOT UX-READY**.


---

## 16. CI dan rekonsiliasi repository — 19 Desember 2026 (verifikasi lanjutan)

### 16.1 Exact-head CI — hasil final
- Commit yang diperiksa: `47b4acfb1959858dcd2e7c042810eaca2032c887`.
- Unit Tests workflow run `50434355440`: completed / success; job `unit`: completed / success.
- Dependency Audit Evidence workflow run `50434355500`: completed / success; job `audit`: completed / success.
- Ini mengonfirmasi kedua workflow pada commit tersebut PASS. Ini bukan bukti UX-READY, live browser UAT, full API/RLS matrix, device/offline acceptance, atau Production readiness.

### 16.2 Current-main source inventory — batas cakupan yang terverifikasi
- `src/role-catalogue.ts` memuat 40 canonical role codes.
- `src/ux/phase-s-role-route-matrix.test.ts` memuat 31 route paths.
- `frontend/src/role-permissions.ts` memiliki page-level permission requirements dan active Project membership/role checks.
- Test yang ada mencakup sebagian positive/negative role-to-page cases dan route matrix. Hal tersebut belum setara dengan 40 role × setiap action × API method/path × permission × Project/object scope × RLS × positive/negative server test × browser golden journey.
- Karena itu Phase 0 tetap PARTIAL. Jangan menyatakan semua 40 role telah lulus end-to-end.

### 16.3 Legacy PR/branch reconciliation — no blind merge/delete
- PR #31 (`ux/final-operating-model-blueprint-20261218`) terverifikasi CLOSED / MERGED; merge commit `0b39485533537dcff034df0a5254eac603cac003`. Blueprint sudah menjadi baseline dokumentasi; PR tidak perlu dibuka kembali.
- PR #30 (`ux/urgency-first-work-dashboard-20261218`) masih OPEN / DRAFT / mergeable=false. Perbandingan current `main...branch` menunjukkan branch diverged: 13 commits ahead dan 26 behind; changed-file set mencakup master plan, UX spec, dashboard TS/CSS, urgency helper, package.json dan test. Implementasi deep-link item yang diperlukan sudah diterapkan secara langsung di main pada increment sebelumnya, tetapi keseluruhan delta branch belum dianggap aman untuk merge atau delete hanya berdasarkan hitungan commit.
- Branch search saat verifikasi menemukan `main` serta dua branch historis UX tersebut. Tidak ada branch baru yang dibuat pada increment ini. Pertahankan branch historis sampai seluruh delta yang unik direkonsiliasi dan artefak yang perlu dipertahankan diamankan; jangan merge PR #30 secara buta.

### 16.4 Current disposition
- Exact-head Unit Tests and Dependency Audit: PASS pada SHA yang disebut di atas.
- UX urgency deep-link slice: implemented on main; CI baseline on prior main commit passed, and the subsequent exact-head CI above is green.
- Phase 0 role/API/permission/RLS traceability: PARTIAL.
- Overall UX: PARTIAL / NOT UX-READY. No Production DB/Auth/RLS/business transaction/deployment changes were made.
- Next work: trace one golden cross-module workflow from authoritative source event through deduplicated work identity, eligible owner, acknowledgement, evidence/review, source-state transition and next hand-off; then close the missing requirement-to-source/test rows with evidence. Keep all edits on main and update this single source document.


### 16.5 Golden-journey source trace — Project Work Item (static source inspection)
- **Entry / list:** `GET /api/v1/projects/:projectId/work-items` requires authenticated request context; it filters by Project and either `project.tasks.view` or the caller's active role/assignment. Response carries scope and `dataFreshness`.
- **Creation:** `POST /api/v1/projects/:projectId/work-items` requires `project.tasks.create`, validates active Project role and eligible active assignee, inserts the canonical work item, appends a `created` event and creates assignment notifications. If a `dedupeKey` is supplied, unique conflict returns `WORK_ITEM_DUPLICATE`; the key is currently optional, so generic PM-created work items without it are not guaranteed idempotent.
- **Owner actions:** `PATCH /api/v1/projects/:projectId/work-items/:id` enforces role/assignee or PM permissions for acknowledge, start, block, submit, resolve, close, reopen, escalate, comment and cancel; it validates transition preconditions, updates state, appends an event and emits notifications for selected hand-offs.
- **Atomicity / RLS:** the API's `/api/v1` middleware checks the authenticated principal, checks out a PostgreSQL client, starts a request-scoped transaction, sets `app.current_user_id` and `app.current_role`, binds `req.db` to that client, then commits successful responses or rolls back error/disconnect responses. Thus state update, event insert and notification insert in the same request are covered by the request transaction. This corrects any interpretation that these operations are separate autocommit writes.
- **Evidence:** `src/index.ts` (RLS transaction middleware and work-item GET/POST/PATCH routes); `src/project-work-items.contract.test.ts` (forced RLS, PM-only governance, active role/assignee checks, transitions, notification linkage); `frontend/src/App.tsx` (My Work owner/PM controls and event history); `frontend/src/RoleDashboardPage.tsx` (urgency card to exact work item).
- **What is not proven:** the current evidence proves the manually governed Work Item lifecycle, not automatic creation of one deduplicated canonical Work Item from every domain event, nor automatic selection/acceptance of the next owner across all P1 source types. `src/p1-workflow-engine.ts` defines domain record types and transitions, but it does not by itself prove event-to-work orchestration. Field Capture has a separate idempotent submission path; that does not establish universal cross-module orchestration.
- **Disposition:** existing PM→assignee→acknowledge→start/block→submit→PM resolve→close is a source-backed golden-journey candidate. Before marking it accepted, add/execute request-level tests proving the transaction rollback behavior, dedupe conflict behavior, notification recipient isolation, and role/Project negative cases against an isolated test pool. Separately map the first real domain source event to this canonical work item; do not invent that integration or introduce schema changes without explicit approval.


---

## UX continuation checkpoint — real Work Item API golden journey added (19 December 2026)

**Implementation commit:** `2a58ccdb0b92f6e38243e0adcf2f0fabb3bc4488`  
**Contract-test commit:** `31cd91d7743b23e5655d1b1d17fdccbe3813dd58`

### Added acceptance coverage
- `src/integration/acceptance-api-smoke.test.ts` now contains a real HTTP/API acceptance case for the PM → assigned Field Manager → PM review lifecycle using the isolated `pke_acceptance` database runner.
- The case activates the Project roles, creates synthetic assigned users, creates a canonical Work Item through the PM API, verifies duplicate `dedupeKey` rejection (409), verifies wrong-role acknowledgement is denied (403), then exercises acknowledge → start → submit → resolve → close.
- It reads the event history through the API and verifies notifications are restricted to the assigned user and PM.
- `src/project-work-items.contract.test.ts` pins the presence and critical assertions of this real-API test so the normal offline test suite guards against accidental removal.
- No Production database, schema, Auth, RLS, business transaction or deployment was changed.

### Validation boundary
- The exact implementation head at this checkpoint is `31cd91d7743b23e5655d1b1d17fdccbe3813dd58`.
- Unit Tests run `50435713129` and Dependency Audit Evidence run `50435713125` were queued/in progress at the time of this documentation update. Their final outcomes must be recorded only after rechecking.
- The real-API case is gated by `scripts/test-db/run-acceptance.mjs` and requires the approved isolated `pke_acceptance` credentials. It has **not** been executed against that database in this increment. CI syntax/static-contract success is not a substitute for this runtime evidence.
- This slice proves a manually created Work Item lifecycle candidate only. It does not prove automatic domain-event ingestion, universal next-owner resolution, or rollback-isolated handler execution.
- Existing Phase 0 role/API/RLS matrix, mobile/offline acceptance and Admin/PM browser journeys remain incomplete. Overall UX remains **PARTIAL / NOT UX-READY**.

### Repository reconciliation correction
- PR #30 is **CLOSED / NOT MERGED** (updated 19 December 2026); its historical branch remains present. PR #31 is **CLOSED / MERGED**.
- The branch inventory still contains `main` plus the two historical UX branches. No new branch was created and no historical branch was deleted.
- Earlier sections that recorded PR #30 as OPEN are historical checkpoints; this later checkpoint is the current disposition.


---

## Evidence correction — Migration 066 P1 → Work Item synchronization (19 December 2026)

A deeper source check found an existing P1 synchronization trigger that must be included in the golden-journey trace. This supersedes any earlier wording that could be read as saying no P1 source-event integration exists.

- Source: `migrations/066_p1_work_item_sync_and_kpi_scope.sql`; contract: `src/migration-066-p1-work-item-sync.contract.test.ts`.
- Migration 066 creates `p1_sync_project_work_item()` and trigger `p1_domain_record_work_item_sync` on `public.p1_domain_records` after INSERT or relevant UPDATE.
- One Work Item per source record is maintained using `dedupe_key='p1-domain:'||NEW.id`; source-version events use unique `source_event_key='p1:'||NEW.id||':'||NEW.version`.
- The trigger maps source status/type/priority to Work Item fields and records created/reassigned/status events. Assignment notifications are emitted on source INSERT or assignment change.
- Owner selection is **not automatic**: `NEW.owner_role_code` and `NEW.assignee_user_id` must already be present. A SECURITY DEFINER helper validates an active Project role assignment and active user; missing/invalid assignment aborts the source transaction.
- Migration header explicitly states **UAT ONLY**. `src/migration-066-p1-work-item-sync.contract.test.ts` verifies the applied SHA pin and that Migration 066 is absent from the Production migration manifest (applied_count 52). Do not describe this as Production-enabled.
- The manual Work Item API lifecycle acceptance added in this increment is separate from the Migration 066 trigger path; it does not yet exercise P1 source INSERT/UPDATE → trigger → Work Item/event/notification end-to-end.

### Corrected gap statement
P1-to-Work-Item synchronization exists as a UAT-only database trigger for `p1_domain_records`; it is not a universal integration across every operational source table, is not evidenced as active in Production, and does not autonomously resolve the next owner. Next acceptance must exercise the trigger against the isolated UAT/acceptance database and verify source/task/event atomicity, duplicate-version behavior, owner validation, status mapping and notification recipient rules. No Production migration or deployment is authorized.


---

## Runtime verification correction — Migration 066 not present in inspected UAT branch (19 December 2026)

The prior checkpoint accurately described the repository migration script, but its phrase “UAT-applied” must not be treated as independently verified runtime state.

Read-only Neon inspection of project `purple-base-63944903`, branch `br-silent-shadow-b3oyv0t0` (`pke-persistent-auth-uat-20261208`) found:
- In database `neondb`: `public.p1_domain_records`, `public.p1_sync_project_work_item()` and trigger `p1_domain_record_work_item_sync` were absent; no Migration 066 row was returned from `public.migration_history`.
- In database `pke_acceptance`: the same P1 table/function/trigger were absent; `public.migration_history` contained no rows.
- Both checks were SELECT-only. No DDL/DML, branch creation or Production action occurred.

**Current evidence status:** Migration 066 exists in the repository and has a contract test describing its UAT-only SHA pin, but its runtime installation was **not verified in the accessible UAT/acceptance branch**. Do not claim the P1 sync trigger is active there until the intended UAT database/branch is identified and independently inspected. The acceptance runner's current `pke_acceptance` database cannot execute a P1 trigger test while its P1 table/function are absent.

Next: reconcile the intended UAT target and its migration ledger without creating branches or applying schema changes. Only after the correct UAT target is confirmed should the trigger's INSERT/UPDATE, source-version dedupe, status mapping, active-owner validation and notification behavior be executed as acceptance.


---

## Final validation checkpoint — Work Item acceptance code and current repository state (19 December 2026)

- Implementation code head: `31cd91d7743b23e5655d1b1d17fdccbe3813dd58`.
- Unit Tests run `50435713129` (#6016): completed **SUCCESS**.
- Dependency Audit Evidence run `50435713125` (#4357): completed **SUCCESS**.
- A subsequent documentation-only checkpoint at `abd825b3b9c82d56146a8eb7aa094b3300943233` also completed Unit Tests run `50435770202` (#6018) with **SUCCESS**. Later commits `e432ca1f...` and `6a5ca9f8...` / `53a8375d...` and `76050c9c...` only amend the UX/master documentation; no application code changed after the validated implementation head.
- The new real-API lifecycle case remains **written but not executed** against `pke_acceptance`; CI verifies its source contract and the offline suite, not its live database/API behavior.
- Migration 066's trigger is present in the repository as UAT-only SQL, but the accessible UAT/acceptance branch inspection did not find its table/function/trigger/ledger row. Runtime installation remains **NOT VERIFIED**.
- PR #30 CLOSED / NOT MERGED; PR #31 CLOSED / MERGED. Branches remaining: `main` and two historical UX branches. No branch created or deleted.
- Overall UX remains **PARTIAL / NOT UX-READY**; Phase 0 traceability, isolated real API acceptance, P1 trigger runtime acceptance, full role journeys and Field Capture device/offline evidence remain open.


---

## Canonical branch / production checkpoint (19 December 2026)

### Git
- Repository default branch is `main`; there is exactly one branch named `main`.
- Branch inventory: `main`, `ux/final-operating-model-blueprint-20261218`, `ux/urgency-first-work-dashboard-20261218`.
- No open PRs. The two UX refs are historical, diverged from main and not production branches. Their unique deltas were reviewed: final-operating-model branch contains only an old Master Plan delta; urgency branch contains old dashboard/urgency work and older docs/package/test deltas. The current main already has the relevant dashboard deep-link refinement and current governing docs.
- No branch was created. The available GitHub connection supports branch listing/comparison and ref updates, but does not expose a branch-delete operation; therefore historical refs are not falsely reported as deleted.

### Neon Production
- Neon project `purple-base-63944903` has exactly one branch marked both `primary=true` and `default=true`: `production` (`br-damp-shape-b3xlh4nr`), state READY.
- No second branch is named or marked Production/primary/default.
- Four non-production branches remain for UAT and recovery; they are not alternate Production primaries. Their data/endpoints are retained pending explicit target-by-target cleanup authorization. Production branch was not modified.
- There are read-write compute endpoints on retained recovery/UAT branches; this does not make them Production primaries. Treat them as non-production only.

### CI
- On canonical Git HEAD `22c19325a5d2bfbdc2dbd9de942b211c984a6655`: Unit Tests run `50436165160` SUCCESS; Dependency Audit Evidence run `50436165133` SUCCESS.


---

## Repository / Production reconciliation after manual branch cleanup (19 December 2026)

- The user manually deleted the two historical UX refs. Fresh GitHub branch inventory (including the next search page) now contains exactly one branch: `main`, which remains the default branch. No additional branch was created by this work.
- Neon project `purple-base-63944903` has exactly one primary/default Production branch: `production` / `br-damp-shape-b3xlh4nr`, READY. Six Neon branches remain in total: the Production branch and five non-production UAT/recovery branches (three READY, two ARCHIVED). None of the latter is an alternate Production primary/default. No Neon branch or Production resource was changed.
- Current main HEAD at the start of this checkpoint: `5a6f92f90baf3bdec8cdb5430f085e1883e99376`. Unit Tests #6026 (`50436720058`) and Dependency Audit #4367 (`50436720044`) both completed SUCCESS on push for that SHA.
- Read-only acceptance preflight on the existing UAT branch `pke-persistent-auth-uat-20261208` / `br-silent-shadow-b3oyv0t0`, database `pke_acceptance`, confirms the direct Work Item test's schema prerequisites: 185 public tables, 553 RLS policies, 182 public functions; Work Item/event tables and SD-176 fixture are present; the runner's runtime-role identity/privilege checks match the configured least-privilege role. The runner's required approved runtime and owner TLS URLs are not available to this inspection, so the real HTTP/API acceptance remains NOT EXECUTED (not PASS).
- Migration 066 remains a separate open UAT issue: no P1 source table, sync function, trigger, or migration ledger row was found on the accessible UAT branch. Do not infer trigger readiness from the direct Work Item API test.
- UX status remains PARTIAL / NOT UX-READY until the outstanding role journeys, acceptance runtime, and Field Capture device/offline evidence are closed. Production DB/Auth/RLS/schema/business transactions and deployment were untouched.


---

## CI completion and acceptance boundary update (19 December 2026)

### Latest CI
- On `main` commit `e3807e63e3c6073e1d81d09e7b58ada084020300`, Unit Tests #6028 (run `50438805267`) and Dependency Audit Evidence #4369 (run `50438805309`) both completed **SUCCESS**.
- Unit Tests includes successful backend/API build and typecheck, Docker build, frontend typecheck/build, loopback Manual Trial browser acceptance, and Neon private object storage PUT/HEAD/GET checksum round-trip.
- These checks do not replace the isolated database-backed real API acceptance or P1 trigger acceptance.

### Runtime acceptance boundary
- The real API acceptance workflow `.github/workflows/pke-acceptance-database.yml` is manual-only (`workflow_dispatch`) and requires `confirm_acceptance_database=true`. It provisions schema/fixtures and runs the actual API/RLS suite. It was not dispatched in this checkpoint; the real API lifecycle remains **NOT EXECUTED**.
- Read-only inspection shows the current `pke_acceptance` schema includes Work Item tables but lacks `p1_domain_records` and the Migration 066 sync function/trigger.
- Root cause: the acceptance provisioner restores a schema-only Production dump, while P1 migrations 058–065 are UAT-first and intentionally excluded from the Production manifest. Migration 066 depends on the schema those earlier migrations create. Thus the acceptance database is currently suitable for the direct Work Item API test after its manual provisioning workflow, but not for P1 trigger acceptance.
- No migration, DDL/DML, branch, Auth, RLS, Production data or deployment change was performed. The Neon checks were SELECT-only.

### UX acceptance status
- CI is green, but overall UX/product acceptance remains **PARTIAL / NOT UX-READY** until the manual database-backed API run, approved UAT P1 trigger run, remaining role journeys, and Field Capture device/offline evidence are closed.
- Next: obtain explicit approval to dispatch the isolated acceptance workflow; separately identify/approve the correct UAT target and sequence for migrations 058–066. Do not create branches or touch Production to bypass these gates.


---

## Owner approval and dispatch capability checkpoint (19 December 2026)

- Owner explicitly approved the isolated pke-acceptance-database.yml workflow dispatch ("ya"). Approval is scoped only to the existing UAT pke_acceptance workflow; it does not authorize Production changes or P1 migrations.
- The connected GitHub capability supports workflow-run/job reads but has no workflow-dispatch operation. A lookup for workflow_dispatch runs on the previous main HEAD returned none. The real API acceptance is therefore APPROVED BUT NOT DISPATCHED, not PASS.
- Owner action required to start the workflow on main with confirm_acceptance_database=true: https://github.com/koenbroto25/PKE-Export-Platform/actions/workflows/pke-acceptance-database.yml
- On the previous HEAD 95ddc530be2393725e6ffdf803ebeab3867d318d, Unit Tests #6030 and Dependency Audit Evidence #4371 both completed SUCCESS. These do not substitute for database-backed acceptance.
- Repository default branch remains main. No branch, Neon resource, Production DB/schema/Auth/RLS/data, or deployment was changed. Overall UX remains PARTIAL / NOT UX-READY pending runtime acceptance, P1 target/migration resolution, remaining role journeys, and Field Capture device/offline evidence.


---

## Isolated API acceptance run 216 — endpoint guard blocked provisioning (19 December 2026)

- GitHub Actions run `50441094902` on `main` / `d4a0547ea664a1a7347586b21f7725e85f2fe8a1` completed **FAILURE** at schema-only acceptance provisioning.
- The exact blocker was `PKE_ACCEPTANCE_SOURCE_DATABASE_URL must use the approved existing UAT branch endpoint.` The script's host pin rejected the configured source secret. Harness syntax and its seven local fixture/dump-filter tests passed.
- Migrations 126–131 and 142–143 plus real API/RLS acceptance were skipped. Do not describe this as an API test failure or success; API acceptance remains NOT EXECUTED.
- Keep endpoint pinning/fail-closed behavior. Correct the GitHub secret out-of-band only after verifying the source and target are on the approved existing UAT branch `br-silent-shadow-b3oyv0t0`, with the expected database names, owner/runtime roles and TLS. Do not expose credentials, weaken the guard, touch Production or create Neon branches.
- The connected GitHub capability cannot inspect/update Actions secret values. Rerun the manual workflow after correcting the mismatched secret. Overall UX remains PARTIAL / NOT UX-READY.


---

## UX audit clarification — Phase 0 baseline and UAT boundaries (19 December 2026)

This section clarifies the UX acceptance boundary after inspection of the current `main` source. Execution status and next actions remain governed exclusively by `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md`.

### What the current source proves

- The active React shell declares 31 guarded authenticated routes.
- The executable static role-route matrix covers the canonical 40-role catalogue and tests route parity, permission-loading/error fail-closed behavior, selected Project membership conditions, and selected portal/direct-route boundaries.
- The role dashboard provides persona-specific focus, outputs and navigation links. Those descriptions also disclose incomplete workflow acceptance for several operational roles.
- Platform Admin People & Work is separated from Project Admin Access & Role in the frontend route-visibility rules.
- The Work Item source contains permission/state-gated lifecycle UI and source-contract tests. A separately gated real-API acceptance case exists for the PM-to-assignee lifecycle, but its presence in source is not proof that the database-backed test ran.
- Field Capture is wired into the active frontend and has a server-backed capture/review implementation. Device, offline/restart, weak-network, cache privacy and cross-role operational acceptance remain open.

### What the current source does not prove

- A 40-role × 31-route static matrix does not prove that every button or consequential action is authorized correctly.
- A route guard does not prove server/API/RLS isolation.
- A role dashboard link does not prove that the linked end-to-end task can be completed.
- Unit, contract, build, loopback simulation or CI success does not prove live-user UAT, physical-device acceptance or real operational readiness.
- No current-turn browser UAT across all personas, no full action-level UI → API → permission → Project-scope → RLS trace, and no physical-device/offline UAT are claimed by this addendum.

### Required acceptance extension

The next acceptance increment must extend the existing static route matrix with an action-level journey matrix. For every consequential action, record:

1. Persona and active role assignment.
2. Current page, selected Project and target object.
3. Visible control and exact UI handler.
4. API method/path and server handler.
5. Required permission and object/Project scope.
6. Workflow state and prerequisite.
7. Expected success result, event/audit record and notification behavior.
8. Expected denial cases (anonymous, wrong role, wrong Project/object, expired/revoked assignment, invalid state).
9. Automated test and browser evidence, exact commit SHA and run URL.
10. Whether the result is source-verified, automated-test-verified, browser-verified, device-verified or user-accepted.

### First two golden journeys

**Platform Admin:** user/identity review → Project governance → eligible PM selection and appointment → membership/role review → audit trace. The journey must distinguish platform-wide controls from Project-scoped administration and must not imply that Admin has unrestricted transaction permissions.

**Project Manager:** select the intended Project → inspect Project 360 readiness and blockers → create/assign Work Item → assignee acknowledgement and progress → blocker or submission → PM review/resolve/close → verify event history and notification recipients.

For both journeys, test direct deep links, permission-loading/error states, wrong-Project context, unavailable API actions, failed requests, duplicate submissions and recovery. Do not treat the static role-route test as a substitute.

### Field and partner acceptance

- Partner portals (Buyer, Supplier, Transporter, Funder and External Provider) require direct-route, object-scope, cross-partner and notification/task isolation tests.
- Field Capture requires real device/browser testing, offline restart recovery, weak-network retries, assignment revocation before sync, duplicate retry idempotency, upload interruption, conflict resolution, local-cache retention and logout/account-switch policy.
- Unsynced evidence must not be silently deleted. Cache encryption/retention and shared-device policy remain explicit product/security decisions.

### Release interpretation

The UX status remains **PARTIAL / NOT UX-READY** until the role/action journeys and device-specific gates are evidenced and accepted. A green CI pipeline may establish the checks it actually ran, but must not be labelled user UAT or production readiness.


---

## 10.8 Project-context-preserving Work Item and Project 360 navigation

### Admin cross-Project exception actions
- The Platform Admin portfolio exception projection may contain Work Items from more than one Project. Every actionable row must carry both a non-empty Project ID and Work Item ID.
- Opening an exception must set the selected Project context first, then open that exact Work Item in the authoritative My Work queue.
- If either identifier is absent, or the My Work page is not permitted, do not render an actionable link. Show a truthful unavailable reason instead.
- The Work Item fragment is a navigation hint only. The destination must fetch through the normal authenticated Project-scoped API and re-enforce server permission/object scope. Never treat a client-supplied fragment or Project selector as authorization.
- The Admin summary must return an assignee display label when an assignee ID exists. If no display label can be resolved, do not mislabel the task as unassigned; distinguish “PIC terdaftar” from “Belum ada penanggung jawab”.
- The Admin exception filter must treat `acknowledged` as an active Work Item state when checking unassigned work, consistent with the backend blocker aggregation.

### PM Project 360 stage actions
- Every lifecycle-stage workspace action opened from `/projects/:id` must preserve that route's Project ID as the selected Project context before navigating to the global workspace route.
- The destination route and API remain responsible for authorization. Project context preservation is not a permission grant.
- The UI must retain the existing permission-gated action visibility and must not render unavailable workspaces as actionable.

### Required regression and acceptance cases
1. Admin opens an exception belonging to the currently selected Project and lands on the exact Work Item.
2. Admin opens an exception belonging to a different Project; selected Project changes before the queue loads and the exact Work Item is found.
3. Missing Project ID or Work Item ID produces no actionable link.
4. Non-Admin, anonymous, wrong-Project and revoked/expired assignment cases remain denied by server authorization.
5. A task with an assignee ID displays the resolved name/email label; it is not reported as unassigned solely because a display name is missing.
6. An unassigned `acknowledged` task remains visible in Admin exception filters.
7. Each PM Project 360 lifecycle stage link opens its workspace under the Project ID from the Project Detail route, not a stale header selection.
8. Direct URL fragments do not bypass route guards, authenticated API checks, Project membership/permission checks or RLS.


## 10.9 CI closure and acceptance boundary — 19 December 2026

### Verified evidence
- Exact current `main` HEAD: `814f7b99a75b33a2c200de8fed3d069f229cbb3f`.
- Unit Tests #6071 / run `50453273841`: SUCCESS on this exact HEAD; **147 test files and 1,303 tests passed**.
- Dependency Audit Evidence #4412 / run `50453273889`: SUCCESS on this exact HEAD.
- The prior code increment SHA `6baccbd6def3d8e558ee6b46cc0d0ae11f2f516e` also passed Unit Tests #6070 / run `50453019478` and Dependency Audit #4411 / run `50453019424`.
- Browser Manual Trial passed with 42 role dashboard renders and synthetic cross-role workflows covering Buyer/Supplier/Funder scope, Field Capture receipt, Transporter departure, Driver arrival, Checker verification, Warehouse receipt tolerance, shared multi-role training, QC-to-PM hand-off and logout reset.
- Private storage provider PUT → HEAD → GET plus SHA-256 passed; synthetic test object cleanup passed.
- Backend/frontend typechecks and builds, Docker production build, migration/static release checks and all listed workflow steps passed.

### Acceptance boundary
These results verify CI contracts and loopback/synthetic browser scenarios only. They do not replace human UAT or prove the complete business authorization chain for every Admin/PM action. Real-device/offline/restart/weak-network Field Capture, complete partner isolation and all-role action journeys remain explicit acceptance work. The UX program is still **PARTIAL / NOT UX-READY**; no Phase 0–8 is promoted to accepted solely by these CI results.

### Next required golden journeys
1. **Platform Admin:** eligible PM discovery, appointment, Project ownership, membership and role review, audit event and notification. Include non-Admin denial, wrong-Project denial, revoked/expired membership and stale state.
2. **PM Project 360:** create/assign, acknowledgement, progress/evidence, blocker, submit, review/resolve/close, event history and notification recipients. Include invalid transition, duplicate submission, stale selected Project and cross-Project denial.
3. For each action, document the UI control → API route/handler → authentication → authorization → Project/object scope → RLS → persistence/event → notification chain. Add focused regression tests for confirmed gaps before implementation.
4. Keep UX simple: preserve context and explain unavailable/denied states without adding unnecessary dashboard controls or navigation layers.
5. Continue role/partner isolation, contextual forms, physical-device/offline acceptance, reporting provenance and independent release acceptance.

### Non-negotiable controls
- Work on `main` only; no branches.
- No deployment/release promotion.
- No Production DB/Auth/RLS/schema/data mutation.
- Every code increment must pass Unit Tests and Dependency Audit on its exact resulting SHA. Update and reread the Master Implementation Plan and this UX specification after implementation.


## 10.10 PM Project 360 checklist context preservation — 19 December 2026

### Finding and fix
The PM Project 360 stage cards already use the Project-route context callback. Four links in the PM next-action checklist previously bypassed it: Contracts, My Work, Operations and Compliance. This could leave the destination workspace on a stale globally selected Project even though the user had opened a different Project's 360 view.

All four links now call the supplied `onOpenWorkspace(path)` callback and prevent the default link navigation when that callback exists. `ProjectDetailPage` selects the Project ID from the route before navigation. The normal link remains as a fallback when the component is rendered without the callback. This is a context-preservation fix, not a permission grant; backend authentication, Project authorization and RLS remain authoritative.

### Admin and Work Item authorization audit observations
- Global PM appointment routes are guarded by authentication and Platform Admin authorization. Creation validates the user ID and reason, locks the user row, requires an active PKE account linked to Neon Auth, and delegates to the database appointment function.
- Project-specific PM assignment requires an active Project, active linked user, an active global PM appointment, and valid Project membership state. It handles active PM replacement as an explicit audited handover and records audit events.
- Work Item create checks Project task-create permission and active Project role/assignee membership. Transition actions use distinct permission checks for assignment, resolution and escalation, and assigned-role checks for acknowledgement/start/block/submit. Lifecycle transitions write event rows and selected actions create in-app notifications.
- Work Item event reads filter by Project ID and Work Item ID under request-scoped RLS. Explicit wrong-Project/non-member negative integration evidence remains required; a route-level query filter alone is not acceptance evidence.
- UI currently states that external email/SMS/WhatsApp providers are not configured; in-app persistence must not be described as external delivery.

### Regression coverage and CI status
A Phase L source-contract test now asserts that all four checklist links invoke the context callback and that Project Detail supplies the route Project ID. Unit Tests #6075 initially caught a nested-test placement error (146 files / 1,302 tests passed, one failed); that test structure was corrected in source commit `2e38d3c13e41aece94a59295d62844db417708d7`. Unit Tests #6076 and Dependency Audit #4417 were running on that exact code/test SHA when this checkpoint was written. Verify their final results before accepting this increment.

### Next acceptance work
1. Verify latest Unit Tests and Dependency Audit on exact code/test SHA and then on exact documentation HEAD.
2. Test every checklist link while Project A is open and global selection is Project B; destination API calls must use Project A. Test direct URL, refresh and denied membership separately.
3. Trace Admin candidate listing to the server eligibility query and prove inactive/unlinked users cannot be selected or appointed, including API-level attempts.
4. Exercise Work Item create/assign/acknowledge/start/block/submit/resolve/close with assigned and unassigned actors, wrong Project, revoked/expired membership and duplicate/concurrent actions.
5. Verify event history visibility and notification recipients under the same Project and membership constraints; document external provider limitations.
6. Keep the UX minimal and preserve all server-side authorization. No deployment or Production data/schema changes.

**Acceptance status: PM checklist context fix implemented; latest CI pending; overall UX remains PARTIAL / NOT UX-READY.**


### Verification refresh — 19 December 2026
Dependency Audit #4417 (run `50455840249`) passed on code/test SHA `2e38d3c13e41aece94a59295d62844db417708d7`. Unit Tests #6076 (run `50455840247`) has passed offline tests, security contracts, migration checks, P24/P25/P27, backend/frontend typechecks and builds, and Docker production build; loopback Manual Trial browser acceptance remains in progress and private storage checksum remains pending. On documentation HEAD `27d77927df5278f166f58f06ec066cd7ec1ce0cd`, Dependency Audit #4419 (run `50455908503`) passed while Unit Tests #6078 (run `50455908507`) remains in progress. The earlier #6075 regression-test nesting failure was fixed before #6076. No latest CI is to be called fully green until the pending browser and storage steps complete. UX acceptance remains **PARTIAL / NOT UX-READY**.


---

## 10.11 Execution checkpoint — 19 December 2026, CI closure and acceptance queue

### Implementation confirmed
The four PM Project 360 next-action links (Contracts, My Work, Operations and Compliance) now route through the supplied Project-context callback. The Project Detail route selects the Project ID before workspace navigation. Implementation commit: `c02f54afc251b23bc123558acbcd9eea45f28dbb`. Phase L source-contract regression coverage was corrected in commit `2e38d3c13e41aece94a59295d62844db417708d7` after Unit Tests #6075 exposed a nested test-placement error. The failed run remains part of the transparent history and is not treated as an application regression.

### CI evidence — completed, not pending
| Workflow | Run | SHA | Result |
|---|---:|---|---|
| Unit Tests #6076 | `50455840247` | `2e38d3c13e41aece94a59295d62844db417708d7` | **SUCCESS** |
| Dependency Audit #4417 | `50455840249` | `2e38d3c13e41aece94a59295d62844db417708d7` | **SUCCESS** |
| Unit Tests #6078 | `50455908507` | `27d77927df5278f166f58f06ec066cd7ec1ce0cd` | **SUCCESS** |
| Dependency Audit #4419 | `50455908503` | `27d77927df5278f166f58f06ec066cd7ec1ce0cd` | **SUCCESS** |
| Unit Tests #6080 | `50456070564` | `07c1f065aafe77f3c687ba708f51249b73c8916b` | **SUCCESS** |
| Dependency Audit #4421 | `50456070485` | `07c1f065aafe77f3c687ba708f51249b73c8916b` | **SUCCESS** |

All steps completed successfully for the three Unit Tests runs, including backend/frontend typechecks and builds, Docker build, loopback Manual Trial browser acceptance, and private storage real PUT–HEAD–GET checksum verification. All three dependency audit runs passed. This is automated and synthetic acceptance evidence only; it is not human UAT, real-device/offline acceptance or proof of every server authorization boundary.

### Acceptance queue (priority order)
1. **Platform Admin golden journey:** eligible PM discovery, appointment, Project ownership, membership/role review, audit event; test non-Admin denial, inactive/unlinked accounts, duplicate appointments, wrong Project and stale state.
2. **PM Project 360 golden journey:** create/assign, acknowledge, progress/evidence, block, submit, review/resolve/close; verify event visibility and notification recipients, and test invalid/duplicate/concurrent actions, revoked/expired membership and cross-Project denial.
3. **Authorization proof:** for every consequential action map visible control and handler to API, auth, permission, object/Project scope, RLS, persisted event and notification. Explicit wrong-Project/non-member negative integration evidence is mandatory.
4. **Partner and Field Capture:** partner-to-partner isolation, direct-route attempts, physical device, offline restart, weak network, upload interruption/retry idempotency, assignment revocation before sync, evidence recovery and cache/logout/account-switch behavior.
5. **Reporting and release acceptance:** KPI source/provenance/freshness and reproducible export, followed by independent acceptance. Keep external email/SMS/WhatsApp marked unavailable until a provider is configured and verified.

### UX status and controls
- Overall UX remains **PARTIAL / NOT UX-READY**. Do not promote phases to accepted from green CI alone.
- Maintain the product principle: simplify the task, preserve Project context, surface clear unavailable/denied states, and do not add navigation or dashboard complexity without evidence of need.
- Work only on `main`; no branches for any reason. No deployment/release promotion. No Production DB/Auth/RLS/schema/data changes without explicit owner approval.
- Required recurring work rhythm: **implement → audit → update both controlling documents → reread both updated documents → publish the next plan**. The next plan must be derived from the reread documents and current evidence, not from stale status text.


---

## UX acceptance checkpoint — 19 December 2026, 15:00+08 — Project context direct-entry gap

### Repository control
- Default branch and only branch returned by branch inventory: `main`.
- Current audited `main` HEAD before this document update: `6c5428f63994a630a45165906c1f789ca30ee6ac`.
- No branch, deployment, or Production DB/Auth/RLS/schema/data mutation was performed.

### Corrected branch instruction
The former `Working branch: p20/platform-continuation-20261123` line in the historical UX blueprint is obsolete and must not be used as an execution instruction. The only permitted working branch is `main`. This document is a UX design and acceptance specification; execution status and evidence are controlled by the Master Implementation Plan.

### Current source-verified behavior
- `frontend/src/App.tsx` stores selected Project context in session storage and loads Project permissions for that selected Project ID.
- The authenticated `/projects/:id` route renders Project Detail and supplies the callback that updates the shell selected Project.
- `frontend/src/PMProject360.tsx` calls `onOpenWorkspace` for all four PM next-action checklist links and all lifecycle stage links when the callback is provided.
- Callback wiring does not by itself prove that a direct deep link or browser refresh synchronizes shell context before dependent data calls.

### Required direct-entry acceptance — OPEN
1. Open Project A through `/projects/A` while session storage contains Project B; verify route Project A is authoritative before any Project-scoped request or actionable control is enabled.
2. Refresh the same URL; verify no stale Project B permissions/data/actions flash or load.
3. Navigate directly between `/projects/A` and `/projects/B`; verify every request is scoped to the new route ID.
4. From either direct-entry path, open Contracts, My Work, Operations and Compliance; assert destination selected Project and API request Project IDs match the originating Project Detail ID.
5. Attempt a non-member/expired/revoked Project deep link; verify fail-closed behavior and no stale-context data exposure.
6. Verify platform-wide navigation does not accidentally carry or overwrite Project scope where it is not applicable.
7. Verify empty/malformed/deleted/inactive Project routes and permission-loading failures.

### Required action-level acceptance
Admin and PM golden journeys must be checked as an action matrix, not inferred from route visibility:
- Admin: PM candidate list, eligibility, global appointment create/status, Project appointment, membership, role visibility, handover, audit reason/event and notification.
- PM: Work Item create/assign/acknowledge/start/block/submit/review/resolve/close, event history and notification recipients.
- Negative cases: non-Admin, wrong Project/object, inactive or Neon-unlinked user, revoked/expired membership, invalid transition, duplicate/concurrent action, and unauthorized event read.
- Every row records UI control/handler, HTTP method/path, API middleware, permission, Project/object scope, RLS, persisted event, notification result, automated/browser evidence and exact commit SHA.
- In-app notification is not evidence of external email/SMS/WhatsApp delivery. External providers remain unavailable until configured and verified.

### Evidence and disposition
- Related code/test and documentation runs #6076/#4417, #6078/#4419, #6080/#4421, #609x documentation runs `50456425750`/`50456425778`, and latest documentation runs `50456429994`/`50456429973` are confirmed SUCCESS on their respective SHAs; exact run-to-SHA mapping is recorded in the Master Plan.
- Automated checks do not replace user UAT, real API/RLS negative acceptance, physical-device/offline testing or independent release acceptance.
- PM checklist callback wiring: source-verified.
- Direct deep-link / refresh context behavior: **OPEN / NOT ACCEPTED**.
- Admin/PM complete action-level authorization acceptance: **OPEN / NOT ACCEPTED**.
- Overall UX remains **PARTIAL / NOT UX-READY**.

### Next UX implementation/acceptance sequence
1. Locate the co-located Project Detail implementation and regression test in the actual source tree.
2. Add the smallest route-authoritative synchronization fix only if tests confirm a defect; preserve permission loading and fail-closed denial.
3. Add direct-entry, refresh, Project-to-Project, stale-sessionStorage and unauthorized deep-link regression tests.
4. Verify keyboard, responsive layout and focus behavior remain unchanged.
5. Re-run targeted tests, typecheck/build, Unit Tests and Dependency Audit on the exact resulting `main` SHA.
6. Keep work on `main`; do not create branches, deploy, or mutate Production DB/Auth/RLS/schema/data.

**Acceptance status:** source callback wiring verified; direct-entry context and complete role journeys remain unaccepted. **PARTIAL / NOT UX-READY**.


---

## UX acceptance checkpoint — 19 December 2026 — route-authoritative Project context

### Confirmed source defect
The application previously initialized shell Project context from session storage, while Project Detail data requests were keyed by the route ID. Permission gates and the Project Picker could therefore reflect a different Project when opening a direct URL or refreshing. This is a context synchronization defect; it is not evidence of a backend authorization bypass.

### Implemented correction
- Added a pure route resolver in `frontend/src/project-context.ts`.
- Project route ID is resolved synchronously and becomes the effective context before permission loading and permission-dependent workspace rendering.
- Permission loader, permission response identity, selected membership/role summary, workspace user context and Project Picker all use the effective route Project ID.
- React state/session storage are synchronized to the route ID for later workspace navigation.
- Invalid percent-encoded Project IDs fail closed; list/create and platform routes do not incorrectly override Project context.

### Regression coverage
- `src/ux/phase-l-dashboard-source-coverage.test.ts` now tests direct Project route parsing, nested Project routes, list/create exclusions, malformed IDs, and the App integration points that prevent stale session context from driving permission loading.
- PM Project 360 checklist links continue to use `onOpenWorkspace`; the callback sets the current Project before destination navigation.
- Regression coverage is automated source/utility testing only. It does not yet prove browser rendering order, refresh behavior, asynchronous Project A/B race handling, or API/RLS isolation.

### Verification state
- Implementation/test head: `e82ea3c289f5cae6259a3910a8e014796402de9e`.
- Unit Tests #6087 / `50457934242`: **IN PROGRESS** at checkpoint.
- Dependency Audit #4428 / `50457934039`: **IN PROGRESS** at checkpoint; all dependency checks passed and evidence upload remained active.
- The four documentation CI runs for the preceding two docs commits are already SUCCESS; those runs do not substitute for validation of this implementation SHA.
- No deployment, branch creation, or Production DB/Auth/RLS/schema/data mutation.

### Acceptance still required
1. Direct open Project A with Project B in session storage; Project A must be authoritative before any Project-scoped request or action.
2. Refresh Project A; no stale Project B permission, data or control may flash.
3. Navigate Project A ↔ Project B under delayed/out-of-order responses; old responses must not replace current context.
4. Test malformed, missing, deleted, inactive, non-member, expired and revoked Project routes.
5. Verify PM checklist destinations preserve the direct-entry Project context.
6. Verify backend API and RLS deny non-member, wrong-Project, expired and revoked access independently of frontend visibility.
7. Retain platform-wide behavior without accidentally carrying or overwriting Project scope.

**UX status:** route-authoritative synchronization fix implemented; automated regression coverage added; browser/API/RLS acceptance remains OPEN. Overall status remains **PARTIAL / NOT UX-READY**.


## Audit continuation — 19 December 2026 — CI and Project-context acceptance

### Exact CI results
- Unit Tests #6089 / `50458033097` on documentation SHA `17bae5d16af5567d6728895fd0166b19fa85d2db`: **SUCCESS**.
- Dependency Audit #4430 / `50458033042` on the same SHA: **SUCCESS**.
- The CI Playwright action is the loopback Manual Trial acceptance, not a Project A/B deep-link test. CI success must not be interpreted as Project-context browser acceptance.
- Branch inventory returned only `main`.

### Implementation review
- Route resolver in `frontend/src/project-context.ts` maps `/projects/:id` to the route Project ID and fails closed on malformed percent-encoding.
- App shell permission loading uses route-derived `activeProjectId`, and permission results are only exposed when their returned Project ID matches the active context.
- Project Detail data is route-ID keyed and its page checks response Project identity before showing the Project 360 content.
- Regression test coverage in `src/ux/phase-l-dashboard-source-coverage.test.ts` is source/utility-level. It does not assert browser paint order, refresh behavior or out-of-order A/B requests.

### API/RLS verification status
- A real-API acceptance runner exists and is explicitly restricted to isolated `pke_acceptance` using dedicated roles. It creates synthetic fixtures and retains append-only audit history.
- This runner is not part of Unit Tests #6089. API/RLS negative acceptance for non-member, wrong-Project, expired and revoked access remains **OPEN**.
- Production DB/Auth/RLS/schema/data remain out of scope and must not be mutated.

### Required acceptance before P0 closure
1. Direct Project A URL while session storage contains Project B; prove Project A is authoritative for the first permission request, detail request, picker and actions.
2. Refresh Project A; prove no Project B data, permission or actionable control flashes.
3. Project A/B route changes with delayed/out-of-order responses; prove stale responses cannot replace the active context.
4. Malformed, missing, deleted and inactive Project routes fail closed.
5. PM Project 360 checklist links preserve the route Project context.
6. Real API/RLS denial for non-member, wrong-Project, expired and revoked memberships, using only isolated acceptance infrastructure.
7. Audit all page-local permission loaders for response Project identity checks.
8. Preserve platform-wide routes without carrying stale Project scope.

**Current status:** source correction committed; automated utility/source regression and documentation CI pass; browser Project-context and API/RLS acceptance remain **OPEN**. **PARTIAL / NOT UX-READY**.

**Execution constraints:** only `main`; no new branches; no deployment; no Production DB/Auth/RLS/schema/data changes.


### Additional source audit — page-local Project permission consumers
- `App.tsx` passes the React/session `projectId` state to several global workspace pages, while the route-derived `activeProjectId` is separately used for shell permission context and Project Picker. The route-to-state synchronization effect remains part of the correctness boundary.
- `FinancePage` and `JournalEntriesPage` each load `/projects/:projectId/my-permissions` locally and derive local action gates from `projectAccess.data.permissions` without checking a returned Project ID. Their pages are normally remounted through the current Project Picker navigation flow, and backend authorization remains authoritative; nevertheless, stale-response behavior during any same-page context transition is not proven.
- Add these two consumers to the Project A/B browser acceptance and page-local permission-loader audit. Require the response Project ID to match the currently selected Project before enabling any action, or remove the duplicate permission fetch and use the already identity-bound workspace permission context.


## Audit continuation — 20 December 2026 — page-local Project permission identity

### Exact implementation changes on main
- `2dd212ea07b543ab194295ea4c6a64b12abfae60`: added `permissionsForProject`, a fail-closed helper that exposes permission strings only when the response `projectId` exactly matches the active Project and the permission payload is an array.
- `325905db94d6b1e96b6f5e5c19c52a0ec2376520`: applied the identity-bound permission helper to the App shell, Finance and Journal Entries; Finance and Journal Entries now receive `activeProjectId` rather than the raw session state.
- `ba09cfa5580e1ee2a890bc71ff8fe4013970ec4d`: added regression assertions for matching, mismatched, missing, malformed and empty Project identity permission responses.

### Backend contract verified
- `GET /api/v1/projects/:projectId/my-permissions` requires authentication and returns `{ projectId, permissions }`; the response identity is suitable for strict frontend binding.
- This check is defense-in-depth only. Backend authorization and RLS remain authoritative.

### Acceptance boundary
- This closes the identified page-local stale-permission exposure in source logic: Finance and Journal Entries no longer consume permissions from a response whose Project ID is missing or different.
- It does not prove browser paint order, direct-route refresh behavior, Project A/B delayed-response behavior, or API/RLS negative acceptance. Those remain OPEN and must be demonstrated in browser and isolated acceptance infrastructure.
- No Production DB/Auth/RLS/schema/data changes and no deployment.

### Verification state
- Source and regression commits are on `main`.
- Exact-head CI for the new code commits must complete before treating this slice as verified.
- Overall release decision remains **PARTIAL / NOT UX-READY** until Project A/B browser acceptance and API/RLS negative acceptance pass.
- Operational constraints remain: only `main`; no branch creation; no deployment; no Production DB/Auth/RLS/schema/data mutation.

## Audit continuation — 20 December 2026 — Project A/B browser acceptance

### Implemented browser regression
- Commit `8594503d3f0b4f2f4d2bbd9eed44ae7f67539ba3` extends `scripts/manual-trial-browser-acceptance.mjs` with a real browser regression using the isolated in-memory Manual Trial API.
- The scenario creates Project A as the synthetic PM, persists Project B in Manual Trial session storage, opens Project A by direct URL, and asserts the Project Picker and first Project permission request use A rather than B.
- It repeats the direct-entry assertion after refresh while session storage again contains B.
- It then delays Project A's permission response, changes the SPA route to Project B, allows the old A response to complete, and asserts Project B remains selected and its permission request is observed.
- The browser helper fails the workflow on stale Project B requests during A direct-entry/refresh or if a late A response replaces B.

### Exact CI evidence
- Unit Tests #6099 / run `50535751244` on `fa2764100b3e48b1cb7a0f29f0551a3becdb7aa3`: **SUCCESS**.
- Dependency Audit #4440 / run `50535751270` on the same SHA: **SUCCESS**.
- Unit Tests #6100 / run `50535988446` on browser-regression SHA `8594503d3f0b4f2f4d2bbd9eed44ae7f67539ba3`: **SUCCESS**.
- Dependency Audit #4441 / run `50535988451` on the same SHA: **SUCCESS**.
- Unit Tests #6100: 147 test files and 1,306 tests passed; backend/frontend builds and typechecks, Docker build, loopback Manual Trial browser acceptance and private storage PUT/HEAD/GET checksum round-trip passed.
- Browser acceptance output confirms 42 role dashboard renders and the complete synthetic in-memory Manual Trial flow passed.

### Acceptance boundary and remaining gates
- **Passed:** route A overrides persisted B on direct entry and refresh; delayed A permission response does not replace route B in the browser regression.
- The browser evidence is synthetic/in-memory Manual Trial evidence. It is not a Production test and does not prove backend/RLS membership isolation.
- **Still OPEN:** isolated real API/RLS negative acceptance for non-member, wrong-Project, expired and revoked membership; Admin golden journey; complete PM Work Item lifecycle; notification integrity and partner isolation.
- The isolated database workflow `.github/workflows/pke-acceptance-database.yml` requires explicit `confirm_acceptance_database=true` and provisions/tests only `pke_acceptance`; it has not been dispatched in this session.
- No deployment and no Production DB/Auth/RLS/schema/data changes.
- Only `main`; no branch creation.
- **P0 status:** browser slice PASS; backend/API/RLS acceptance remains OPEN. Overall product remains **PARTIAL / NOT UX-READY**.


## Audit continuation — 20 December 2026 — isolated API/RLS acceptance workflow reconciliation

- Explicit operator approval was received to run the isolated acceptance workflow targeting only `pke_acceptance`; Production DB/Auth/RLS/schema/data remain excluded.
- Source audit found the workflow applied Migration 143 but omitted Migration 144, even though the checksum-pinned runner and release verifier already existed. This would have left the PM appointment API acceptance incomplete.
- Updated `.github/workflows/pke-acceptance-database.yml` directly on `main` in commit `2c4d0a46f5bb3ae6f42fd82d85515a274839161a`: added the exact reviewed Migration 144 SHA confirmation, ran `npm run verify:pm144-release` before database provisioning, and applied Migration 144 after Migration 143, only to `pke_acceptance`.
- Verified the workflow diff, current workflow content, and single-branch inventory. The only branch remains `main` at the workflow-fix commit.
- Push-triggered Unit Tests #6103 and Dependency Audit #4444 started on exact SHA `2c4d0a46f5bb3ae6f42fd82d85515a274839161a`; both were still in progress at the time of this record. Unit Tests #6103 has reached the offline test stage and shows the Migration 144 release verifier as a scheduled step, not yet completed.
- The manual `workflow_dispatch` acceptance run has **not** been started. The connected GitHub actions available in this session do not expose a workflow-dispatch operation. No database connection or provisioning was initiated. The operator approval is recorded; the remaining blocker is the inability to submit the manual dispatch from this session.
- Once dispatched, the workflow is constrained to the pre-existing approved UAT endpoint and `pke_acceptance` database, validates database/role/TLS identity, copies schema-only plus approved platform reference configuration and synthetic fixtures, and runs the real API/RLS smoke suite with the least-privileged runtime role. It must stop on any target identity mismatch.
- **Acceptance remains OPEN** until the manual workflow reports successful provisioning, Migration 144 postflight, and API/RLS smoke results. Do not infer success from push CI.
- No deployment. No Production DB/Auth/RLS/schema/data mutation. Only `main`; no branch creation.

**Product status:** P0 browser/frontend slice PASS; isolated backend/API/RLS acceptance NOT YET RUN; overall product remains **PARTIAL / NOT UX-READY**.
