# NAV01_AUDIT_SUMMARY.md
## CMMS-TPT — NAV-01 Audit Summary (AUDIT ONLY — no code changes)

Audit date: 2026-11-24

## Numbers
- Total routes: 263
- Routes in Sidebar (mapped): 249
- Routes not in Sidebar (unmapped): 14
- Dynamic routes ([id]/[slug]): 14 (asset-reliability/[id], calibration/instruments/[id], calibration/run/[id], contractors/[id], documents/[id], engineering-changes/[id], field/work/[id], forms/run/[id], knowledge/articles/[id], knowledge/gaps/[id], pages/[slug], rca/[id], reliability/studies/[id], shutdown/[id])
- Hidden/Legacy routes: ~14 unmapped + many `secondary: true` items hidden behind "show more"
- Duplicate/similar route pairs: 12
- Current menu groups: 11
- Proposed menu groups: 13 (Overview, Maintenance Operations, Maintenance Planning, Asset Management, Reliability & RCA, Calibration, Spare Parts & Inventory, Planning & Scheduling, Supervisor, Workforce, Analytics & Reports, Knowledge & Documents, System) + Dashboards + Mobile/PWA + Auth outside
- Sidebar items total: 137 (primary+secondary)

## Deliverables
1. docs/NAV01_ROUTE_INVENTORY.md — 263 routes
2. docs/NAV01_CURRENT_MENU_AUDIT.md — current 11-group menu audit
3. docs/NAV01_ROUTE_RELATIONSHIP_MAP.md — workflow clusters
4. docs/NAV01_PROPOSED_INFORMATION_ARCHITECTURE.md — proposed tree (proposal only)
5. docs/NAV01_ROLE_PERMISSION_MATRIX.md — perm keys + coverage
6. docs/NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md — 14 unmapped + 12 duplicate pairs
7. docs/NAV01_AUDIT_SUMMARY.md — this file

## Routes that cannot be clearly classified
- /alert-center — possibly duplicate of /notifications
- /my-repairs — possibly duplicate of /repair/my_tasks
- /repair-request — legacy alias of /repair/request
- /predictive-maintenance — overlaps /pm_am and analytics
- /scan — mobile QR entry, no clear home
- /spare-reorder — overlaps /spare_parts
- /sync-center — PWA offline sync
- /tv — wallboard variant
- /asset-reliability/profile — not in NAV_GROUPS items (EXTRA_MENU_HREFS)
- /rca/new — not in NAV_GROUPS items
- /field/work — not in NAV_GROUPS items
- /assets (alt namespace) vs /asset_registry — merge decision needed

## Constraints honored
- No source code changes
- No route/URL changes
- No DB/API/business logic changes
- No auth/permission changes
- No new pages created
- No deploy/push performed

## Next step
Await user approval before NAV-02 Implementation (restructuring sidebar navigation).
