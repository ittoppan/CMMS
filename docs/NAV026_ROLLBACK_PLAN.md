# NAV026_ROLLBACK_PLAN.md
## CMMS-TPT — NAV-02.6 Rollback Plan

Date: 2026-11-24

### Rollback target
BASELINE_COMMIT: `2c6ca5808a176bfeba355c97ec8258611811abb2`

### Rollback steps (if needed)
1. `git checkout -- frontend/lib/route-perms.ts` (restore original route-perms.ts)
2. Delete `frontend/lib/route-perm-map.ts`
3. Optionally revert sidebar-nav.tsx and i18n.ts if Stage 1 also needs rollback.
4. Re-run `npm run typecheck && npm run build`.
5. Redeploy.

### Data impact
None — no DB migrations, no backend changes.

### Risk
Low — changes are frontend-only and reversible. Sidebar UX (Stage 1) independent of route-perm map; can rollback route-perms alone.