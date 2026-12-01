# NAV02_REMEDIATION_DECISION_REGISTER.md
## CMMS-TPT — NAV-02 Remediation Decision Register

Date: 2026-11-24 | Mode: READ-ONLY (proposed decisions, awaiting approval)

### Decisions

| ID | Decision | Status | Owner |
|---|---|---|---|
| R-01 | Decouple route-perms prefix map from NAV_GROUPS group membership (introduce explicit route-perm map) | PROPOSED — awaiting approval | User |
| R-02 | Restore pre-Stage-1 effective permission for the 73 changed routes by default (no behavioral change) | PROPOSED — awaiting approval | User |
| R-03 | Keep exact-match behavior unchanged (141 exact routes, 0 diff) | APPROVED (no change needed) | — |
| R-04 | Keep longest-prefix selection algorithm unchanged | APPROVED (no change needed) | — |
| R-05 | Keep fail-open policy unchanged | APPROVED (no change needed) | — |
| R-06 | Keep /asset-reliability/* under Reliability & RCA (D-07 not implemented) | APPROVED (unchanged) | — |
| R-07 | Newly guarded routes (4): revert to fail-open unless explicit perm documented/approved | PROPOSED — awaiting approval | User |
| R-08 | 11 fail-open routes: review individually; do not auto-classify as safe | PROPOSED — awaiting approval | User |
| R-09 | Sidebar appearance/grouping unchanged (NAV-02 Stage 1 preserved) | APPROVED (no change) | — |
| R-10 | No backend/API/DB/auth/role changes | APPROVED (no change) | — |

### Approval Required
Implementation of R-01/R-02/R-07/R-08 requires explicit user authorization. Until then, status: NOT APPROVED FOR IMPLEMENTATION.

### Final Status
READY FOR USER REVIEW / NOT APPROVED FOR IMPLEMENTATION.