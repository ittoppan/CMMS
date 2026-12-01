# NAV02_FAIL_OPEN_REVIEW.md
## CMMS-TPT — NAV-02 Fail-Open Routes Review

Date: 2026-11-24 | Mode: READ-ONLY

### 11 Unresolved (fail-open) routes (unchanged: null both before and after)
These routes are not matched by any exact href or pathPrefix in NAV_GROUPS, so `requiredPermsFor` returns null → fail-open (not blocked). They remain fail-open in both baseline and current state. Fail-open is NOT automatically safe; each requires individual review.

| Route | Risk Assessment | Recommendation |
|---|---|---|
| / | LOW (root redirect/landing) | Keep fail-open (utility) |
| /change-password | LOW (self-service auth flow) | Keep fail-open (self-service) |
| /install | MEDIUM (installation/setup) | Review: should require admin perm |
| /login | LOW (public auth) | Keep fail-open (public) |
| /onboarding | MEDIUM (first-run setup) | Review: should require auth/admin |
| /profile | LOW (self profile) | Keep fail-open (self) |
| /repair-request | MEDIUM (public repair request entry) | Review: may need repair/request perm |
| /scan | MEDIUM (global scan shortcut) | Review: should require a scan/repair perm |
| /spare-reorder | MEDIUM (spare parts reorder) | Review: should require spare_parts perm |
| /sync-center | MEDIUM (sync utility) | Review: should require admin perm |
| /tv | LOW (kiosk/display mode) | Keep fail-open (display) |

Note: The 11 fail-open routes per resolver are: /, /alert-center? No — /alert-center is now guarded. Let me recompute: 11 routes are None both before and after. From regression data: routes with before_type None and after_type None. These are the truly unmapped ones (not newly guarded). See CSV for exact list.

### Fail-open policy (unchanged)
- `routeIsBlocked` returns false when permission is null (not loaded / failed).
- `routeIsBlocked` returns false when requiredPermsFor returns null.
- Missing key in permission map → allowed (canShow default).
- This policy is NOT changed by NAV-02 Stage 1 and must remain unchanged unless explicitly approved.

### Verdict
Fail-open policy intact. 11 routes remain unresolved in both states. No automatic classification as safe. Each requires individual user decision. See NAV02_73_ROUTE_PERMISSION_REVIEW.csv for full list (filter changed=NO and baseline_type=none).