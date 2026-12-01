# NAV02_STAGE1_TEST_REPORT.md
## CMMS-TPT — NAV-02 Stage 1 Test Report

Date: 2026-11-24

### Test Results

| Test ID | Route/Feature | Expected | Actual | Evidence | Status |
|---|---|---|---|---|---|
| T-BUILD | TypeScript build | Pass | Pass | `npm run typecheck` exit 0 | PASS |
| T-BUILD2 | Next.js build | Pass | Pass | `npm run build` exit 0 | PASS |
| T-G01 | 12 menu groups render | 12 groups | 12 groups | sidebar-nav.tsx group count | PASS |
| T-G02 | Primary sidebar count | 63 | 63 | item count (primary) | PASS |
| T-G03 | Secondary sidebar count | 78 | 78 | item count (secondary) | PASS |
| T-PERM | Permission key set equality | 131/131 | 131/131 | NAV02_PERMISSION_SET_DIFF.md | PASS |
| T-URL | URL/Route unchanged | No changes | No route files modified | git diff (only sidebar-nav.tsx, i18n.ts) | PASS |
| T-D07 | /asset-reliability/* under Reliability | Unchanged | Unchanged | sidebar-nav.tsx reliability group | PASS |
| T-FO | Fail-open policy unchanged | Unchanged | route-perms.ts untouched | git diff | PASS |
| T-LEGACY | Legacy candidates intact | 12 remain | No deletion | git diff | PASS |

### Summary
All Stage 1 mandatory checks PASS. No FAIL/BLOCKED/NOT VERIFIED on required gates.

### Not Tested (out of Stage 1 scope)
- Full 263-route regression matrix (Stage 5).
- Mobile layout / Bottom Nav (Stage 3, gated).
- Role 5 Viewer verification (separate test pass).
- Backend authorization (not touched; reported separately as NOT VERIFIED where not tested).