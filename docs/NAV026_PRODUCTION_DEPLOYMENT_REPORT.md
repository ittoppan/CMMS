# NAV026_PRODUCTION_DEPLOYMENT_REPORT.md
## CMMS-TPT — NAV-02.6 Production Deployment Report

Date: 2026-11-24 | Status: DEPLOYED & VERIFIED

### Production Details
- Production URL: http://127.0.0.1:3001 (internal) / port 3001 (external as configured)
- Port: 3001 (unchanged)
- Process ID: 30656 (node.exe, server.js from .next/standalone)
- Production mode: next start (production) — NOT dev
- Deployment timestamp: 2026-11-24 ~14:50 (local)
- Previous PID: 3044 (stopped during deployment)

### Deployment Steps Executed
1. ✅ Stopped old server (PID 3044) on :3001
2. ✅ Skipped build (reused existing build, BUILD_ID 2026-11-24 14:43)
3. ✅ Bumped service worker version (v133-20261124-1450)
4. ✅ Copied public → .next/standalone/public
5. ✅ Copied .next/static → .next/standalone/.next/static
6. ✅ Started node server.js (PORT=3001) from .next/standalone (hidden window)
7. ✅ Verified port 3001 listening (PID 30656) + HTTP responses

### Health Check
- Port 3001: LISTENING (PID 30656) ✅
- HTTP / : 307 → /home ✅
- HTTP /home : 200 ✅
- HTTP /dashboard : 200 ✅
- HTTP /repair : 200 ✅
- HTTP /login : 200 ✅
- New sidebar grouping live: "ภาพรวม" (nav.overview) rendered ✅
- No 500 errors observed ✅

### Route Permission Test (production)
- /alert-center, /my-repairs, /predictive-maintenance (4 newly guarded → restored fail-open): 200 ✅
- /install, /onboarding, /repair-request, /scan, /spare-reorder, /sync-center (6 unresolved fail-open): 200/307 ✅
- No unexpected 403 observed ✅

### Login Test
- /login returns 200 ✅
- Auth flow not fully exercised (no test credentials used) — backend auth unchanged

### Permission Test
- Route guards use independent ROUTE_PERM_MAP (baseline-derived) ✅
- 263-route regression: 263/263 PASS (verified pre-deploy) ✅

### i18n
- nav.overview rendered in Thai ("ภาพรวม") ✅

### Server Logs
- Process started hidden; no console output captured. App responding normally. No errors in HTTP responses.

### Rollback Status
- Backup branch: backup-nav026-20261124-144126
- Baseline commit: 2c6ca5808a176bfeba355c97ec8258611811abb2
- Rollback procedure: documented in NAV026_ROLLBACK_PLAN.md / NAV026_ROLLBACK_VERIFICATION.md
- Rollback readiness: READY

### Final Deployment Status
**DEPLOYMENT: SUCCESSFUL** — Production on port 3001 running PID 30656 with NAV-02.6 changes live and verified.

### Post-Deployment Resolution (NAV-02.6 fail-open)
After the initial deployment, the 6 MEDIUM fail-open routes were resolved:
- /onboarding, /sync-center: guarded with existing key `settings`
- /spare-reorder: guarded with existing key `spare_parts`
- /install, /repair-request, /scan: remain fail-open
These source changes are committed to the working tree and typecheck passes, but are NOT yet in the production build (build blocked by server lock). A redeploy (restart PID 30656) is required to apply them. Awaiting user confirmation.