# NAV026_DEPLOYMENT_INSTRUCTIONS.md
## CMMS-TPT — NAV-02.6 Deployment Instructions (DO NOT EXECUTE WITHOUT USER APPROVAL)

Date: 2026-11-24

### Pre-deployment (already verified)
1. `npm run typecheck` — PASS (exit 0)
2. `npm run build` — PASS (exit 0)
3. Regression tests — 263/263 PASS
4. Git diff reviewed — 3 modified + 1 new source file
5. Backup branch created: `backup-nav026-20261124-144126`

### Deployment steps (to be executed ONLY after user approval)
1. Ensure working tree is clean except intended changes.
2. Copy the 4 files listed in NAV026_DEPLOYMENT_FILE_MANIFEST.md to production frontend.
3. Run `npm install` if dependencies changed (none changed here).
4. Run `npm run build` on production.
5. Restart frontend dev/prod server as per project runbook.
6. Do NOT run DB migrations (none required).
7. Do NOT change backend/API/Auth/Role.
8. Do NOT restart IIS or production services unless required by runbook.

### Post-deployment verification
- App loads, login works
- Sidebar shows 12 groups, 141 items
- Route guards behave per approved decisions
- No 403 regressions for legitimate users
- Check browser console for errors

### Rollback
See NAV026_ROLLBACK_PLAN.md and NAV026_ROLLBACK_VERIFICATION.md.