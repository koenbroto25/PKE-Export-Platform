# UX-04A Field Mobile & Offline — Implementation Checkpoint

**Date:** 25 November 2026  
**Branch:** `p20/platform-continuation-20261123`  
**Status:** Source implementation in progress; CI validation pending; operational readiness NOT PASS.

## Source audit finding

The pre-existing field PWA setup document described an IndexedDB queue, evidence checksum, retry/backoff, conflict semantics, GPS capture, and authentication safeguards, but the current field component files were placeholders. The checkpoint therefore distinguishes written design from implemented source.

## Implemented in this package

- Field workspace with explicit Project and Assignment context inputs; draft task categories; note capture.
- Point-in-time GPS capture with permission-denied, unavailable, timeout/error and accuracy feedback.
- Evidence selection with image MIME allowlist and 15 MB cap.
- Local IndexedDB draft storage with project/status indexes.
- Draft metadata includes captured timestamp, optional GPS, evidence filename/type/size, preserved Blob and SHA-256 checksum.
- Unique draft ID; local state labelled Queued/local draft; no claim of server submission.
- Connection status and local draft listing.
- Automated contract tests for draft IDs/time/status and evidence/GPS metadata.

## Not implemented / explicit blockers

1. Assignment list and identity-bound assignment validation API.
2. Real backend synchronization endpoint, server-side idempotency contract, retry/backoff scheduler, and server receipt.
3. Upload adapter and server-side evidence integrity/content validation.
4. Conflict resolution UI backed by server state.
5. QR/barcode scanning.
6. Field task/checklist workflow transitions and signature/acknowledgement authority.
7. Secure cache isolation/cleanup on logout or account switch; current draft database is local and not encrypted/identity-partitioned.
8. Real device/mobile browser and weak-connectivity UAT.
9. API/RLS negative tests for the field workflows.

## Safety of the current UX

The component is intentionally a local draft collector, not a transaction submission UI. It requires a user-entered Project and Assignment ID but does not verify either against server permissions; therefore it must not be used to capture production transactions or official evidence until identity/assignment binding and sync are implemented. The UI says server synchronization is not connected and local drafts are not accepted evidence.

## Acceptance matrix

| Gate | Result |
|---|---|
| Local draft persistence source | Implemented |
| Evidence Blob preserved locally | Implemented |
| SHA-256 checksum generation | Implemented where Web Crypto available |
| GPS permission/error/accuracy states | Implemented |
| Upload/sync | Not implemented |
| Assignment/Project authorization | Not implemented |
| Conflict resolution | Not implemented |
| QR/barcode | Not implemented |
| Mobile/browser UAT | Not run |
| API/RLS negative test | Not run |
| CI | Pending run result |

## Next revision

UX-04A.2 must add assignment-bound read APIs and authorization integration, then implement server sync using existing verified endpoint contracts (or register missing APIs as blockers). Do not introduce schema/migration changes without the project approval and hash workflow. Deployment remains skipped.


## Additional hardening revision

- Local draft store schema upgraded to index by authenticated principal ID; field capture requires a loaded authenticated user context.
- Local draft reads are restricted to the current principal and selected Project; changing Project clears the visible draft list.
- Selected evidence Blob is retained in IndexedDB, with SHA-256 calculated using Web Crypto where available.

This is local isolation only, not server authorization. Project/Assignment IDs remain manually entered and are not verified against membership/assignment API. Cache encryption, logout cleanup, cross-device recovery and authorized sync remain open.

## CI evidence (source head)

GitHub Actions Unit Tests run for code commit `b603d8a94a0df88ce5a2c61943c2cc9b98c105cc`: **PASS**. Root unit/security suite: **53 test files, 546 tests passed**. Dedicated P19 assurance: **20/20 passed**. Migration release/static gates and migration dry-run passed (dry-run; no DB connection). Backend build/typecheck, frontend typecheck and frontend build passed. This is static/CI evidence only; no live DB mutations, live HTTP/browser/mobile tests, UAT or deployment occurred. CI link: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/45610841342

The later commits on the branch are documentation-only. Vercel remains intentionally skipped.


## Current-head source audit addendum — 25 November 2026

The current branch head inspected for this addendum is `4259bb231d2ea83b11d179b7feb1fe0a28dacb4d`. The source remains a local-only draft collector. The SyncEngine component only displays online/offline state and draft counts; it does not synchronize to the server. Assignment ID and Project ID are manually entered and are not verified by backend authorization. Evidence is selected and preserved locally but is not uploaded. The inspected tests validate draft factory metadata but not IndexedDB persistence in a browser, server sync, idempotency, conflict handling, or identity-switch cleanup.

**Current disposition:** Local capture source implemented; server/operational readiness **NOT PASS**. Earlier CI evidence is historical and must not be treated as proof that this exact current head has passed CI. Current-head CI remains to be checked. No DB, migration, Vercel, or field-device action was performed.


## Local-draft deletion usability revision

Commit `abbcc255be7953c0a4c988b801f4714a71b70a2f` fixes a malformed escaped newline in the workspace import and exposes a confirmation-protected local delete action. Deletion removes the IndexedDB draft and its retained Blob from this browser/device only; it is not a server deletion. GitHub Actions run `45618662253` passed: unit/security tests, P19 contracts, migration static/release gates and dry-run, backend build/typecheck, frontend typecheck and build. This does not establish operational field readiness.


## Assignment-bound local capture revision

The prototype now fetches the selected Project's work items from the authenticated API and lets the user choose a returned task. For Project-wide (PM) API scope, the prototype only shows tasks explicitly assigned to the current user. Project switching clears assignment selection immediately; selected work-item ID/title is retained in the local draft. No generic sync or evidence upload API is invoked.

**Critical integration gap:** `src/components/field/workspace.tsx` is not wired into the active Vite frontend's `frontend/src/App.tsx` route table. Root TypeScript configuration excludes the root field TSX and `app/` routes, so root build does not typecheck this prototype. Current frontend CI does not compile this field workspace. The field page is therefore not verified as runtime-ready and must be integrated into the active frontend plus a typecheck/test gate. Server sync remains blocked because existing task/evidence APIs are not a generic capture synchronization contract.


## Active frontend integration checkpoint — 25 November 2026

Field Capture is now wired into the active Vite SPA at `/field`, with navigation and role/page access registration. It reads the server-authorized Project work-item endpoint; PM project-wide results are filtered to explicitly assigned tasks. Captures include selected task ID/title, notes, optional GPS, optional validated image Blob and checksum, and are stored in the existing local queue partitioned by principal and Project. Users can delete local drafts. No server sync/upload is available and status remains local/unverified.

Corrected integration commit `673a18ea9e3b6af4576eace9e0ba5076d3419fdf` passed GitHub Actions run `45619713863`: root unit/security tests, P19 contracts, migration static/release gates and dry-run, backend build/typecheck, frontend typecheck and frontend build. This proves compilation and automated gates only, not live authorization or field-device acceptance.


## Offline task cache and local-data lifecycle — 25 November 2026

The active Field Capture page stores a server-returned task list in IndexedDB v3, partitioned by principal and Project. API failure may fall back to this cache; the UI labels its timestamp and warns assignment is not revalidated. Closed/resolved/cancelled tasks are filtered. GPS timestamp is stored separately. Clear-all removes current Project drafts and its task cache.

**Privacy limitation:** IndexedDB data and evidence Blobs are not encrypted by this code. Cache may be stale or permissions revoked. Local capture remains unverified and cannot be submitted as official evidence. CI run `45622309215` passed on commit `5dff10d9e6bb6f37aa0e744a009816240cdad17a`.


---

## Current-source correction — 17 December 2026

The historical checkpoints above accurately describe earlier prototypes, but their "local-only draft" disposition is no longer current. The active frontend Field Capture page at frontend/src/FieldCapturePage.tsx now contains a server-backed synchronization and review workflow. This update supersedes older statements that server sync/upload is absent; it does **not** declare field/mobile readiness PASS.

### Verified implementation in current source

- The active Vite frontend exposes /field and loads authorized Project work items through GET /projects/:projectId/work-items. The UI distinguishes assigned scope from PM Project scope and filters PM-visible capture choices to tasks explicitly assigned to the current user.
- Offline assignment cache and capture drafts use IndexedDB v3. Draft and assignment-cache records carry authenticated principal and Project identifiers; assignment cache includes a captured timestamp. A cached task list is visibly marked stale and the UI explicitly warns that assignment is not revalidated while offline.
- Drafts retain task, note, capture time, optional GPS metadata and optional JPEG/PNG/WebP Blob. The local draft builder validates principal, Project, assignment, note, GPS range/accuracy/timestamp, MIME/size and evidence metadata; it computes SHA-256 when Web Crypto is available.
- Online sync re-fetches the current work-item list and checks the active task remains assigned to the current authenticated principal and is not resolved/closed/cancelled. A stale/revoked assignment does not sync.
- Evidence upload is proxied through the authenticated PKE API. The client compares the returned server checksum and byte size with the local Blob before attaching the object key to a submission.
- The client posts a server submission with the locally generated capture ID, task ID, capture kind, note, timestamp and evidence metadata. Server/API contracts cover authenticated operational permissions, explicit task assignment, private-storage checksum verification and idempotent create semantics. A retry after interruption reuses the same capture ID; the UI does not claim a local draft is accepted until a server receipt is returned.
- Draft lifecycle distinguishes queued, syncing, synced, failed and conflict. Interrupted sync markers are recovered as retryable failures; HTTP 403/409/422 become conflict states, while other failures remain visible and retryable.
- The server submission list exposes receipt state. Review actions are only displayed when the server says the current user can review; the review endpoint uses maker-checker rules and a rejection reason. Final acceptance is not presented as an editable capture status.
- Sign-out currently does not automatically clear IndexedDB. The local queue is scoped by principal and Project, but the browser store is not encrypted by this implementation. Do not describe principal partitioning as encryption or as an authorization boundary.

### Remaining acceptance gaps — still NOT PASS

1. **Device/browser acceptance:** run real mobile viewport and device/browser testing at 320, 360/375, 414 and tablet sizes. Verify camera/photo selection, GPS permission denied/unavailable/low-accuracy, file size/MIME feedback, accessible controls and orientation changes.
2. **Offline/restart acceptance:** create drafts offline; close/reopen browser/app; recover queued and interrupted-sync records; restore network; retry same capture ID; prove exactly one server record and one accepted receipt.
3. **Weak-network and conflict acceptance:** inject timeouts at upload and submit boundaries, permission revocation while offline, task reassignment/closure before retry, duplicate retry, partial object upload and reviewer races. The UI must preserve retry/conflict distinction and actionable server reason.
4. **Local-cache privacy:** obtain an owner-approved retention policy for unsynced field evidence on shared devices. IndexedDB is not encrypted here and logout does not currently purge the principal's drafts. Do not auto-delete unsynced drafts without approved data-loss semantics.
5. **End-to-end evidence:** complete role/device tests across Field Manager, assigned operational roles, Transporter/Driver and independent Checker. Unit/contract/CI success alone does not prove device readiness or Production/RLS authorization.
6. **Operational sign-off:** prove capture evidence receipt, checksum, work-item linkage, actor/project scope, maker-checker decision and audit trail against a controlled non-Production UAT dataset before treating the process as operationally ready.

### Current UX disposition

| Area | Source status | Acceptance status |
|---|---|---|
| Active /field page and route wiring | Implemented | Source verified |
| Principal/Project-scoped local drafts and assignment cache | Implemented | Browser persistence needs device acceptance |
| Offline draft capture and stale-cache disclosure | Implemented | Device/weak-network acceptance open |
| Assignment revalidation before sync | Implemented in client + server API boundary contract | Runtime role/permission acceptance open |
| Authenticated evidence upload and checksum receipt | Implemented in client + server API | Real storage/failure/retry matrix open |
| Idempotent field submission and server receipt | Implemented in client + server API | Duplicate retry E2E open |
| Maker-checker review | Implemented in client + server API contract | Cross-role runtime acceptance open |
| Encrypted local cache / shared-device retention | Not implemented / policy unresolved | Blocked |
| Mobile, offline restart, low-bandwidth, conflict E2E | Not yet proven | NOT PASS |

**No field-device UAT, Production deployment, database migration or data mutation is implied by this source audit.**
