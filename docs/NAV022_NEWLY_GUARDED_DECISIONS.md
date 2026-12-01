# NAV022_NEWLY_GUARDED_DECISIONS.md
## CMMS-TPT — NAV-02.2 Newly Guarded Decisions

Date: 2026-11-24 | Mode: READ-ONLY

### Decisions
| Route | Decision | Route-level permission requirement | Rationale |
|---|---|---|---|
| /alert-center | RESTORE_BASELINE | Authentication only (no route-level perm) | No dedicated perm key; backend scopes data; do not remove existing access without approval |
| /home | RESTORE_BASELINE | Authentication only (no route-level perm) | Landing page after login; no dedicated perm key |
| /my-repairs | RESTORE_BASELINE | Authentication only (no route-level perm) | User's own repairs; backend enforces ownership |
| /predictive-maintenance | RESTORE_BASELINE | Authentication only (no route-level perm) | No dedicated perm key; planning feature accessible to authenticated users |

### Owner approval
If the owner wants any of these guarded by an existing perm (e.g., notifications, planning), that is a separate documented decision (OWNER_DECISION) and requires updating the route map. Default: restore fail-open (auth only).