# NAV021_NEWLY_GUARDED_DECISION.md
## CMMS-TPT — NAV-02.1 Newly Guarded Routes Decision

Date: 2026-11-24 | Mode: READ-ONLY

### Routes
| Route | Auth required? | Specific perm? | Classification | Evidence | Decision Status |
|---|---|---|---|---|---|
| /alert-center | Yes (authenticated) | Unspecified (was fail-open) | Permission guarded vs fail-open | NAV-01.8: INVESTIGATE (unmapped); no backend perm check found | OWNER_DECISION |
| /home | Yes (authenticated) | Unspecified (was fail-open) | Permission guarded vs fail-open | Dashboard/home entry; no dedicated perm key | OWNER_DECISION |
| /my-repairs | Yes (authenticated) | Unspecified (was fail-open) | Permission guarded vs fail-open | User's own repairs; no dedicated perm key | OWNER_DECISION |
| /predictive-maintenance | Yes (authenticated) | Unspecified (was fail-open) | Permission guarded vs fail-open | NAV-01.8: unmapped; no backend perm check found | OWNER_DECISION |

### Authentication vs Authorization
- All 4 routes are inside the (dashboard) layout → require authenticated session (LiffBridge/session). They are NOT public.
- Whether they require a specific permission (beyond authentication) is UNSPECIFIED. Previous fail-open meant any authenticated user could access.
- Newly guarded now requires Overview/Planning perms, which may restrict previously-allowed users.

### Options for owner
1. Restore fail-open (baseline) — no access restriction beyond auth.
2. Keep current guarded state — restricts to users with the inherited perms.
3. Define a dedicated permission key for each route (requires backend/menu catalog change — out of scope for NAV-02).

### Recommendation
Default: restore fail-open (option 1) unless owner explicitly approves option 2/3. Document decision in NAV021_FINAL_DECISION_REGISTER.md.

### Status
OWNER_DECISION (unresolved). Not approved for implementation.