# NAV021_REGRESSION_TEST_PLAN.md
## CMMS-TPT — NAV-02.1 Regression Test Plan

Date: 2026-11-24 | Mode: READ-ONLY (design only)

### Scope
Verify route permission behavior for all 263 known routes + dynamic routes, independent of sidebar grouping.

### Test cases
1. All 263 routes: assert `requiredPermsFor(route)` equals expected (baseline) perms.
2. Exact-match precedence: for each of 141 exact hrefs, assert exact type returned even when a longer/shorter prefix also matches.
3. Longest-prefix selection: for nested routes (e.g. /repair/view, /pm_am/plans/[id]), assert longest matching prefix wins.
4. Dynamic routes: /repair/view, /users/edit, /pages/[slug], /field/work/[id], etc. inherit prefix perms.
5. Trailing slash normalization: `/repair/` → `/repair` resolves same.
6. Missing permission key: `permission[key]` undefined → not blocked (fail-open per key).
7. Null permission state: `routeIsBlocked(path, null)` → false.
8. Permission loading/error: during load, routes accessible (fail-open).
9. Sidebar visibility vs direct route access: a hidden sidebar item's route may still be accessible via direct URL only if its perms allow; verify no mismatch.
10. Backend/API authorization boundary: frontend route guard does not replace backend auth; API endpoints enforce session/LIFF token independently. Verify no regression in API access.
11. Newly guarded 4 routes: assert their resolution matches approved decision (fail-open or guarded).
12. 11 fail-open routes: assert remain null (fail-open) unless approved otherwise.
13. No unintended permission expansion/restriction: diff effective perms vs baseline = 0 for unchanged routes.

### Acceptance
- All tests pass.
- No route changes effective perms without documented decision.
- Sidebar grouping unchanged.

### Status
Design only. NOT IMPLEMENTED. Awaiting approval.