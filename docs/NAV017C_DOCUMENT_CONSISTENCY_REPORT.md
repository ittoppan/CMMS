# NAV017C_DOCUMENT_CONSISTENCY_REPORT.md
## CMMS-TPT — Document Consistency Report (NAV-01.7C)

Audit date: 2026-11-24

## Discrepancies found between prior docs and verified source

| Item | Prior doc value | Verified value | Resolution |
|---|---|---|---|
| Total routes | 263 | 263 | Consistent |
| Dynamic routes | 14 (NAV01) | 19 | Corrected to 19 (5 missed: pm_am/plans/[id], reliability/assets/[id], reliability/studies/[id], settings/master/[entity], workforce/technicians/[userId]) |
| Sidebar items | 137 (NAV01) | 141 | Corrected to 141 (all unique hrefs in NAV_GROUPS) |
| Unmapped routes | 14 | 14 | Consistent (root / counted as unmapped) |
| Root route label | /page.tsx (mislabel) | / | Corrected: root = frontend/app/page.tsx → / |
| Redirect pages | not counted | 12 | Added |
| Re-export pages | 1 (/home) | 1 | Consistent |

## Prior-doc issues
1. NAV01_ROUTE_INVENTORY.md listed root as `/page.tsx` (wrong — should be `/`).
2. NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md said "Dynamic routes (13)" but listed 14; actual is 19.
3. NAV01_CURRENT_MENU_AUDIT.md said "137 items" but actual unique hrefs = 141.
4. NAV01_ROLE_PERMISSION_MATRIX.md said "14 unmapped" — consistent.
5. NAV01_AUDIT_SUMMARY.md said "Dynamic routes: 14" — corrected to 19.

## Canonical numbers (use these going forward)
- Total routes: 263
- Static: 244
- Dynamic: 19
- Sidebar items: 141
- Unmapped: 14
- Redirect pages: 12
- Re-export pages: 1
- Legacy/alias candidates: 3
- Routes pending investigation: 12

## Recommendation
Update prior NAV01 docs' numbers to match canonical values above (cosmetic edit, deferred to NAV-02 or separate cleanup). No source changes.
