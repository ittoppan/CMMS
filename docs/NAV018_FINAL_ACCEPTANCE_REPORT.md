# NAV018_FINAL_ACCEPTANCE_REPORT.md
## CMMS-TPT — Final Acceptance Report (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY — DOCUMENTATION ONLY
Status: **PENDING USER REVIEW / APPROVAL**

Source of truth: `docs/NAV018_ROUTE_TO_MENU_MAP.csv` (263 rows) + `frontend/app/` (263 routes) + `frontend/components/dashboard/sidebar-nav.tsx` (141 hrefs) + `src/helpers/menu_module_map.php` + `src/menu_catalog.php` + `frontend/lib/dashboard-registry.ts`.

No source code, route, URL, database, API, authentication, authorization, role, permission, or deployment changes were made in this phase.

---

## 1. Executive Summary

NAV-01.8 documentation reconciliation is complete. All 9 deliverable documents have been reviewed against the actual repository (source code + CSV) and reconciled. Final counts: 263 routes (244 static / 19 dynamic), 141 sidebar hrefs (63 primary / 78 secondary), 12 navigation groups, 8 outside-sidebar entries, 12 legacy candidates, 14 permission gaps, 23 decisions (D-01..D-23), 131 distinct permission keys preserved (Added 0 / Removed 0 / Renamed 0). Six items remain NOT VERIFIED (backend enforcement, /editor parent, etc.). NAV-02 has NOT been started. Awaiting explicit user approval.

## 2. Project Scope

In scope: documentation only under `docs/` (9 files). Out of scope: source code, routes, URLs, database, API, auth, roles, permissions, UX/UI implementation, deploy, production. No NAV-02 work performed.

## 3. Source of Truth

- `frontend/app/` — 263 routes (244 static + 19 dynamic), verified by file enumeration.
- `frontend/components/dashboard/sidebar-nav.tsx` — 141 unique hrefs, 131 distinct perm keys.
- `frontend/lib/route-perms.ts` — exact + prefix derivation, fail-open policy.
- `frontend/lib/useMenuPermission.ts` — unchanged.
- `src/helpers/api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()` — unchanged (not re-audited for enforcement).
- `src/helpers/menu_module_map.php` — `editor → settings` (line 169).
- `src/menu_catalog.php` — `iot/condition` key (line 89).
- `frontend/lib/dashboard-registry.ts` — `perm: iot/condition` (line 73).
- `docs/NAV018_ROUTE_TO_MENU_MAP.csv` — 263 rows, 12 columns.

## 4. Route Inventory Validation

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Total routes | 263 | 263 | PASS |
| Static routes | 244 | 244 | PASS |
| Dynamic routes | 19 | 19 | PASS |
| Unique routes in CSV | 263 | 263 | PASS |
| Duplicates | 0 | 0 | PASS |

## 5. Sidebar and Navigation Validation

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Existing sidebar unique hrefs | 141 | 141 | PASS |
| Primary sidebar entries | 63 | 63 | PASS |
| Secondary sidebar entries | 78 | 78 | PASS |
| Navigation groups | 12 | 12 | PASS |
| Outside sidebar (KEEP OUTSIDE SIDEBAR) | 8 | 8 | PASS |
| Sidebar hrefs resolving to real pages | 141 | 141 | PASS |

## 6. Decision Register Validation

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Decisions registered (D-01..D-23) | 23 | 23 | PASS |
| KEEP | 231 | 231 | PASS |
| MOVE | 6 | 6 | PASS |
| KEEP OUTSIDE SIDEBAR | 8 | 8 | PASS |
| LEGACY CANDIDATE | 12 | 12 | PASS |
| INVESTIGATE | 4 | 4 | PASS |
| CROSS-LINK | 2 | 2 | PASS |
| Total | 263 | 263 | PASS |

MOVE routes: /dashboard, /manuals, /manuals/create, /manuals/edit, /notifications, /repair/my_tasks.
INVESTIGATE routes: /my-repairs, /alert-center, /predictive-maintenance, /spare-reorder.

## 7. Classification Validation

| Classification | Count | Status |
|---|---:|---|
| Primary Sidebar | 63 | PASS |
| Secondary Menu | 78 | PASS |
| Child Page | 50 | PASS |
| Create/Edit Page | 29 | PASS |
| Detail Page | 19 | PASS |
| Legacy/Alias | 12 | PASS |
| Utility Page | 5 | PASS |
| Needs Investigation | 4 | PASS |
| Hidden/System | 2 | PASS |
| Auth Page | 1 | PASS |
| Total | 263 | PASS |

Legacy/Alias = 12 (11 Redirect + 1 Deprecation Candidate /tv). Create/Edit Page = 29 (3 redirect edit pages reclassified to Legacy/Alias).

## 8. Permission Preservation Validation

| Category | Count | Status |
|---|---:|---|
| Added (new perm keys) | 0 | PASS |
| Removed | 0 | PASS |
| Renamed | 0 | PASS |
| Distinct perm keys in sidebar (source) | 131 | PASS |
| Distinct perm keys in CSV (sidebar items) | 131 | PASS |
| Set equality (source vs CSV) | 0 diff both ways | PASS |

Backend enforcement for 14 unmapped + inherited routes: NOT VERIFIED (documented, not fixed).

## 9. Security Findings

1. 14 unmapped routes have no frontend route-level guard (fail-open); some lack `API_ENDPOINT_MENU_KEYS` entry (/scan, /tv, /sync-center, /alert-center) — backend enforcement not separately verified.
2. /assets, /assets/create: no dedicated backend permission key; frontend guard inherited via prefix /assets; backend read scoping not separately verified.
3. /editor: permission inherited via System group prefix; backend maps editor→settings; parent route UNKNOWN.
4. /home: re-export of /dashboard/my; fail-open GAP; no route guard (not under /dashboard prefix).
5. Dynamic detail routes: inherit parent permission via prefix; backend record-level ownership (user.sub scoping) not separately verified.
6. EXTRA_MENU_HREFS (/field/work, /asset-reliability/profile, /rca/new): rely on prefix guard only.
7. Fail-open policy unchanged; changing to fail-closed is a separate, breaking change requiring approval.

## 10. Current vs Proposed Ownership

- Current Source State: `/asset-reliability/*` is listed under Reliability & RCA in `sidebar-nav.tsx` (nav.reliability group). Current owner = Reliability & RCA.
- Proposed NAV-02 State: primary owner = Asset Management; Reliability entries become contextual cross-links. Status = NOT IMPLEMENTED / PENDING APPROVAL. NAV-02 not started.
- Documentation (D-07) corrected to mark cross-link as Proposed IA, not Source-verified. No sidebar source code changed.

## 11. Parent Route Verification

- Dynamic routes: 19/19 parents resolve to real routes (PASS).
- /editor: parent = UNKNOWN (NOT VERIFIED). Permission inherited via System group prefix; backend maps editor→settings.
- /assets, /assets/create: parent = /asset_registry (breadcrumb evidence); permission inherited (no dedicated backend key).
- /home: re-export of /dashboard/my; fail-open GAP.
- /iot/condition: parent = /iot/monitor; permission key `iot/condition` verified in menu_catalog.php + dashboard-registry.ts.

## 12. Deliverables Status

| File | Origin | Final status |
|---|---|---|
| NAV018_FINAL_MENU_MAPPING.md | Created | Updated |
| NAV018_ROUTE_TO_MENU_MAP.csv | Created | Updated |
| NAV018_DECISION_REGISTER.md | Created | Updated |
| NAV018_PERMISSION_IMPACT.md | Created | Updated |
| NAV018_UX_NAVIGATION_SPEC.md | Created | Unchanged |
| NAV018_VALIDATION_REPORT.md | Created | Updated |
| NAV018_RECONCILIATION_REPORT.md | Created | Created |
| NAV018_FINAL_EVIDENCE_VALIDATION.md | Created | Created |
| NAV018_FINAL_CHANGELOG.md | Created | Created |
| NAV018_FINAL_ACCEPTANCE_REPORT.md | — | Created (this file) |
| NAV018_FINAL_RECONCILIATION_SIGNOFF.md | — | Created |

Total: 11 NAV-01.8 deliverable files (7 original NAV-01.8 documents + 2 additional reconciliation documents + 2 final acceptance documents).

## 13. Outstanding Issues

1. Deprecation decisions for /repair-request, /my-repairs, /tv, /alert-center, /predictive-maintenance, /spare-reorder (D-12, D-13, D-15–D-18) — pending user approval.
2. Merge /assets into /asset_registry? (D-08) — pending.
3. Fail-open route guard policy for 14 unmapped routes (D-21) — breaking change, needs approval.
4. Whether to add a "Field & Mobile" group (D-19) — pending.
5. Final Thai labels and icon choices (i18n) for NAV-02.
6. /editor parent route UNKNOWN.
7. /assets, /assets/create backend read scoping unverified.
8. D-07 cross-link not yet implemented in source.
9. Backend enforcement for unmapped/inherited routes NOT VERIFIED.

## 14. Acceptance Checklist

| Gate | Requirement | Status |
|---|---|---|
| G01 | Route Inventory Consistent | PASS |
| G02 | Sidebar Count Consistent | PASS |
| G03 | Decision Count Consistent | PASS |
| G04 | Classification Count Consistent | PASS |
| G05 | D-07 Current/Proposed Correct | PASS |
| G06 | Permission Key Set Preserved | PASS |
| G07 | Parent Route Existence vs Permission Inheritance Distinguished | PASS (parent existence 19/19; permission inheritance NOT VERIFIED for /editor, /assets, /home) |
| G08 | Security Gaps Documented (not remediated) | PASS |
| G09 | Outside Sidebar / Legacy Consistent | PASS |
| G10 | Deliverables and Changelog Consistent | PASS |
| G11 | UX Existing/Proposed Separated | PASS |
| G12 | All 9 Pre-Acceptance Deliverables Reconciled | PASS |
| G13 | Final Acceptance Report Created | PASS |
| G14 | Final Sign-off Document Created | PASS |
| G15 | No Unauthorized Source Changes | PASS |

## 15. Final Recommendation

NAV-01.8 documentation reconciliation is complete and consistent with source code and CSV evidence. All counts verified. Permission keys preserved (0 added/removed/renamed). Six items remain NOT VERIFIED and are documented as security/ownership gaps for future-phase work. NAV-02 has NOT been started.

**Status: PENDING USER REVIEW / APPROVAL**

No implementation, no NAV-02, no source code changes until explicit user approval.