# NAV02_REMEDIATION_DESIGN.md
## CMMS-TPT — NAV-02 Remediation Design (READ-ONLY, proposed)

Date: 2026-11-24 | Mode: READ-ONLY (no source code modified)

### 1. Permission Architecture Analysis

**Current architecture:**
- `frontend/lib/route-perms.ts` derives two maps from `NAV_GROUPS` (sidebar):
  - `EXACT_MAP`: href of every menu item → list of perm keys (the item's perm).
  - `PREFIX_MAP`: pathPrefixes of each group → union of ALL perm keys of ALL items in that group.
- `requiredPermsFor(pathname)` resolves: exact match first, then longest-prefix match.
- `routeIsBlocked(pathname, permission)` blocks only when ALL required perms are explicitly `0`.
- Fail-open: unknown path → null → not blocked; null permission → not blocked; missing key → allowed.

**Root cause of regression:**
Route permission is coupled to Sidebar group membership. `PREFIX_MAP` unions the perms of every item in a group and applies them to every route under the group's prefixes. When NAV-02 regrouped items (moved /dashboard, /repair/my_tasks, /notifications, /manuals, split pm_machines, merged planning), the group perm union changed for the prefixes, changing the effective guard for all child routes under those prefixes. This is NOT a sidebar UX change but an authorization side-effect of the data model.

**Conclusion:** Route permissions are incorrectly derived from Sidebar group membership for prefix inheritance. Exact matches are fine (item-level). The coupling is in `PREFIX_MAP` construction.

### 2. Proposed Independent Route Permission Mapping

Design (proposed, NOT implemented):

1. **Decouple prefix map from NAV_GROUPS group membership.**
   - Introduce a separate, explicit `ROUTE_PERM_MAP` (static config) mapping route prefix → list of perm keys, owned independently of sidebar grouping.
   - `route-perms.ts` builds `PREFIX_MAP` from this explicit map instead of deriving group unions from `NAV_GROUPS`.

2. **Baseline the explicit map from the PRE-NAV-02 (baseline commit) prefix unions.**
   - So that effective permission behavior is restored to the pre-Stage-1 state, while sidebar grouping stays as Stage 1.
   - This removes the unintended 73 changes without touching sidebar UX.

3. **Preserve exact-match precedence.**
   - `EXACT_MAP` continues to be derived from `NAV_GROUPS` items (item-level href→perm). Since items/perms unchanged (131/131), exact matches remain identical. Alternatively, derive exact map from the explicit route map too; either is fine as long as item-level perms preserved.

4. **Preserve longest-prefix behavior where explicitly configured.**
   - Keep the longest-prefix selection algorithm in `requiredPermsFor`. Only the source of prefixes/perms changes (explicit config).

5. **Prevent permission inheritance from unrelated sidebar groups.**
   - No group union is computed. Each prefix entry lists only the perms that should guard it.

6. **Maintain existing authorization behavior unless approved.**
   - Default: restore pre-Stage-1 effective perms (no behavioral change). Any intentional change requires a documented decision in NAV02_REMEDIATION_DECISION_REGISTER.md.

### 3. Implementation approach (proposed, pending approval)
- Create `frontend/lib/route-perm-map.ts` (or a JSON config) with explicit prefix→perms entries derived from baseline.
- Modify `route-perms.ts` to import and use this map for `PREFIX_MAP` instead of group unions.
- Keep `EXACT_MAP` from `NAV_GROUPS` items (unchanged).
- Add unit tests comparing before/after effective perms for all 263 routes.
- No backend/API/DB/auth/role changes.

### 4. Deliverables
- NAV02_REMEDIATION_DESIGN.md (this file)
- NAV02_73_ROUTE_PERMISSION_REVIEW.csv
- NAV02_NEWLY_GUARDED_REVIEW.md
- NAV02_FAIL_OPEN_REVIEW.md
- NAV02_REMEDIATION_DECISION_REGISTER.md

### 5. Status
READ-ONLY documentation and proposed plan only. NOT APPROVED FOR IMPLEMENTATION. Awaiting explicit user approval before any source code modification.