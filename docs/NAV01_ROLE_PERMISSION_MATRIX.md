# NAV01_ROLE_PERMISSION_MATRIX.md
## CMMS-TPT — Role / Permission Matrix (NAV-01)

Audit date: 2026-11-24  |  Sources: src/helpers/api_permissions.php, frontend/lib/useMenuPermission.ts, frontend/lib/route-perms.ts, src/menu_catalog.php, docs/MASTER_ROLE_PERMISSION_MATRIX.md

## 1. Permission model
- Sidebar visibility: `useMenuPermission().canShow(perm)` keyed by perm string (e.g. "repair", "calibration/instruments").
- Route guard: `route-perms.ts` derives RequiredPerms from NAV_GROUPS (exact + prefix). Unmapped routes → null → fail-open.
- API layer: `API_ENDPOINT_MENU_KEYS` map + `api_enforce_endpoint_permission()` (E11-1); explicit `requirePerm()` on write endpoints (E11-2).
- Role: numeric role id; role 5 = viewer (read-only). Admin = full.

## 2. Permission keys used in sidebar (grouped)

### Work orders group
dashboard, repair, repair/request, repair/assign, repair/my_tasks, repair/tracking, field, repair/workload, repair/kanban, repair/history, approval, forms, forms/designer, manuals

### PM/machines group
pm_am, pm_am/calendar, pm_am/checksheet, pm_am/create, inspections, asset_registry, qr-sheet, pm_am/batch_schedule, inspections/run, inspections/templates, asset_registry/bom_tree, asset_registry/criticality, equipment_borrowing

### Calibration group
calibration, calibration/instruments, calibration/plans, calibration/schedule, calibration/certificates, calibration/dashboard, calibration/standards, calibration/procedures, calibration/oot, calibration/reports, calibration/data-quality, calibration/mobile, calibration/config, calibration/po, calibration/tracking

### Parts/external group
spare_parts, spare_parts/balances, spare_parts/issue_center, suppliers, spare_parts/overview, spare_parts/returns, spare_parts/stock_take, spare_parts/sage_shipments, spare_parts/sage_po, spare_parts/sage_sync, spare_parts/optimization, contractor, contractor/work

### Planning group
planning, planning/calendar, field/plan, shutdown, process_flows

### Supervisor group
supervisor, supervisor/queue, supervisor/review, supervisor/plan, supervisor/verify

### Workforce group
workforce, workforce/technicians, workforce/skills, workforce/certifications, workforce/training, workforce/capacity, workforce/shifts, workforce/crews, workforce/conflicts, workforce/mine

### Analytics/reports group
analytics, reports, reports/monthly_pdf, andon-board, cost, budget, analytics/intelligence, analytics/advanced, reports/export_excel, reports/import_excel

### Reliability group
reliability, reliability/assets, reliability/failure-modes, reliability/bad-actors, asset_reliability, mtbf_mttr, rca, reliability/trend, reliability/weibull, reliability/pm-effectiveness, reliability/growth, reliability/studies, reliability/data-quality, reliability/config, asset_reliability/critical, asset_reliability/lifecycle, asset_reliability/aging, asset_reliability/replacement, asset_reliability/overhaul, asset_reliability/data-quality, asset_reliability/reports, asset_reliability/config, rca/events, rca/taxonomy

### Knowledge/ops group
knowledge, knowledge/search, knowledge/articles, document_control/overview, engineering_change/overview, safety/work_permit, iot/monitor, knowledge/articles/create, knowledge/gaps, knowledge/reviews, knowledge/categories, knowledge/usage

### System group
settings, users, notifications, register, roles, notifications/history, audit_log, feedback, settings/notifications, settings/menus, settings/services, settings/pwa, settings/design, settings/repair-options (label only), system_health, editor/builder, pages

## 3. Route-level guard coverage
- Mapped routes (249) → guarded by route-perms (exact/prefix) when permission loaded; fail-open if perm key absent.
- Unmapped routes (14) → no route-level guard (fail-open). Recommended: add explicit guards or map them in NAV_GROUPS.

## 4. API permission enforcement (E11-1/E11-2)
- ~20 endpoints enforced via API_ENDPOINT_MENU_KEYS.
- ~23 write endpoints have explicit requirePerm().
- stock_take PUT leak fixed (menu check before null write).

## 5. Role notes
- Role 5 (viewer): granted=0 on write endpoints → 403.
- Admin: full access.
- Per-user menu_permissions stored in DB; editable via /settings/menus.

## 6. Gaps
- Unmapped routes not gated at route level (14).
- Some perm keys referenced in sidebar but may not exist in menu_permissions (e.g. settings/repair-options uses perm "settings" with custom label).
- report-center 12 pages not in sidebar → no perm key beyond "reports".
