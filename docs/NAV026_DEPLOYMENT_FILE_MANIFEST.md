# NAV026_DEPLOYMENT_FILE_MANIFEST.md
## CMMS-TPT — NAV-02.6 Deployment File Manifest

Date: 2026-11-24

### Files to deploy (source only)
| # | Path | Type | Action |
|---|---|---|---|
| 1 | `frontend/components/dashboard/sidebar-nav.tsx` | Modified | Overwrite |
| 2 | `frontend/lib/i18n.ts` | Modified | Overwrite |
| 3 | `frontend/lib/route-perms.ts` | Modified | Overwrite |
| 4 | `frontend/lib/route-perm-map.ts` | New | Add |

### Files NOT to deploy
- All `docs/*.md` and `docs/*.csv` — documentation/evidence only
- No backend/API/DB/Auth/Role files
- No route files (frontend/app)
- No production config changes
- No .env files

### Backup before deploy
- Branch: `backup-nav026-20261124-144126` (local)
- Baseline commit: `2c6ca5808a176bfeba355c97ec8258611811abb2`

### Verification after deploy
- `npm run typecheck` PASS
- `npm run build` PASS
- Sidebar loads with 12 groups, 141 items
- Route guards match approved decisions (263/263)