# NAV021_INDEPENDENT_ROUTE_MAP_DESIGN.md
## CMMS-TPT — NAV-02.1 Independent Route Permission Map Design

Date: 2026-11-24 | Mode: READ-ONLY (design only, not implemented)

### 1. Principle
Sidebar grouping controls navigation presentation only. Route authorization is defined independently. No permission inheritance from sidebar group membership.

### 2. Proposed architecture
- New module: `frontend/lib/route-perm-map.ts` exporting `ROUTE_PERM_MAP: Record<string, string[]>` (prefix → perm array) and optionally `ROUTE_EXACT_MAP`.
- `route-perms.ts` builds `PREFIX_MAP` from `ROUTE_PERM_MAP` instead of deriving group unions from `NAV_GROUPS`.
- `EXACT_MAP` continues to be derived from `NAV_GROUPS` items (item-level href→perm), OR moved to `ROUTE_PERM_MAP` exact entries. Either keeps 141 exact mappings.
- `requiredPermsFor` and `routeIsBlocked` logic unchanged (exact → longest prefix, fail-open).

### 3. Default content of ROUTE_PERM_MAP
- Baseline (pre-NAV-02) prefix unions, so effective behavior is restored to pre-Stage-1 state while sidebar grouping stays as Stage 1.
- Each prefix entry explicitly lists its perm array (no implicit union).
- Unknown routes: documented policy. Options: (a) fail-open (current), (b) fail-closed (requires auth). Decision required. Default proposed: keep fail-open to avoid breaking access, but document.

### 4. Handling permission loading/failure
- Keep fail-open during loading/error (current behavior). Document as a known limitation; if stricter, handle in a separate decision.
- No change to `useMenuPermission` fallback.

### 5. No accidental inheritance
- Each prefix entry is explicit. Moving sidebar items does not change route perms.
- Sidebar `canShow` continues to use single perm per item (unchanged).

### 6. Migration plan (proposed)
1. Generate ROUTE_PERM_MAP from baseline (mechanical).
2. Add unit tests comparing effective perms for all 263 routes before/after.
3. Swap PREFIX_MAP source in route-perms.ts.
4. Verify build + tests.
5. No backend/API/DB/auth/role changes.

### 7. Status
Design only. NOT IMPLEMENTED. Awaiting approval.