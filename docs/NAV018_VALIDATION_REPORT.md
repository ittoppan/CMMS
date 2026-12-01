# NAV018_VALIDATION_REPORT.md
## CMMS-TPT — Validation Report (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY
Source of truth: `docs/NAV018_ROUTE_TO_MENU_MAP.csv` (263 rows) + `frontend/app/` (263 routes) + `frontend/components/dashboard/sidebar-nav.tsx` (141 hrefs).

Evidence basis: every status below is backed by a verifiable artifact (CSV row, source file, or count). No status is asserted without evidence.

---

## 1. Route coverage

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Total routes | 263 | 263 | PASS |
| Static routes | 244 | 244 | PASS |
| Dynamic routes | 19 | 19 | PASS |
| Unique routes in CSV | 263 | 263 | PASS |
| No route omitted | 263 | 263 | PASS |
| No route duplicated | — | 0 duplicates | PASS |

---

## 2. Sidebar reconciliation

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Existing sidebar unique hrefs | 141 | 141 | PASS |
| Primary sidebar entries | — | 63 | PASS |
| Secondary sidebar entries | — | 78 | PASS |
| Sidebar hrefs with no real page | 0 | 0 | PASS (all 141 resolve) |
| Distinct perm keys in sidebar (source) | — | 131 | PASS |
| Distinct perm keys in CSV (sidebar items) | — | 131 | PASS |
| Perm key set equality (source vs CSV) | exact match | 0 diff both ways | PASS (see §8) |

---

## 3. Special routes

| Check | Count | Status |
|---|---:|---|
| Unmapped routes (no sidebar link) addressed | 14 | PASS (all have disposition + permission gap doc) |
| Redirect pages accounted | 12 | PASS (11 Redirect + 1 Deprecation Candidate per legacy_type) |
| Re-export pages accounted | 1 (/home) | PASS |
| Legacy/alias candidates | 12 | PASS (see §5 disposition) |
| Needs investigation | 4 (/my-repairs, /alert-center, /predictive-maintenance, /spare-reorder) | PASS (documented) |
| Utility/outside-sidebar (KEEP OUTSIDE SIDEBAR) | 8 | PASS |

---

## 4. Dynamic route parent verification (19 routes)

All 19 dynamic routes have a non-empty `parent_route` in the CSV, and every parent resolves to an actual route in the 263-route set (verified programmatically: 0 unresolved). Permission key is inherited from the parent group in all cases.

| # | Dynamic route | Parent route (verified) | Permission key | Owner group | Status |
|---:|---|---|---|---|---|
| 1 | /asset-reliability/[id] | /asset-reliability | asset_reliability | Asset Management | PASS |
| 2 | /calibration/instruments/[id] | /calibration/instruments | calibration/instruments | Calibration | PASS |
| 3 | /calibration/run/[id] | /calibration | calibration | Calibration | PASS |
| 4 | /contractors/[id] | /contractors | contractor | Spare Parts & Inventory | PASS |
| 5 | /documents/[id] | /documents | document_control/overview | Knowledge & Documents | PASS |
| 6 | /engineering-changes/[id] | /engineering-changes | engineering_change/overview | Knowledge & Documents | PASS |
| 7 | /field/work/[id] | /field | field | Maintenance Operations | PASS |
| 8 | /forms/run/[id] | /forms | forms | Maintenance Operations | PASS |
| 9 | /knowledge/articles/[id] | /knowledge/articles | knowledge/articles | Knowledge & Documents | PASS |
| 10 | /knowledge/gaps/[id] | /knowledge/gaps | knowledge/gaps | Knowledge & Documents | PASS |
| 11 | /pages/[slug] | /pages | pages | System | PASS |
| 12 | /pm_am/plans/[id] | /pm_am | pm_am | Maintenance Planning | PASS |
| 13 | /rca/[id] | /rca | rca | Reliability & RCA | PASS |
| 14 | /reliability/assets/[id] | /reliability/assets | reliability/assets | Reliability & RCA | PASS |
| 15 | /reliability/studies/[id] | /reliability/studies | reliability/studies | Reliability & RCA | PASS |
| 16 | /safety/work_permit/[id] | /safety/work_permit | safety/work_permit | Knowledge & Documents | PASS |
| 17 | /settings/master/[entity] | /settings | settings | System | PASS |
| 18 | /shutdown/[id] | /shutdown | shutdown | Maintenance Planning | PASS |
| 19 | /workforce/technicians/[userId] | /workforce/technicians | workforce/technicians | Workforce | PASS |

**Dynamic route parent verification: 19/19 PASS** (all parents resolve to real routes).

**Conflict noted — /editor (static route, not dynamic):** parent_route = `UNKNOWN (no verified single parent route; section System & Settings)`. Backend mapping verified: `menu_module_map.php` maps `editor` → `settings`. Frontend route guard verified independently via prefix match in `route-perms.ts` (System group pathPrefixes includes /editor; union of group perms; fail-open policy applies). Parent route = NOT VERIFIED (no single parent proven). Status: **NOT VERIFIED** (parent only). Permission inheritance is NOT inferred from backend mapping.

---

## 5. Route ownership & classification

Primary Sidebar Owner is separated from Route Classification. Not every route is a sidebar menu item.

### 5.1 Menu visibility (source: CSV `menu_visibility`)

| Visibility | Count | Meaning |
|---|---:|---|
| Primary | 63 | Always-visible sidebar items |
| Secondary | 78 | Collapsed behind "show more" |
| None | 122 | Not a sidebar item (child/detail/create-edit/utility/auth/hidden/legacy) |
| **Total** | **263** | |

### 5.2 Classification distribution

| Classification | Count |
|---|---:|
| Primary Sidebar | 63 |
| Secondary Menu | 78 |
| Child Page | 50 |
| Create/Edit Page | 29 |
| Detail Page | 19 |
| Legacy/Alias | 12 |
| Utility Page | 5 |
| Needs Investigation | 4 |
| Hidden/System | 2 |
| Auth Page | 1 |
| **Total** | **263** |

### 5.3 Disposition distribution (source: CSV `decision`)

| Disposition | Count | Notes |
|---|---:|---|
| KEEP | 231 | Retained as-is (child/detail/create-edit/utility under parent) |
| KEEP OUTSIDE SIDEBAR | 8 | Auth/utility/mobile/PWA surfaces (/, /login, /install, /onboarding, /change-password, /profile, /scan, /sync-center) |
| LEGACY CANDIDATE | 12 | 11 server-side redirects + 1 deprecation candidate (/tv) |
| INVESTIGATE | 4 | /my-repairs, /alert-center, /predictive-maintenance, /spare-reorder |
| MOVE | 6 | Cross-group moves (/dashboard, /manuals, /manuals/create, /manuals/edit, /notifications, /repair/my_tasks) |
| CROSS-LINK | 2 | /assets↔/asset_registry, /reliability/*↔/asset-reliability/* |
| **Total** | **263** | |

### 5.4 Auth / Utility / Hidden-System / Legacy disposition (explicit)

| Category | Routes | Disposition |
|---|---|---|
| Auth Page | /login | KEEP OUTSIDE SIDEBAR (auth entry) |
| Hidden/System | /, /onboarding | KEEP OUTSIDE SIDEBAR |
| Utility Page | /install, /change-password, /profile, /scan, /sync-center | KEEP OUTSIDE SIDEBAR |
| Legacy/Alias | 12 routes classified Legacy/Alias (includes 3 reclassified redirect edit pages) | LEGACY CANDIDATE (11 Redirect + 1 Deprecation Candidate) |
| Needs Investigation | /my-repairs, /alert-center, /predictive-maintenance, /spare-reorder | INVESTIGATE |

Conclusion: 122 routes (46%) are not sidebar menu items. Ownership is by Primary Owner group + disposition, not by sidebar presence. No route is assumed to be a sidebar item without CSV `menu_visibility` evidence.

### 5.5 Primary owner groups (12) — verified distinct set

Analytics & Reports, Asset Management, Calibration, Knowledge & Documents, Maintenance Operations, Maintenance Planning, Overview, Reliability & RCA, Spare Parts & Inventory, Supervisor, System, Workforce. (12 groups; /asset-reliability/* primary owner = Asset Management, cross-linked from Reliability & RCA — not duplicate.)

---

## 6. Decision register

| Check | Count | Status |
|---|---:|---|
| Decisions registered | 23 (D-01..D-23) | PASS (D-23 added during reconciliation for /register) |
| Unresolved decisions (require user approval) | 5 | PASS (listed below) |
| Every duplicate candidate has explicit decision or pending | PASS | PASS |
| Every unmapped route has documented disposition | 14/14 | PASS |

**Unresolved decisions (from NAV018_DECISION_REGISTER.md):**
1. Deprecate /repair-request, /my-repairs, /tv, /alert-center, /predictive-maintenance, /spare-reorder? (D-12, D-13, D-15–D-18)
2. Merge /assets into /asset_registry? (D-08)
3. Change fail-open route guard to fail-closed for unmapped routes? (D-21) — breaking, needs approval
4. Whether to add a "Field & Mobile" group instead of keeping scan/sync/tv outside sidebar (D-19)
5. Final Thai labels and icon choices (i18n) for NAV-02

**Additional unresolved technical items (not D-decisions, from reconciliation):**
6. /editor parent route remains UNKNOWN (no verified single parent); permission inherited via System group prefix.
7. /assets, /assets/create: navigation parent = /asset_registry (breadcrumb); frontend route guard verified via prefix match in route-perms.ts (Asset Management group); no dedicated backend key; backend read scoping = NOT VERIFIED.

---

## 7. Deliverables

| File | Origin | Status |
|---|---|---|
| NAV018_FINAL_MENU_MAPPING.md | Created (NAV-01.8) | Revised (permission keys, child/hidden, cross-link note, ownership) |
| NAV018_ROUTE_TO_MENU_MAP.csv | Created (NAV-01.8) | Revised (/dashboard, /repair/my_tasks → MOVE; /scan, /sync-center reasons; /editor, /assets, /home evidence) |
| NAV018_DECISION_REGISTER.md | Created (NAV-01.8) | Revised (D-04, D-16 clarification; D-23 retained) |
| NAV018_PERMISSION_IMPACT.md | Created (NAV-01.8) | Revised (§2 keys aligned; §3.2 frontend/backend separation) |
| NAV018_UX_NAVIGATION_SPEC.md | Created (NAV-01.8) | Revised (§0 scope boundary; existing vs proposed) |
| NAV018_VALIDATION_REPORT.md | Created (NAV-01.8) | Revised (this pass) |
| NAV018_RECONCILIATION_REPORT.md | — | Created (reconciliation) |
| NAV018_FINAL_EVIDENCE_VALIDATION.md | — | New |
| NAV018_FINAL_CHANGELOG.md | — | New |
| NAV018_FINAL_ACCEPTANCE_REPORT.md | — | New (final acceptance) |
| NAV018_FINAL_RECONCILIATION_SIGNOFF.md | — | New (sign-off, pending approval) |

---

## 8. Permission preservation

Comparison performed between Permission Keys in CSV (sidebar items, 131 distinct) and source code (`sidebar-nav.tsx` NAV_GROUPS, 141 hrefs → 131 distinct perm keys). Method: extracted all `perm:` values from `sidebar-nav.tsx`, compared as sets against CSV `permission_key` for rows where `menu_visibility ∈ {Primary, Secondary}`.

| Category | Count | Detail |
|---|---:|---|
| Added (new perm keys) | 0 | No new permission keys introduced |
| Removed | 0 | All 131 sidebar perm keys carried verbatim |
| Renamed | 0 | No key renamed |
| Unverified (backend enforcement) | 14+ | See below |

**Evidence of preservation:**
- Sidebar perm set (131) == CSV sidebar perm set (131); diff = ∅ both directions.
- `route-perms.ts` unchanged (exact + prefix derivation from NAV_GROUPS).
- `useMenuPermission.ts` unchanged.
- `api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()` unchanged.
- Role definitions and role 5 viewer read-only unchanged.
- `menu_module_map.php` maps `editor` → `settings` (verified, line 169).
- `menu_catalog.php` contains `iot/condition` key (verified, line 89).
- `dashboard-registry.ts` perm `iot/condition` (verified, line 73).

**Unverified items (NOT verified, not removed):**
1. 14 unmapped routes have no frontend route-level guard (fail-open) and some lack `API_ENDPOINT_MENU_KEYS` entry (/scan, /tv, /sync-center, /alert-center) — backend enforcement not separately verified.
2. /assets, /assets/create: no dedicated backend permission key; frontend guard inherited via prefix /assets; backend read scoping not separately verified.
3. /editor: permission inherited via System group prefix; backend maps editor→settings; parent route UNKNOWN.
4. /home: re-export of /dashboard/my; fail-open GAP; no route guard (not under /dashboard prefix).
5. Dynamic detail routes (/rca/[id], /reliability/assets/[id], etc.): inherit parent permission via prefix matching; backend record-level ownership (user.sub scoping) not separately verified.
6. EXTRA_MENU_HREFS (/field/work, /asset-reliability/profile, /rca/new) not in NAV_GROUPS items → rely on prefix guard only.

**Conclusion on permission preservation:** No keys added/removed/renamed at the documentation level. Backend enforcement for unmapped/inherited routes is NOT VERIFIED (documented as security risk in NAV018_PERMISSION_IMPACT.md). "No code touched" is not used as evidence; the evidence is the set-equality check above plus cited source lines.

---

## 9. Safety verification

- No source code modified (sidebar-nav.tsx, route-perms.ts, useMenuPermission.ts, API, PHP, components all untouched).
- No routes created/deleted/renamed.
- No database changes.
- No authentication/role/permission key changes.
- No deploy/push performed.
- All changes limited to docs/.

---

## 10. Conclusion

Quality gates (NAV-01.8 §13) with final evidence status:

| # | Gate | Status |
|---:|---|---|
| 1 | All 263 routes mapped | PASS |
| 2 | Every route has exactly one Primary Owner or justified outside-sidebar status | PASS (12 groups; 8 outside-sidebar) |
| 3 | Every dynamic route inherits verified parent ownership | PASS (19/19; parents resolve) |
| 4 | Every existing permission key preserved | PASS (131/131 set equality; 0 added/removed/renamed) |
| 5 | Every duplicate candidate has explicit decision or pending status | PASS |
| 6 | Every unmapped route has documented disposition | PASS (14/14) |
| 7 | All 14 proposed groups evaluated | PASS (14 candidates → 12 final) |
| 8 | All menu duplication documented | PASS |
| 9 | All unresolved questions listed | PASS (5 decisions + 2 technical) |
| 10 | All documentation files generated | PASS (7 original + 2 reconciliation + 2 acceptance) |

**Open (NOT VERIFIED) items carried forward:**
- /editor parent route (UNKNOWN) — no single verified parent.
- Backend enforcement for 14 unmapped routes + inherited routes (/assets, /editor, /home) — not verified.
- Dynamic detail route record-level ownership (user.sub scoping) — not verified.

**NAV-01.8 FINAL MENU MAPPING — READY FOR USER REVIEW (with noted NOT VERIFIED items above)**

No implementation performed. Awaiting explicit user approval before NAV-02.