# NAV02_IMPLEMENTATION_PLAN.md
## CMMS-TPT — NAV-02 Implementation Plan (Planning Only)

Status: **DRAFT — PENDING USER REVIEW / AUTHORIZATION**
Date: 2026-11-24 (revised per NAV-02 Implementation Plan Quality Gate)
Predecessor: NAV-01.8 Documentation Reconciliation (APPROVED baseline, 2026-11-24)

**Boundary:** This document is a PLAN only. No source code, route, URL, database, API, authentication, authorization, role, permission, or deployment changes are made by producing this plan. NAV-02 implementation requires a separate explicit authorization after this plan is reviewed and approved.

---

## 1. Executive Summary

NAV-02 implements the navigation/information-architecture changes defined in NAV-01.8 (12 groups, 63 primary / 78 secondary sidebar items, 8 outside-sidebar, 12 legacy candidates, 14 permission gaps) while preserving all URLs, routes, permission keys, roles, and business logic. Implementation is phased, evidence-driven, and gated. D-07 ownership change, fail-open→fail-closed, deprecation, merge, field/mobile group, and backend enforcement remain separate, explicitly authorized work items. NOT VERIFIED items are tracked and must not be auto-converted to PASS.

## 2. Scope

### In scope (NAV-02)
- Sidebar navigation restructure per `NAV018_FINAL_MENU_MAPPING.md` (12 groups, item lists, primary/secondary).
- Group/item ordering, icons, Thai/English labels (i18n alignment).
- Move of `/dashboard`, `/notifications`, `/repair/my_tasks`, `/manuals`, `/manuals/create`, `/manuals/edit` to new groups (navigation only — URLs unchanged).
- Contextual cross-links (not duplicate primary owners).
- Outside-sidebar entries retained (/, /login, /install, /onboarding, /change-password, /profile, /scan, /sync-center).
- Legacy candidate handling per approved decisions (keep as aliases; no deletion).
- UX spec application per `NAV018_UX_NAVIGATION_SPEC.md` (existing vs proposed separation).
- Permission preservation verification (Added/Removed/Renamed = 0).

### Out of scope (NAV-02) — requires separate authorization
- D-07 ownership change: `/asset-reliability/*` primary owner Asset Management (sidebar source change) — proposed only.
- Fail-open → fail-closed policy change (breaking).
- Deprecation/deletion of legacy candidates (D-12, D-13, D-15–D-18).
- Merge of `/assets` into `/asset_registry` (D-08).
- Addition of "Field & Mobile" group (D-19).
- Backend enforcement verification/changes for 14 unmapped + inherited routes.
- Record-level ownership (user.sub) verification.
- Database/API/auth/role/permission key changes.
- Deployment / production changes.

## 3. Baseline (approved)

| Metric | Value |
|---|---:|
| Routes | 263 (Static 244 / Dynamic 19) |
| Sidebar Hrefs | 141 (Primary 63 / Secondary 78) |
| Menu Groups | 12 |
| Outside Sidebar | 8 |
| Legacy Candidates | 12 (Redirect 11 + Deprecation Candidate 1) |
| Permission Gaps | 14 |
| Decisions | 23 (D-01..D-23) |
| Permission Keys (distinct, sidebar) | 131 |
| Acceptance Gates | G01–G15 PASS |

Decision distribution: KEEP 231, MOVE 6, OUTSIDE 8, LEGACY 12, INVESTIGATE 4, CROSS-LINK 2.
Classification: 63, 78, 50, 29, 19, 12, 5, 4, 2, 1.

## 4. Permission Isolation (Critical)

### 4.1 Route-perms.ts semantics must be preserved
- `route-perms.ts` derives from `NAV_GROUPS` via exact match + longest-prefix match. Restructuring groups/items MUST NOT change these semantics.
- Exact match: every sidebar href → its perm list (unchanged).
- Prefix match: group `pathPrefixes` → union of group perms (unchanged).
- Fail-open policy: unknown path → null → no guard (unchanged; do not convert to fail-closed).
- No new permission keys; no removed/renamed keys.

### 4.2 131-key set equality before/after
- Capture the 131 distinct perm keys from `sidebar-nav.tsx` BEFORE implementation (baseline snapshot).
- After implementation, re-extract and compare as sets: `before \ after = ∅` and `after \ before = ∅`.
- Block merge if any diff.
- Backend authorization (`api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()`) is NOT touched and NOT inferred from frontend menu visibility. Frontend menu visibility ≠ backend authorization.

### 4.3 Separation maintained
- UI visibility (sidebar item shown/hidden) ≠ frontend route guard ≠ backend API authorization ≠ record-level data access. These four layers are verified and reported separately in all test results.

## 5. Mobile Navigation Safety

- Bottom Navigation is a **separately gated** NAV-02 feature (proposed, not implemented by default). It requires explicit approval before activation.
- All existing routes remain accessible (no route removal, no URL change).
- Desktop and tablet navigation behavior preserved (no regression).
- Mobile layout must not hide required actions or permission-filtered entries; permission filtering applies identically on mobile.
- No existing navigation component removed without explicit approval.
- If Bottom Nav is implemented, it is an additional surface, not a replacement for the sidebar/drawer.

## 6. Role 5 Viewer Verification

- Verify Role 5 Viewer permissions from actual source (`api_permissions.php`, role definitions) and test evidence.
- Test permitted read operations (expect 200/allowed) and prohibited write operations (expect 403/blocked) separately.
- Report four separate results:
  1. UI visibility (sidebar items shown to Role 5).
  2. Frontend route guard (`route-perms.ts` / `routeIsBlocked`).
  3. Backend API authorization (`requirePerm()`).
  4. Data-level access (record ownership/scoping).
- Do not claim PASS without evidence. Each layer reported independently (PASS/FAIL/NOT VERIFIED/BLOCKED).

## 7. Git Baseline and Rollback

Stage 0 MUST begin by recording the Git baseline before any other action:

1. Record current Git commit hash: `git rev-parse HEAD` (store as `BASELINE_COMMIT`).
2. Record `git status` (including untracked files) and list all existing uncommitted changes.
3. Identify and preserve all existing uncommitted changes (user work, docs, etc.). Do NOT stash, reset, checkout, or overwrite any user change without explicit approval. If isolation is needed, create a separate branch/worktree rather than mutating the working tree.
4. Create a dedicated feature branch (e.g. `nav-02-impl`) from `BASELINE_COMMIT` for NAV-02 work; leave the user's working tree untouched.
5. Define rollback procedure (recorded, not executed): revert to `BASELINE_COMMIT` / feature branch; restore preserved changes from the recorded state. Rollback is executed only on explicit instruction.
6. All changes committed in small, reviewable commits; no single mega-commit. Never overwrite unrelated user changes.

## 8. Implementation Gate (Stages)

NAV-02 split into independently reviewable stages. No source code changes until the project owner explicitly approves the final revised plan and authorizes Phase 1.

- **Stage 0 — Git baseline + verification (no code):** (a) record `git rev-parse HEAD` as BASELINE_COMMIT; (b) record `git status` and preserve all uncommitted changes (no stash/reset/checkout/overwrite without approval); (c) re-verify CSV vs source counts; confirm no drift. Gate: baseline recorded and counts match.
- **Stage 1 — Sidebar data model (frontend/components/dashboard/sidebar-nav.tsx):** 12 groups, item lists, primary/secondary, perm keys verbatim, moves per D-02..D-06. /asset-reliability/* stays under Reliability (D-07 not implemented). Preserve pathPrefixes. Gate: build passes, sidebar renders, 131/131 perm equality.
- **Stage 2 — Labels/icons/i18n:** Thai/English labels, Lucide icons, i18n keys. Gate: no missing labels.
- **Stage 3 — UX enhancements (gated):** persisted group state, multiple-open option, favorites, bottom mobile nav, keyboard nav — each behind flag/approval. Existing behavior preserved. Gate: no regression.
- **Stage 4 — Legacy/outside-sidebar handling:** keep aliases, keep outside-sidebar entries reachable. Gate: all 12 legacy + 8 outside-sidebar resolve.
- **Stage 5 — Verification & evidence:** build+typecheck, dev smoke, permission filtering, route guard, perm equality, update docs.

Each stage requires review and explicit authorization before the next begins.

## 9. Full Regression Test Matrix

For each test record: Test ID | Route/Feature | Expected Result | Actual Result | Evidence | Status (PASS/FAIL/NOT VERIFIED/BLOCKED).

### 9.1 Route inventory (263 routes)
Do NOT require HTTP 200 for every route. Define expected outcome by route type (normal page, authenticated page, dynamic page, redirect, authentication page, utility page). Record expected redirect/401/403/404/other only when supported by actual application behavior. Dynamic routes tested with both valid and invalid parameters where applicable.
- T-R001..T-R263: each route's expected outcome (per type) is observed; no unexpected error/500. Redirects follow their canonical target. Auth pages behave as auth entry. Utility pages behave as utility. Invalid dynamic params yield the app's actual behavior (404/redirect/error) — recorded, not assumed.

### 9.2 Sidebar hrefs (141)
- T-S001..T-S141: each sidebar href resolves to a real page; permission filtering hides/shows correctly per role.

### 9.3 Menu groups (12)
- T-G01..T-G12: each group renders with correct items, primary/secondary split, icons, labels.

### 9.4 Permission gaps (14)
- T-PG01..T-PG14: unmapped routes (/ , /login, /install, /onboarding, /change-password, /profile, /my-repairs, /predictive-maintenance, /repair-request, /scan, /spare-reorder, /sync-center, /tv, /alert-center) — frontend guard behavior documented (fail-open), backend enforcement status reported separately.

### 9.5 Legacy candidates (12)
- T-L01..T-L12: each legacy candidate resolves/redirects to canonical target; no 404.

### 9.6 Outside-sidebar routes (8)
Do NOT force all 8 routes into Header/Quick Actions. Verify the existing access mechanism for each route and preserve route-specific access behavior. Report expected access behavior separately:
- T-O01 / : root landing/redirect behavior (as implemented).
- T-O02 /login : authentication entry (public).
- T-O03 /install : PWA install surface (existing mechanism).
- T-O04 /onboarding : first-run onboarding (existing mechanism).
- T-O05 /change-password : self-service password (existing mechanism, e.g. header/avatar menu).
- T-O06 /profile : user profile (existing mechanism, e.g. header/avatar menu).
- T-O07 /scan : QR scan mobile surface (existing mechanism, e.g. quick action/FAB).
- T-O08 /sync-center : PWA offline sync (existing mechanism).
Each: document actual current access path; do not invent or replace the access mechanism. Expected result = current behavior preserved (no new forced entry point).

### 9.7 Dynamic route parameters (19)
- T-D01..T-D19: each dynamic route (/asset-reliability/[id], /calibration/instruments/[id], /calibration/run/[id], /contractors/[id], /documents/[id], /engineering-changes/[id], /field/work/[id], /forms/run/[id], /knowledge/articles/[id], /knowledge/gaps/[id], /pages/[slug], /pm_am/plans/[id], /rca/[id], /reliability/assets/[id], /reliability/studies/[id], /safety/work_permit/[id], /settings/master/[entity], /shutdown/[id], /workforce/technicians/[userId]) resolves with valid param.

### 9.8 Search, Command Palette, accordion, recent/frequent
- T-X01: in-sidebar search filters items by label across groups.
- T-X02: Command Palette (Ctrl/Cmd+K) opens and searches pages.
- T-X03: accordion single-open (existing) preserved; multiple-open (proposed) gated.
- T-X04: recent/frequent block renders and dedupes.
- T-X05: deep-link highlighting (longest prefix match) works for child routes.

### 9.9 Layouts
- T-LY01: Desktop (>=1024px) sidebar expanded/collapsed.
- T-LY02: Tablet (768–1023px) compact sidebar.
- T-LY03: Mobile (<768px) bottom nav (if gated feature enabled) + drawer; no hidden required actions.

### 9.10 Role-based menu visibility
- T-RB01: Admin sees all permitted items.
- T-RB02: Role 5 Viewer sees only permitted items (UI visibility).
- T-RB03: permission-filtered results in search/palette.

### 9.11 Frontend guard vs backend authorization (separate categories)
- T-FG01: frontend route guard (routeIsBlocked) behavior matches baseline (fail-open).
- T-BA01: backend API authorization (requirePerm) unchanged (not re-audited; reported as not verified if not tested).
- T-DA01: data-level access (record ownership) reported separately (NOT VERIFIED unless tested).

## 10. Verification & Evidence Requirements

- Every test records Test ID, Route/Feature, Expected, Actual, Evidence, Status.
- Allowed statuses: PASS / FAIL / NOT VERIFIED / BLOCKED.
- No automatic conversion of NOT VERIFIED to PASS.
- Evidence must be verifiable (screenshot, log, test output, or source reference).
- Security gaps documented, not remediated, unless separately authorized.

## 11. Risks (Unresolved)

1. Group restructure may affect deep-link highlighting (longest-prefix match) — mitigate with tests T-X05.
2. Perm key mismatch risk — mitigate with automated set-equality check (Stage 1 gate).
3. UX regression (accordion, search, recent/frequent) — mitigate with T-X01..T-X05.
4. Mobile nav scope creep — mitigate by gating as separate feature.
5. D-07 accidental implementation — explicit checklist: do NOT move /asset-reliability/* owner in this phase.
6. Fail-closed accidental change — explicit checklist: fail-open unchanged.
7. Legacy route deletion — explicit checklist: no deletion.
8. Backend enforcement gaps remain NOT VERIFIED — not addressed in NAV-02.
9. Role 5 Viewer behavior must be verified with actual test evidence; not assumed.
10. Unrelated user changes must be preserved (git baseline recorded first).

## 12. Restrictions (reaffirmed)

- No URL or route changes.
- No database, API, authentication, role, or permission key changes.
- No D-07 ownership change.
- No fail-open to fail-closed change.
- No legacy deletion or redirect changes.
- No production deployment.
- No automatic conversion of NOT VERIFIED to PASS.
- No source code changes until the project owner explicitly approves the final revised plan and authorizes Phase 1.

## 13. Authorization Required Before Implementation

This plan does NOT authorize implementation. The project owner must:
1. Review this revised plan.
2. Approve scope (in-scope items) and explicitly exclude out-of-scope items.
3. Authorize Stage 0/Phase 1 start.

No source code changes until authorization is recorded.

---

**DRAFT — PENDING USER REVIEW / AUTHORIZATION**

No source code modified. No implementation performed. Awaiting review and explicit authorization. No NAV-02 implementation authorized by this document.