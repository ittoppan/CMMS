# NAV018_FINAL_EVIDENCE_VALIDATION.md
## CMMS-TPT — Final Evidence Validation (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY — DOCUMENTATION ONLY
Predecessors: `NAV018_RECONCILIATION_REPORT.md`, `NAV018_ROUTE_TO_MENU_MAP.csv`, `NAV018_DECISION_REGISTER.md`, `NAV018_VALIDATION_REPORT.md`.

Purpose: final evidence-based validation of every correction applied during NAV-01.8 reconciliation, using only verifiable artifacts. No source code, route, DB, API, auth, role, permission, or deployment changes were made.

Status legend:
- **PASS** — evidence exists and verified.
- **FAIL** — conflict found.
- **NOT VERIFIED** — insufficient evidence.

---

## A. Dynamic Route Parent Verification

Check: all 19 dynamic routes have a verified parent route.

Method: enumerated routes containing `[` in `NAV018_ROUTE_TO_MENU_MAP.csv`; checked `parent_route` non-empty and present in the 263-route set.

| # | Dynamic route | Parent route | Parent exists in route set | Status |
|---:|---|---|---|---|
| 1 | /asset-reliability/[id] | /asset-reliability | Yes | PASS |
| 2 | /calibration/instruments/[id] | /calibration/instruments | Yes | PASS |
| 3 | /calibration/run/[id] | /calibration | Yes | PASS |
| 4 | /contractors/[id] | /contractors | Yes | PASS |
| 5 | /documents/[id] | /documents | Yes | PASS |
| 6 | /engineering-changes/[id] | /engineering-changes | Yes | PASS |
| 7 | /field/work/[id] | /field | Yes | PASS |
| 8 | /forms/run/[id] | /forms | Yes | PASS |
| 9 | /knowledge/articles/[id] | /knowledge/articles | Yes | PASS |
| 10 | /knowledge/gaps/[id] | /knowledge/gaps | Yes | PASS |
| 11 | /pages/[slug] | /pages | Yes | PASS |
| 12 | /pm_am/plans/[id] | /pm_am | Yes | PASS |
| 13 | /rca/[id] | /rca | Yes | PASS |
| 14 | /reliability/assets/[id] | /reliability/assets | Yes | PASS |
| 15 | /reliability/studies/[id] | /reliability/studies | Yes | PASS |
| 16 | /safety/work_permit/[id] | /safety/work_permit | Yes | PASS |
| 17 | /settings/master/[entity] | /settings | Yes | PASS |
| 18 | /shutdown/[id] | /shutdown | Yes | PASS |
| 19 | /workforce/technicians/[userId] | /workforce/technicians | Yes | PASS |

Result: 19/19 PASS.

**Conflict — /editor (static route):** parent_route = `UNKNOWN (no verified single parent route; section System & Settings)`. Backend mapping verified: menu_module_map.php maps editor → settings. Frontend route guard verified independently via prefix match in route-perms.ts (System group pathPrefixes includes /editor). Permission inheritance is NOT inferred from backend mapping. Status: **NOT VERIFIED** (parent only).

---

## B. Route Ownership Separation

Check: Primary Sidebar Owner separated from Route Classification; Auth/Utility/Hidden-System/Legacy have explicit disposition; not every route treated as sidebar menu.

Evidence:
- CSV `menu_visibility`: Primary 63, Secondary 78, None 122 (total 263).
- CSV `classification`: 10 distinct values (Primary Sidebar 63, Secondary Menu 78, Child Page 50, Create/Edit Page 29, Detail Page 19, Legacy/Alias 12, Utility Page 5, Needs Investigation 4, Hidden/System 2, Auth Page 1).
- CSV `decision`: KEEP 231, KEEP OUTSIDE SIDEBAR 8, LEGACY CANDIDATE 12, INVESTIGATE 4, MOVE 6, CROSS-LINK 2 (total 263).
- Outside-sidebar explicit list: /, /login, /install, /onboarding, /change-password, /profile, /scan, /sync-center (8).
- Legacy explicit list: 12 (11 Redirect + 1 Deprecation Candidate /tv).

| Check | Status |
|---|---|
| Primary sidebar owner separated from classification | PASS (distinct columns primary_owner vs classification) |
| Auth/Utility/Hidden-System/Legacy have explicit disposition | PASS (disposition column + §5.4 of validation report) |
| Not every route treated as sidebar menu | PASS (122 routes have menu_visibility = None) |

---

## C. Decision Register (D-01..D-23)

Check: count and unresolved decisions match `NAV018_DECISION_REGISTER.md`.

Evidence: register contains D-01 through D-23 (D-23 added during reconciliation for /register). Unresolved questions section lists 5 items.

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Decisions registered | 23 | 23 | PASS |
| Unresolved decisions | 5 | 5 | PASS |
| Every unmapped route has disposition | 14 | 14 | PASS |

**Unresolved decisions (verified against register):**
1. Deprecate /repair-request, /my-repairs, /tv, /alert-center, /predictive-maintenance, /spare-reorder? (D-12, D-13, D-15–D-18)
2. Merge /assets into /asset_registry? (D-08)
3. Change fail-open route guard to fail-closed for unmapped routes? (D-21)
4. Whether to add a "Field & Mobile" group (D-19)
5. Final Thai labels and icon choices (i18n) for NAV-02

**Additional unresolved technical items (not D-decisions):** /editor parent UNKNOWN; /assets & /assets/create backend read scoping unverified.

---

## D. Deliverables (Created vs Updated)

Check: 6 original deliverables + CSV identified; Created/Updated separated per fact.

| File | Origin | Reconciliation action | Final status |
|---|---|---|---|
| NAV018_FINAL_MENU_MAPPING.md | Created | Updated (§4.4, §4.5, §5, §9) | Updated |
| NAV018_ROUTE_TO_MENU_MAP.csv | Created | Updated (/register, 5 parent/perm fixes, legacy_type) | Updated |
| NAV018_DECISION_REGISTER.md | Created | Updated (D-14, D-19, D-23) | Updated |
| NAV018_PERMISSION_IMPACT.md | Created | Updated (§3.1) | Updated |
| NAV018_UX_NAVIGATION_SPEC.md | Created | None | Unchanged |
| NAV018_VALIDATION_REPORT.md | Created | Updated (this correction) | Updated |
| NAV018_RECONCILIATION_REPORT.md | — | Created | Created |
| NAV018_FINAL_EVIDENCE_VALIDATION.md | — | Created | Created |
| NAV018_FINAL_CHANGELOG.md | — | Created | Created |
| NAV018_FINAL_ACCEPTANCE_REPORT.md | — | Created | Created |
| NAV018_FINAL_RECONCILIATION_SIGNOFF.md | — | Created | Created |

Evidence: `NAV018_RECONCILIATION_REPORT.md` §2 lists each updated file and change; git status confirms all 8 files present as untracked.

---

## E. Permission Preservation (CSV vs Source Code)

Check: compare Permission Keys in CSV with source code; report Added/Removed/Renamed/Unverified. "No code touched" is NOT used as sole evidence.

Method: extracted all `perm:` values from `frontend/components/dashboard/sidebar-nav.tsx` (141 hrefs → 131 distinct) and compared as sets against CSV `permission_key` for rows where `menu_visibility ∈ {Primary, Secondary}` (131 distinct).

| Category | Count | Evidence |
|---|---:|---|
| Added | 0 | No new perm keys in CSV vs source |
| Removed | 0 | All 131 sidebar perm keys present in CSV |
| Renamed | 0 | Set equality exact (0 diff both directions) |
| Unverified (backend enforcement) | 6 groups | See below |

**Set-equality result:** sidebar file 131 == CSV sidebar 131; `sidebar \ csv = ∅`; `csv \ sidebar = ∅`.

**Source evidence cited:**
- `frontend/components/dashboard/sidebar-nav.tsx` — 141 `perm:` entries, 131 distinct keys.
- `frontend/lib/route-perms.ts` — exact + prefix derivation from NAV_GROUPS; fail-open policy documented.
- `src/helpers/menu_module_map.php` line 169 — `'editor' => 'settings'`.
- `src/menu_catalog.php` line 89 — `iot/condition` key.
- `frontend/lib/dashboard-registry.ts` line 73 — `perm: "iot/condition"`.

**Unverified items (NOT VERIFIED, not removed):**
1. 14 unmapped routes: no frontend route-level guard (fail-open); some lack `API_ENDPOINT_MENU_KEYS` entry (/scan, /tv, /sync-center, /alert-center) — backend enforcement not separately verified.
2. /assets, /assets/create: navigation parent = /asset_registry; frontend route guard VERIFIED via prefix match in route-perms.ts (Asset Management group pathPrefixes includes /assets); no dedicated backend key; backend read scoping = NOT VERIFIED.
3. /editor: backend mapping editor→settings verified (menu_module_map.php L169); frontend route guard VERIFIED independently via prefix match in route-perms.ts (System group pathPrefixes includes /editor); parent route = NOT VERIFIED (UNKNOWN). Permission inheritance NOT inferred from backend mapping.
4. /home: re-export of /dashboard/my; fail-open GAP; no route guard.
5. Dynamic detail routes (/rca/[id], /reliability/assets/[id], etc.): inherit parent permission via prefix; backend record-level ownership (user.sub scoping) not separately verified.
6. EXTRA_MENU_HREFS (/field/work, /asset-reliability/profile, /rca/new) not in NAV_GROUPS items → rely on prefix guard only.

---

## F. Final Validation Summary

| # | Check | Status |
|---:|---|---|
| 1 | All 263 routes mapped | PASS |
| 2 | Every route has exactly one Primary Owner or justified outside-sidebar status | PASS |
| 3 | Every dynamic route inherits verified parent ownership | PASS (19/19) |
| 4 | /editor parent route existence vs permission inheritance distinguished | NOT VERIFIED (parent UNKNOWN; permission inheritance NOT inferred from backend mapping) |
| 5 | Every existing permission key preserved (Added/Removed/Renamed = 0) | PASS |
| 6 | Security gaps documented (not remediated) | NOT VERIFIED (14 unmapped + inherited routes) |
| 7 | Every duplicate candidate has explicit decision or pending | PASS |
| 8 | Every unmapped route has documented disposition | PASS (14/14) |
| 9 | All 14 candidate groups evaluated → 12 final | PASS |
| 10 | All menu duplication documented | PASS |
| 11 | All unresolved questions listed | PASS (5 decisions + 2 technical) |
| 12 | All documentation files generated | PASS |
| 13 | Route ownership separated from classification | PASS |
| 14 | Auth/Utility/Hidden-System/Legacy disposition explicit | PASS |
| 15 | Deliverables Created/Updated separated | PASS |

---

## G. Items Still NOT VERIFIED (carried forward)

1. /editor single parent route (no verified parent).
2. Backend enforcement (API_ENDPOINT_MENU_KEYS / requirePerm) for 14 unmapped routes and inherited routes (/assets, /editor, /home).
3. Dynamic detail route record-level ownership (user.sub scoping) in backend.
4. /assets, /assets/create backend read scoping (no dedicated key).
5. /home fail-open gap (not under /dashboard prefix).
6. EXTRA_MENU_HREFS backend enforcement.
7. D-07 cross-link /asset-reliability/* is Proposed IA only (NOT VERIFIED as implemented; current source sidebar lists /asset-reliability/* under Reliability group).
8. Classification counts updated: Legacy/Alias 12, Create/Edit Page 29 (3 redirect edit pages reclassified).

These are documented security/ownership gaps, not failures of the NAV-01.8 documentation reconciliation. They require future-phase work with explicit user approval (see NAV018_PERMISSION_IMPACT.md §4–§5).

---

**NAV-01.8 FINAL EVIDENCE VALIDATION — COMPLETE.**

No source code, route, URL, DB, API, auth, role, permission, or deployment changes were made. Awaiting user review / approval. NAV-02 not started.