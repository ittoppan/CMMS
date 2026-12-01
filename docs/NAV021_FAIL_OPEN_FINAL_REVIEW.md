# NAV021_FAIL_OPEN_FINAL_REVIEW.md
## CMMS-TPT — NAV-02.1 Fail-Open Final Review

Date: 2026-11-24 | Mode: READ-ONLY

### Verification method
Recomputed `requiredPermsFor(route)` for all 263 routes using the replicated resolver (route-perms.ts logic). Filtered routes where both baseline and current return null.

### 11 Fail-Open routes (verified)
| # | Route | Auth required? | Specific perm? | Type | Risk | Notes |
|---|---|---|---|---|---|---|
| 1 | / | Yes (layout) | None | Public utility / redirect | LOW | Root landing; keep fail-open |
| 2 | /change-password | Yes (self) | None | Self-service | LOW | Auth flow; keep fail-open |
| 3 | /install | Yes (admin likely) | None specified | Administrative setup | MEDIUM | Review: should require admin perm |
| 4 | /login | No (public) | None | Public auth | LOW | Public; keep fail-open |
| 5 | /onboarding | Yes | None specified | First-run setup | MEDIUM | Review: should require auth/admin |
| 6 | /profile | Yes (self) | None | Self-service | LOW | Keep fail-open |
| 7 | /repair-request | Maybe public | None specified | Public repair request entry | MEDIUM | Review: may need repair/request perm |
| 8 | /scan | Yes | None specified | Utility (global scan) | MEDIUM | Review: should require scan/repair perm |
| 9 | /spare-reorder | Yes | None specified | Spare parts reorder | MEDIUM | Review: should require spare_parts perm |
| 10 | /sync-center | Yes (admin likely) | None specified | Sync utility | MEDIUM | Review: should require admin perm |
| 11 | /tv | Yes (kiosk) | None | Kiosk/display | LOW | Display mode; keep fail-open |

### Comparison with previous docs
- NAV02_FAIL_OPEN_REVIEW.md listed the same 11 routes (verified match).
- NAV02_73_ROUTE_PERMISSION_REVIEW.csv: 11 rows with baseline_type=none & current_type=none (match).

### Special attention routes
- /install: administrative setup; currently fail-open → any authenticated user can access. Recommend admin perm (requires backend/menu catalog change).
- /onboarding: first-run setup; recommend auth/admin.
- /repair-request: public repair request entry point; may be intentionally public for LINE/anonymous. Needs owner confirmation.
- /scan: global scan shortcut; recommend scan/repair perm.
- /spare-reorder: spare parts reorder; recommend spare_parts perm.
- /sync-center: sync utility; recommend admin perm.

### Fail-open policy (unchanged, verified)
- `routeIsBlocked(pathname, null)` → false.
- `requiredPermsFor` returns null for unmapped → false.
- Missing key → `permission[key] === 0` is false → not blocked.
- Policy intact. No change proposed without approval.

### Status
Verified. 6 routes require owner decision (MEDIUM risk). 5 routes keep fail-open (LOW). No source code modified.