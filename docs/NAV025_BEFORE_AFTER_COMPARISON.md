# NAV025_BEFORE_AFTER_COMPARISON.md
## CMMS-TPT — NAV-02.5 Before/After Comparison

Date: 2026-11-24

### Comparison scope
Effective frontend route permission (requiredPermsFor) for all 263 routes, compared against NAV-01.8 baseline.

### Result
| Metric | Before (baseline) | After (remediation) | Diff |
|---|---|---|---|
| Routes compared | 263 | 263 | 0 |
| Routes with effective perm change vs baseline | 73 | 0 | -73 |
| Exact-match routes | 141 | 141 | 0 |
| Fail-open routes | 11 | 11 | 0 |
| Newly guarded routes | 4 (new) | 0 (restored) | -4 |

### Conclusion
Remediation restored pre-Stage-1 effective permission behavior for all 73 previously-changed routes while preserving Sidebar UX/UI regrouping (Stage 1). No unintended expansion or restriction. 6 unresolved owner decisions remain (fail-open MEDIUM routes), non-blocking.