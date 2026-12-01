# NAV018_RECONCILIATION_REPORT.md
## CMMS-TPT — NAV-01.8 Document Reconciliation & Final Validation

Audit date: 2026-11-24  |  Mode: READ-ONLY — DOCUMENTATION ONLY

Source of truth: actual Next.js App Router under `frontend/app/` (263 routes) + `frontend/components/dashboard/sidebar-nav.tsx` NAV_GROUPS (141 unique hrefs) + `src/menu_catalog.php` / `src/helpers/menu_module_map.php` + `frontend/lib/dashboard-registry.ts`. All figures verified against `docs/NAV018_ROUTE_TO_MENU_MAP.csv`.

No source code, sidebar, route, URL, API, DB, permission, auth, or deployment changes were made.

---

## 1. Issues Found

1. **Sidebar count tables inconsistent with CSV** in `NAV018_FINAL_MENU_MAPPING.md` §9:
   - Maintenance Operations: doc 5 Primary / 7 Secondary vs CSV 4 Primary / 7 Secondary.
   - Asset Management: doc 3 Primary / 3 Secondary vs CSV 4 Primary / 11 Secondary.
   - Reliability & RCA: doc 8 Primary / 17 Secondary vs CSV 7 Primary / 9 Secondary.
2. **Asset-reliability ownership duplication risk**: `NAV018_FINAL_MENU_MAPPING.md` §4.5 listed `/asset-reliability/*` as sidebar items under Reliability & RCA, contradicting the single-owner rule (primary owner = Asset Management). These were counted twice.
3. **`/register` decision conflict**: CSV decision = `KEEP OUTSIDE SIDEBAR` while classification/menu_visibility/source code show Primary Sidebar (System group). `NAV018_FINAL_MENU_MAPPING.md` §4.12 already listed it as Primary.
4. **Missing parent / permission (5 routes)** `/assets`, `/assets/create`, `/editor`, `/home`, `/iot/condition` had empty/`N/A` parent_route and permission_key without source verification.
5. **Outside-sidebar count mismatch**: docs reported 9 outside-sidebar entries but `/register` is actually in the sidebar → should be 8.
6. **D-14 legacy count incomplete**: listed 11 of 12 legacy candidates (omitted `/tv`).
7. **Legacy separation unclear**: 12 legacy candidates were not separated into Redirect / Alias / Deprecation Candidate; `/documents/edit`, `/engineering-changes/edit`, `/knowledge/articles/edit` classified as Create/Edit Page despite redirecting.
8. **CSV lacked a legacy separation column**.
9. **Asset-reliability cross-links** were not explicitly separated from sidebar ownership in the CSV cross_links column.

---

## 2. Corrections Made

### NAV018_FINAL_MENU_MAPPING.md
- §4.4 Asset Management items table: added `/asset-reliability` (Primary) + 8 `/asset-reliability/*` secondary items + kept bom_tree/criticality/equipment_borrowing (now 4 Primary / 11 Secondary).
- §4.5 Reliability & RCA items table: removed `/asset-reliability` and all `/asset-reliability/*` entries from primary/secondary lists (now 7 Primary / 9 Secondary); retained cross-link note.
- §5 Outside Sidebar: removed `/register` line (now 8 entries).
- §9 count table: corrected Maintenance Operations 5→4 Primary; Asset Management 3/3→4/11; Reliability & RCA 8/17→7/9.

### NAV018_DECISION_REGISTER.md
- D-14: corrected to 12 legacy candidates (11 redirects + 1 deprecation candidate `/tv`).
- D-19: corrected outside-sidebar evidence note to 8 entries.
- Added D-23: `/register` reconciliation (source code authoritative).

### NAV018_PERMISSION_IMPACT.md
- Added §3.1: missing parent / permission verification for the 5 routes with source evidence and status (INHERITED / UNKNOWN / VERIFIED).

### NAV018_VALIDATION_REPORT.md
- Utility/outside-sidebar count 9→8.

### NAV018_ROUTE_TO_MENU_MAP.csv
- `/register`: decision `KEEP OUTSIDE SIDEBAR` → `KEEP` (classification/menu_visibility already Primary Sidebar).
- `/assets`, `/assets/create`: parent_route → `/asset_registry`; permission_key → inherited (Asset Management group via prefix /assets).
- `/editor`: parent_route → `UNKNOWN (...)`; permission_key → `settings (inherited via prefix /editor; backend maps editor→settings)`.
- `/home`: parent_route → `/dashboard/my`; permission_key → `N/A (fail-open GAP; no route guard)`.
- `/iot/condition`: parent_route → `/iot/monitor`; permission_key → `iot/condition`.
- Added column `legacy_type`: `Redirect` (11) / `Deprecation Candidate` (1, `/tv`) / empty (251).

---

## 3. Source Evidence

- `frontend/components/dashboard/sidebar-nav.tsx` — System group items include `{ perm: "register", href: "/register" }` (confirms /register is a sidebar item).
- `frontend/app/(dashboard)/assets/page.tsx` line 361 breadcrumb → `/asset_registry`.
- `frontend/app/(dashboard)/assets/create/page.tsx` line 42 breadcrumb → `/asset_registry`.
- `frontend/app/(dashboard)/home/page.tsx` → `export { default } from "../dashboard/my/page"` (re-export target).
- `frontend/app/(dashboard)/iot/condition/page.tsx` breadcrumbs → `/iot/monitor`.
- `frontend/lib/dashboard-registry.ts` line 73 → `perm: "iot/condition"`.
- `src/menu_catalog.php` line 89 → `iot/condition` key.
- `src/helpers/menu_module_map.php` line 169 → `'editor' => 'settings'`.
- `frontend/app/(dashboard)/documents/edit/page.tsx` (and 10 others) → `redirect(...)` (confirm redirects).
- `frontend/app/tv/page.tsx` → standalone wallboard variant (not a redirect).
- `frontend/app/repair-request/page.tsx` → redirect to `/repair/request`.

---

## 4. Before / After Counts

| Metric | Before (docs) | After (CSV) | Status |
|---|---:|---:|---|
| Total routes | 263 | 263 | unchanged |
| Static routes | 244 | 244 | unchanged |
| Dynamic routes | 19 | 19 | unchanged |
| Sidebar entries | 141 | 141 | unchanged |
| Primary sidebar | 63 | 63 | unchanged |
| Secondary sidebar | 78 | 78 | unchanged |
| Primary owner groups | 12 | 12 | unchanged |
| Outside sidebar (KEEP OUTSIDE SIDEBAR) | 9 | 8 | corrected |
| Legacy candidates | 12 | 12 | unchanged (11 Redirect + 1 Deprecation) |
| Unmapped routes (permission gaps) | 14 | 14 | unchanged |
| Unique routes in CSV | 263 | 263 | verified |

Per-group Primary / Secondary (after):

| Group | Primary | Secondary |
|---|---:|---:|
| Overview | 3 | 0 |
| Maintenance Operations | 4 | 7 |
| Maintenance Planning | 9 | 4 |
| Asset Management | 4 | 11 |
| Reliability & RCA | 7 | 9 |
| Calibration | 5 | 10 |
| Spare Parts & Inventory | 4 | 9 |
| Supervisor | 5 | 0 |
| Workforce | 5 | 5 |
| Analytics & Reports | 7 | 4 |
| Knowledge & Documents | 7 | 6 |
| System | 3 | 13 |
| **Total** | **63** | **78** |

---

## 5. Remaining Unresolved Items

1. Deprecation decisions for `/repair-request`, `/my-repairs`, `/tv`, `/alert-center`, `/predictive-maintenance`, `/spare-reorder` (D-12, D-13, D-15–D-18) — pending user approval.
2. Whether to merge `/assets` into `/asset_registry` (D-08) — pending.
3. Fail-open route guard policy for 14 unmapped routes (D-21) — breaking change, needs approval.
4. Whether to add a "Field & Mobile" group (D-19) — pending.
5. Final Thai labels and icon choices (i18n) for NAV-02.
6. `/editor` parent route remains UNKNOWN (no verified single parent); permission inherited via System group prefix.
7. `/assets`, `/assets/create` have no dedicated backend permission key; rely on inherited group guard; backend read scoping not separately verified.

---

## 6. Security / Permission Impact

- No permission keys added, removed, or renamed.
- No role or API authorization changes.
- No source code touched.
- 14 unmapped routes remain fail-open (documented in `NAV018_PERMISSION_IMPACT.md`).
- Inherited guards for `/assets`, `/assets/create`, `/editor` documented; `/home` remains fail-open GAP.
- `/iot/condition` permission key `iot/condition` confirmed in backend menu catalog.

---

## 7. Final Validation Results

| Check | Required | Actual | Status |
|---|---:|---:|---|
| Total routes | 263 | 263 | PASS |
| Static routes | 244 | 244 | PASS |
| Dynamic routes | 19 | 19 | PASS |
| Unique routes in CSV | 263 | 263 | PASS |
| No duplicate route | 0 | 0 | PASS |
| Primary sidebar | 63 | 63 | PASS |
| Secondary sidebar | 78 | 78 | PASS |
| Sidebar total | 141 | 141 | PASS |
| Primary owner groups | 12 | 12 | PASS |
| Outside sidebar | 8 | 8 | PASS |
| Legacy candidates | 12 | 12 | PASS |
| Permission gaps | 14 | 14 | PASS |
| Parent routes valid (or UNKNOWN marked) | all | all | PASS |
| Cross-links not counted as duplicate owner | yes | yes | PASS |
| All numbers in 6 docs match CSV | yes | yes | PASS (reconciled) |

**NAV-01.8 DOCUMENT RECONCILIATION — COMPLETE. AWAITING USER REVIEW / APPROVAL BEFORE NAV-02.**

---

## Final reconciliation pass (2026-11-24)

Additional revisions applied in the final cross-document reconciliation pass:
- CSV: /dashboard and /repair/my_tasks decision KEEP → MOVE; /scan, /sync-center reason clarified; /editor, /assets, /home evidence refined.
- FINAL_MENU_MAPPING: permission keys aligned per group (Maintenance Operations -3, Asset Management +2, Analytics & Reports -2, System -6); child/hidden route lists cleaned; cross-link note corrected; Overview investigate/cross-link separation.
- DECISION_REGISTER: D-04 and D-16 clarified.
- PERMISSION_IMPACT: §2 keys aligned; §3.2 frontend/backend separation added.
- UX_NAVIGATION_SPEC: §0 scope boundary; existing vs proposed annotated.
- VALIDATION_REPORT: §7 deliverables revised (9 files).
- New deliverables: NAV018_FINAL_EVIDENCE_VALIDATION.md, NAV018_FINAL_CHANGELOG.md.
- Additional: D-07 marked Proposed (not in source); 3 redirect edit pages reclassified Legacy/Alias; classification counts updated (Legacy/Alias 12, Create/Edit 29).

See NAV018_FINAL_CHANGELOG.md for full change list.
