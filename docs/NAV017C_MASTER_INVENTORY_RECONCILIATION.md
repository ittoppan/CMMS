# NAV017C_MASTER_INVENTORY_RECONCILIATION.md
## CMMS-TPT — Master Inventory Reconciliation (NAV-01.7C)

Audit date: 2026-11-24  |  READ-ONLY AUDIT — no code changes

## 1. Source-code verification (recounted, not carried from prior docs)

### Method
- Walked `frontend/app/**/page.tsx` (Next.js App Router).
- Route path derived by stripping `frontend/app/` and `/page.tsx`, then removing `(dashboard)/` group segment.
- Root route: `frontend/app/page.tsx` → `/` (not `/page.tsx`).
- Sidebar hrefs extracted from `frontend/components/dashboard/sidebar-nav.tsx` NAV_GROUPS.
- Dynamic detection: path contains `[...]`.

### Counts (verified)
| Metric | Count |
|---|---:|
| Total routes | 263 |
| Static routes | 244 |
| Dynamic routes | 19 |
| Sidebar menu items (unique hrefs) | 141 |
| Unmapped routes (no sidebar link) | 14 |
| Redirect/re-export pages | 12 redirect() + 1 re-export (/home) |
| Legacy/alias candidates | 3 (/repair-request, /my-repairs, /tv) |
| Routes pending investigation | 12 |

### Static vs Dynamic
- Static = 244 (paths without `[param]`)
- Dynamic = 19 (paths with `[id]`/`[slug]`/`[entity]`/`[userId]`)

### Root route & route groups
- Root `/` → `frontend/app/page.tsx` (top-level, outside (dashboard)).
- `(dashboard)` route group wraps 249 routes; top-level routes outside group: `/`, `/login`, `/install`, `/change-password`, `/my-repairs`, `/onboarding`, `/profile`, `/repair-request`, `/scan`, `/sync-center`, `/tv` (11).
- Note: some top-level routes are also reachable; `/qr-sheet` is under (dashboard).

### Redirect / Re-export / Duplicate pages
Redirect() pages (12): contractors/permits, documents/edit, documents/engineering-changes, documents/forms, documents/manuals, documents/review, documents/shutdown, engineering-changes/edit, engineering-changes/requests, knowledge/articles/edit, frontend/app (root?), repair-request.
Re-export (1): home → /dashboard/my.
These are "alias/child" pages, not independent features.

### Routes with no sidebar link (14)
/, /login, /install, /change-password, /my-repairs, /onboarding, /profile, /predictive-maintenance, /repair-request, /scan, /spare-reorder, /sync-center, /tv, /alert-center.

### Sidebar links with no real page
None — all 141 sidebar hrefs resolve to an existing page.tsx.

### Dynamic route parameters
See NAV017C_COMPLETE_DYNAMIC_ROUTE_LIST.md (19 entries).

### Legacy / possibly unused
- /repair-request (top-level redirect to /repair/request) — legacy alias.
- /my-repairs — possibly duplicate of /repair/my_tasks.
- /tv — wallboard variant.
- /predictive-maintenance, /spare-reorder, /scan, /sync-center, /alert-center — need investigation.

## 2. Cross-document consistency
- Total routes: 263 (consistent with NAV01_ROUTE_INVENTORY.md).
- Dynamic routes: corrected from 14 (prior docs) to 19 (verified).
- Sidebar items: corrected from 137 to 141 (verified unique hrefs).
- Unmapped: 14 (consistent).

## 3. Classification coverage
Every route assigned one of: Sidebar Menu / Child Page / Detail Page / Create/Edit Page / Utility Page / Auth Page / Hidden/System / Legacy/Alias / Needs Investigation. See NAV017C_CANONICAL_ROUTE_OWNERSHIP.md.

## 4. Permission coverage (3 layers)
See NAV017C_PERMISSION_GAP_REPORT.md.
- Sidebar visibility: useMenuPermission().canShow(perm) — 141 items.
- Frontend route guard: route-perms.ts derives from NAV_GROUPS; 14 unmapped routes → null → fail-open.
- Backend API: E11-1 (API_ENDPOINT_MENU_KEYS) + E11-2 (requirePerm on writes). Unmapped routes not gated at route level.

## 5. Deliverables
1. NAV017C_MASTER_INVENTORY_RECONCILIATION.md (this)
2. NAV017C_COMPLETE_DYNAMIC_ROUTE_LIST.md
3. NAV017C_SUSPICIOUS_ROUTE_INVESTIGATION.md
4. NAV017C_DOCUMENT_CONSISTENCY_REPORT.md
5. NAV017C_CANONICAL_ROUTE_OWNERSHIP.md
6. NAV017C_PERMISSION_GAP_REPORT.md
7. NAV017C_FINAL_BASELINE_SUMMARY.md

## 6. Safety
No source code, sidebar, route, API, DB, permission, or auth changes. No deploy/push.
