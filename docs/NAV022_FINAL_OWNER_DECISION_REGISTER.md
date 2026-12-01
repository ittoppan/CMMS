# NAV022_FINAL_OWNER_DECISION_REGISTER.md
## CMMS-TPT — NAV-02.2 Final Owner Decision Register

Date: 2026-11-24 | Mode: READ-ONLY

### Decisions
- 73 changed routes: RESTORE_BASELINE (restore pre-Stage-1 effective perms).
- 4 newly guarded routes: RESTORE_BASELINE (auth only, no route-level perm).
- 11 fail-open routes: KEEP_CURRENT (fail-open unchanged).
- 6 MEDIUM-risk fail-open routes: OWNER_DECISION (unresolved, not blocking; keep fail-open by default).

### Resolved owner decisions (NAV-02.6)
- /install: KEEP fail-open (public PWA install page)
- /onboarding: GUARD with existing key `settings`
- /repair-request: KEEP fail-open (public repair request entry)
- /scan: KEEP fail-open (cross-role utility)
- /spare-reorder: GUARD with existing key `spare_parts`
- /sync-center: GUARD with existing key `settings`

### Status
RESOLVED. 3 routes guarded with existing perm keys; 3 remain fail-open. No new permission keys invented. Source updated in route-perm-map.ts.