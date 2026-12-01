# NAV022_FAIL_OPEN_DECISIONS.md
## CMMS-TPT — NAV-02.2 Fail-Open Decisions (updated for NAV-02.6 resolution)

Date: 2026-11-24 | Mode: READ-ONLY (doc updated after resolution)

### 11 Fail-Open routes
All 11 were originally fail-open (KEEP_CURRENT).

### Resolution of 6 MEDIUM owner-review items (NAV-02.6)
Decided using existing permission keys only (no new keys invented):

| Route | Decision | Guard perm (existing key) | Rationale |
|---|---|---|---|
| /install | KEEP fail-open | — | Public PWA install page (no login required) |
| /onboarding | GUARD | settings | Admin system-setup wizard; restrict to users with settings permission |
| /repair-request | KEEP fail-open | — | Public repair request entry (LINE OA / external users) |
| /scan | KEEP fail-open | — | Cross-role QR scan utility; backend enforces ownership |
| /spare-reorder | GUARD | spare_parts | Spare-parts reordering; restrict to spare_parts permission |
| /sync-center | GUARD | settings | Admin data-sync tool; restrict to settings permission |

### 5 Low-risk fail-open (keep, unchanged)
/, /change-password, /login, /profile, /tv — remain fail-open.

### Policy
Fail-open policy unchanged for the remaining fail-open routes. 3 routes moved from fail-open to guarded (settings, spare_parts). No new permission keys invented. Backend permission catalog unchanged.