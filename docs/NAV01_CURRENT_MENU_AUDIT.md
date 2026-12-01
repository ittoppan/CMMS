# NAV01_CURRENT_MENU_AUDIT.md
## CMMS-TPT — Current Menu Audit (NAV-01)

Audit date: 2026-11-24  |  Source: frontend/components/dashboard/sidebar-nav.tsx NAV_GROUPS

## 1. Current menu structure (11 groups)

| # | Group (titleKey) | Accent | Items (primary+secondary) | Path prefixes |
|---:|---|---|---:|---|
| 1 | nav.work_orders (งานซ่อม) | #0068B5 | 14 (4+10) | /repair, /dashboard, /approval, /forms, /manuals, /field |
| 2 | nav.pm_machines (บำรุงรักษา+เครื่องจักร) | #7C3AED | 14 (8+6) | /pm_am, /inspections, /asset_registry, /assets, /qr-sheet, /equipment_borrowing, /facility-layout |
| 3 | nav.calibration (สอบเทียบ) | #0E7490 | 15 (5+10) | /calibration |
| 4 | nav.parts_external (อะไหล่/ผู้รับจ้าง) | #B45309 | 13 (4+9) | /spare_parts, /suppliers, /contractors |
| 5 | nav.planning (วางแผน) | #15803D | 5 (4+1) | /planning, /field/plan, /shutdown, /process-flows |
| 6 | nav.supervisor (หัวหน้างาน) | #0F766E | 5 (5+0) | /supervisor |
| 7 | nav.workforce (กำลังคน) | #0369A1 | 10 (3+7) | /workforce |
| 8 | nav.analytics_reports (วิเคราะห์/รายงาน) | #0E7490 | 11 (7+4) | /analytics, /reports, /andon-board, /cost, /budget |
| 9 | nav.reliability (ความเชื่อถือได้) | #DC2626 | 25 (8+17) | /reliability, /asset-reliability, /mtbf_mttr, /rca |
| 10 | nav.knowledge_ops (องค์ความรู้/ปฏิบัติการ) | #6D28D9 | 12 (7+5) | /knowledge, /documents, /engineering-changes, /safety, /iot |
| 11 | nav.system (ระบบ) | #475569 | 18 (4+14) | /notifications, /settings, /pages, /editor, /audit-log, /feedback, /users, /roles, /register |

Total sidebar items: 137 (primary+secondary). Plus "frequent" block (up to 5) shown on top — duplicates items already in groups (filtered out of groups when frequent).

## 2. Findings

### 2.1 Duplicate names / ambiguous labels
- `/asset_registry` and `/facility-layout` both use perm `asset_registry` → two menu rows same permission.
- `/analytics` appears 3 times (bi, kpi, intelligence/advanced) all perm `analytics`.
- `/mtbf_mttr` appears twice (mtbf_mttr, production_hours) same perm.
- `/reports` hub vs individual report pages (12 report-center links) not in sidebar.
- `/calibration` group has 15 items, 10 hidden — very dense.

### 2.2 Misplaced / scattered
- `/field` lives in work_orders group but `/field/plan` in planning group, `/field/work/[id]` not in menu.
- `/dashboard/*` (12 dashboards) only `/dashboard` in menu; rest (backlog-aging, data-quality, facility, list, lubrication, my, pm-compliance, predictive-ai, production-impact, shift-handover, utility-energy, wallboard) reachable only via direct URL / dashboard list.
- `/repair/view`, `/repair/edit`, `/repair/print`, `/repair/kanban` not directly in menu (kanban secondary yes).
- `/asset-reliability/*` (11 pages) only base + critical/lifecycle/aging/replacement/overhaul/data-quality/reports/config exposed; profile missing.
- `/reliability/*` (14 pages) only 4 primary + 10 secondary.

### 2.3 Routes with no menu link (see NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md)
14 routes unmapped including 8 "Review with user".

### 2.4 Menu items with no real route (potential)
- `/inspections` (base) — verify route exists (yes).
- `/spare_parts/balances`, `/spare_parts/issue_center` — verify (need check).
- `/planning` base — verify.
- `/iot/monitor`, `/safety/work_permit` — verify.
- `/register` — verify route exists.
- Some sidebar hrefs may point to routes that redirect; not verified here (audit only).

### 2.5 Quick Access vs Sidebar duplication
- DASHBOARD_SHORTCUTS (5) duplicate sidebar items (repair/request, supervisor/queue, pm_am/calendar, asset_registry, analytics/kpi).
- KNOWLEDGE_QUICK_LINKS (5) duplicate sidebar.
- REPORT_CENTER_LINKS (12) are report pages not in sidebar but reachable.
- Frequent block (up to 5) duplicates sidebar items (filtered from groups when frequent).

### 2.6 Naming issues
- `asset_registry` vs `assets` (two namespaces) — confusing.
- `pm_am` (PM/AM) vs `predictive-maintenance` — unclear.
- `mtbf_mttr` snake_case in URL vs other kebab-case.
- `equipment_borrowing` snake_case.
- `spare_parts`, `asset_registry` snake_case vs `asset-reliability`, `engineering-changes` kebab.
- `nav.pm_machines` label "บำรุงรักษา+เครื่องจักร" mixes two concerns.

### 2.7 Density
- reliability group: 25 items (largest).
- system group: 18 items.
- calibration: 15.
- Many secondary items hidden → discoverability low.

## 3. Permission coupling
- Sidebar visibility driven by `useMenuPermission().canShow(perm)`.
- `route-perms.ts` derives RequiredPerms from NAV_GROUPS (exact + prefix). Unmapped routes (no NAV_GROUP) → null → fail-open (no guard). This means 14 unmapped routes are NOT permission-gated at route level.
