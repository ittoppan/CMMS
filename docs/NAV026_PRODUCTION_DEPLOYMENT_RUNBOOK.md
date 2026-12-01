# NAV026_PRODUCTION_DEPLOYMENT_RUNBOOK.md
## CMMS-TPT — NAV-02.6 Production Deployment Runbook

Date: 2026-11-24 | Mode: READ-ONLY (execution pending user approval)

### Discovery Summary
- Process: PID 3044, node.exe, running `next start` (production mode) on port 3001
- Node: v22.16.0 | Next.js: 16.2.12
- Working dir: `C:\inetpub\wwwroot\cmms-tpt\frontend`
- Health: HTTP 307 → /home (app responsive)
- Build (`.next/BUILD_ID`): 2026-11-24 14:43 (post-NAV-02.6, fresh)
- Standalone server: `.next/standalone/server.js` exists
- Env: frontend/.env.local (ALLOWED_DEV_ORIGINS, CMMS_BACKEND_URL); root .env (DB/Line/etc.) — no secrets exposed

### Deployment Steps (deploy.ps1)
1. Stop old server on :3001 (PID 3044) — ~2s
2. `npm run build` (~30-60s) [SkipBuild optional; build already done]
3. Bump service worker version in public/sw.js
4. robocopy public → .next/standalone/public
5. robocopy .next/static → .next/standalone/.next/static
6. Start `node server.js` from .next/standalone with PORT=3001 (hidden)
7. Verify port 3001 listening + HTTP 200/307

### Expected User Impact
- Downtime: ~10-30 seconds (build already done → if SkipBuild, ~5-10s)
- All connected users on port 3001 will be disconnected during restart
- No data loss (frontend-only, no DB changes)
- Login sessions: client-side; users may need to re-login if session expired during downtime

### Rollback
- Restore previous .next build from backup (backup branch: backup-nav026-20261124-144126)
- Re-run deploy.ps1 with -SkipBuild using old build
- Or git checkout baseline commit + rebuild

### Execution Result
Approved by user ("APPROVE DEPLOY", -SkipBuild). Executed 2026-11-24 ~14:50.
- Old PID 3044 stopped; new PID 30656 running on :3001.
- Build skipped (reused BUILD_ID 2026-11-24 14:43).
- SW bumped to v133-20261124-1450.
- public + .next/static copied to standalone.
- Health: HTTP 200/307, no 500. New sidebar grouping live.
- See NAV026_PRODUCTION_DEPLOYMENT_REPORT.md for full details.