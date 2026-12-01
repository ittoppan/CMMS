# NAV018_PERMISSION_IMPACT.md
## CMMS-TPT — Permission Impact Analysis (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY

## 1. Verification: no permission changes in this phase

- Permission key names: **unchanged** (no rename, no removal, no addition).
- Permission mapping (sidebar item → perm): **unchanged** (carried verbatim from NAV_GROUPS).
- `route-perms.ts` (exact + prefix derivation): **unchanged**.
- `useMenuPermission.ts`: **unchanged**.
- `api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()`: **unchanged**.
- Role definitions and role 5 viewer read-only: **unchanged**.
- Backend API authorization: **unchanged**.

## 2. Existing permission keys preserved (by group)

Permission keys are listed per final group. Each sidebar item keeps its current `perm`.

### Overview
dashboard, repair/my_tasks, notifications

### Maintenance Operations
repair, repair/request, repair/assign, repair/tracking, field, repair/workload, repair/kanban, repair/history, approval, forms, forms/designer

### Maintenance Planning
pm_am, pm_am/calendar, pm_am/checksheet, pm_am/create, inspections, pm_am/batch_schedule, inspections/run, inspections/templates, field/plan, planning, planning/calendar, shutdown, process_flows

### Asset Management
asset_registry, qr-sheet, equipment_borrowing, asset_reliability, asset_reliability/critical, asset_reliability/lifecycle, asset_reliability/aging, asset_reliability/replacement, asset_reliability/overhaul, asset_reliability/data-quality, asset_reliability/reports, asset_reliability/config, asset_registry/bom_tree, asset_registry/criticality

### Reliability & RCA
reliability, reliability/assets, reliability/failure-modes, reliability/bad-actors, mtbf_mttr, rca, reliability/trend, reliability/weibull, reliability/pm-effectiveness, reliability/growth, reliability/studies, reliability/data-quality, reliability/config, rca/events, rca/taxonomy

### Calibration
calibration, calibration/instruments, calibration/plans, calibration/schedule, calibration/certificates, calibration/dashboard, calibration/standards, calibration/procedures, calibration/oot, calibration/reports, calibration/data-quality, calibration/mobile, calibration/config, calibration/po, calibration/tracking

### Spare Parts & Inventory
spare_parts, spare_parts/balances, spare_parts/issue_center, suppliers, spare_parts/overview, spare_parts/returns, spare_parts/stock_take, spare_parts/sage_shipments, spare_parts/sage_po, spare_parts/sage_sync, spare_parts/optimization, contractor, contractor/work

### Supervisor
supervisor, supervisor/queue, supervisor/review, supervisor/plan, supervisor/verify

### Workforce
workforce, workforce/technicians, workforce/skills, workforce/certifications, workforce/training, workforce/capacity, workforce/shifts, workforce/crews, workforce/conflicts, workforce/mine

### Analytics & Reports
analytics, reports, reports/monthly_pdf, andon-board, cost, budget, reports/export_excel, reports/import_excel

### Knowledge & Documents
knowledge, knowledge/search, knowledge/articles, document_control/overview, engineering_change/overview, safety/work_permit, iot/monitor, knowledge/articles/create, knowledge/gaps, knowledge/reviews, knowledge/categories, knowledge/usage, manuals

### System
audit_log, editor/builder, feedback, notifications/history, pages, register, roles, settings, settings/notifications, system_health, users

Total distinct perm keys in sidebar: 100+ (unchanged).

## 3. Permission gaps (14 unmapped routes — no route-level guard)

These routes are not in NAV_GROUPS → `route-perms.ts` returns null → fail-open (no frontend guard). Documented as security risk; **not fixed in this phase**.

| # | Route | Disposition (final) | Backend note |
|---:|---|---|---|
| 1 | / | Hidden/System (outside sidebar) | Public landing; verify no sensitive data |
| 2 | /login | Auth Page | Auth entry |
| 3 | /install | Utility Page (outside sidebar) | PWA install |
| 4 | /onboarding | Hidden/System | First-run |
| 5 | /change-password | Utility Page (outside sidebar) | Self-service |
| 6 | /profile | Utility Page (outside sidebar) | Header menu |
| 7 | /my-repairs | INVESTIGATE | Possible duplicate; backend read scoped? verify |
| 8 | /predictive-maintenance | INVESTIGATE | Overlap; backend read scoped? verify |
| 9 | /repair-request | LEGACY CANDIDATE | Redirect to /repair/request |
| 10 | /scan | Utility Page (outside sidebar) | QR scan; backend ownership verify |
| 11 | /spare-reorder | INVESTIGATE | Overlap; backend read scoped? verify |
| 12 | /sync-center | Utility Page (outside sidebar) | PWA sync; backend verify |
| 13 | /tv | LEGACY CANDIDATE | Wallboard variant |
| 14 | /alert-center | INVESTIGATE | Possible duplicate of /notifications |

## 3.1 Missing parent / permission verification (5 routes)

Verified against source code (no new permission keys created; no source changes).

| Route | Verified parent route | Permission key (source) | Status |
|---|---|---|---|
| /assets | /asset_registry (breadcrumb in assets/page.tsx) | No dedicated backend key. Frontend route guard VERIFIED via prefix match in route-perms.ts (Asset Management group pathPrefixes includes /assets; union of group perms). Backend read scoping = NOT VERIFIED. | Navigation parent VERIFIED; Frontend guard VERIFIED (prefix); Backend key NONE; Backend read scoping NOT VERIFIED |
| /assets/create | /asset_registry (breadcrumb in assets/create/page.tsx) | No dedicated backend key. Frontend route guard VERIFIED via prefix match in route-perms.ts (Asset Management group pathPrefixes includes /assets). Backend read scoping = NOT VERIFIED. | Navigation parent VERIFIED; Frontend guard VERIFIED (prefix); Backend key NONE; Backend read scoping NOT VERIFIED |
| /editor | UNKNOWN — no single verified parent route (section System & Settings); breadcrumbs point to section, not a route | Backend mapping: editor → settings (menu_module_map.php L169). Frontend route guard VERIFIED independently via prefix match in route-perms.ts (System group pathPrefixes includes /editor; union of group perms; fail-open policy applies). Parent route = UNKNOWN (not proven). | Backend mapping VERIFIED; Frontend guard VERIFIED (prefix); Parent route NOT VERIFIED |
| /home | /dashboard/my (re-export: `export { default } from "../dashboard/my/page"`) | N/A — fail-open GAP; no route guard (not under /dashboard prefix) | VERIFIED (re-export) |
| /iot/condition | /iot/monitor (breadcrumb + iot/monitor link in page) | iot/condition (src/menu_catalog.php + menu_module_map; dashboard-registry perm) | VERIFIED |

### 3.2 Frontend route guard vs Backend API authorization (separation)

NAV-01.8 does not change either layer. The two are tracked separately:

| Layer | Mechanism | Scope in this phase | Status |
|---|---|---|---|
| Frontend route guard | `route-perms.ts` exact + prefix derivation from NAV_GROUPS; fail-open on unknown | Documented; no change | Unchanged |
| Backend API authorization | `api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()` (E11-1/E11-2) | Not re-audited here | Unchanged (not verified in this phase) |

Rules applied:
- Sidebar visibility is NOT backend authorization.
- Inherited permission via prefix is NOT treated as verified unless source evidence exists (see §3.1).
- Read API enforcement and record-level ownership (user.sub scoping) on dynamic detail routes are NOT VERIFIED.

## 4. Additional security findings (separate report, not fixed)

1. Unmapped routes have no frontend route-level guard (fail-open). The frontend route guard does not enforce a permission check for these unmapped routes. Actual backend authorization and data access restrictions have not been verified.
2. Some unmapped routes may lack explicit `API_ENDPOINT_MENU_KEYS` entry (e.g. /scan, /tv, /sync-center) — backend may not enforce. Requires backend audit.
3. Dynamic detail routes (/rca/[id], /reliability/assets/[id], etc.) inherit parent permission via prefix matching, but backend record-level ownership (user.sub scoping) must be separately verified.
4. Fail-open policy means a missing perm key → allowed. Defense-in-depth relies on E11-2 `requirePerm()` for writes only; reads may be exposed.
5. `EXTRA_MENU_HREFS` (/field/work, /asset-reliability/profile, /rca/new) are not in NAV_GROUPS items → rely on prefix guard only.

## 5. Recommendations (for future phases, not applied)

- Add unmapped routes to NAV_GROUPS (or a "Hidden/System" group) so route-perms gates them.
- Add explicit `requirePerm()` to read endpoints for unmapped routes where needed.
- Consider changing fail-open to fail-closed for unknown routes (breaking change — needs approval).
- Verify backend ownership scoping on detail routes.
- Verify backend enforcement for /scan, /tv, /sync-center, /alert-center.