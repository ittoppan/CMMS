# NAV017C_FINAL_BASELINE_SUMMARY.md
## CMMS-TPT — Final Baseline Summary (NAV-01.7C)

Audit date: 2026-11-24  |  READ-ONLY AUDIT

## Verified numbers
| Metric | Count |
|---|---:|
| Total routes | 263 |
| Static routes | 244 |
| Dynamic routes | 19 |
| Sidebar menu items (unique hrefs) | 141 |
| Unmapped routes (no sidebar link) | 14 |
| Redirect pages | 12 |
| Re-export pages | 1 |
| Legacy/alias candidates | 3 |
| Routes pending investigation | 12 |
| Canonical groups (proposed) | 14 |
| Routes classified | 263 (100%) |
| Permission coverage (sidebar) | 141/141 (100%) |
| Permission coverage (route guard, mapped) | 249/263 (94.7%) |
| Permission coverage (route guard, unmapped) | 0/14 (fail-open) |

## Classification distribution
- Sidebar Menu: 141
- Child Page: ~80
- Detail Page: 19 (dynamic)
- Create/Edit Page: ~25
- Utility Page: ~15
- Auth Page: 2
- Hidden/System: ~5
- Legacy/Alias: 3+ (repair-request, redirects)
- Needs Investigation: 12

## What succeeded
- Recounted all routes from source (263 total, 19 dynamic, 141 sidebar items).
- Verified all 16 suspicious routes exist; /page.tsx mislabel corrected to /.
- All 141 sidebar hrefs resolve to real pages (no broken links).
- Identified 12 redirect() + 1 re-export pages.
- Reconciled prior-doc discrepancies (dynamic count 14→19, sidebar 137→141).
- Created canonical ownership for all 263 routes across 14 groups.
- Documented permission gaps across 3 layers.

## Issues found
- 14 unmapped routes not gated at route level (fail-open).
- 5 dynamic routes missed in prior docs.
- Sidebar item count was understated by 4.
- Root route mislabeled in prior inventory.

## Items not yet verifiable
- Whether /my-repairs, /alert-center, /predictive-maintenance, /spare-reorder, /tv are truly unused/legacy (needs usage analytics).
- Backend ownership scoping on detail routes (needs code audit of API).
- Whether report-center's 12 report pages are reachable in production (menu links only via report-center).

## Readiness for NAV-02
READY for NAV-02 Sidebar Redesign, pending user approval. All 263 routes classified; canonical ownership defined; permission gaps documented.

## Safety
No source code, sidebar, route, API, DB, permission, or auth changes made. No deploy/push.
