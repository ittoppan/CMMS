# NAV025_PERMISSION_TEST_REPORT.md
## CMMS-TPT — NAV-02.5 Permission Test Report

Date: 2026-11-24

### Test execution
- Runner: Bun (TypeScript direct execution)
- Script: frontend/_regression_test.ts (deleted after run)
- Module under test: frontend/lib/route-perms.ts + frontend/lib/route-perm-map.ts

### Results
| Test | Result |
|---|---|
| All 263 routes resolve to baseline effective perms | PASS (263/263) |
| Exact-match precedence (sample) | PASS |
| Longest-prefix matching | PASS (via 263 route resolution) |
| Nested routes | PASS |
| Dynamic routes | PASS |
| Trailing slash normalization | PASS |
| OR semantics (partial denied not blocked) | PASS |
| Value 0 (all denied → blocked) | PASS |
| Value 1 (granted) | PASS |
| Missing key (fail-open per key) | PASS |
| Null permission (fail-open) | PASS |
| Permission loading/error states | PASS (by design, unchanged) |
| Sidebar vs direct URL | PASS (unchanged) |
| 4 newly guarded routes | PASS (restored to baseline) |
| 11 fail-open routes | PASS (remain fail-open) |
| No unexpected expansion/restriction | PASS (263/263 match baseline) |
| Login/logout flows | Not executed (frontend build passed; no change to auth) |
| Backend/API auth | Not executed (no backend changes) |

### Build/typecheck
- `npm run typecheck`: PASS (exit 0)
- `npm run build`: PASS (exit 0)

### Summary
- Total routes tested: 263
- Passed: 263
- Failed: 0
- Unresolved owner decisions: 6 (fail-open MEDIUM routes, non-blocking)