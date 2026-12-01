# NAV026_DEPLOYMENT_CHECKLIST.md
## CMMS-TPT — NAV-02.6 Deployment Checklist

Date: 2026-11-24

### Pre-deployment
- [ ] `npm run typecheck` PASS
- [ ] `npm run build` PASS
- [ ] Regression tests PASS (263/263)
- [ ] Git diff reviewed (3 tracked + 1 new source file)
- [ ] No backend/API/DB changes
- [ ] No unintended files changed
- [ ] Backup created (git stash/branch or copy)

### Deployment
- Do NOT deploy automatically.
- Do NOT overwrite production files without approval.
- Do NOT run DB migrations (none required).
- Deploy only after explicit user approval.

### Post-deployment verification
- [ ] App loads, login works
- [ ] Sidebar grouping unchanged
- [ ] Route guards behave per approved decisions
- [ ] No 403 regressions for legitimate users

### Rollback
See NAV026_ROLLBACK_PLAN.md.