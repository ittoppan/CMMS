# NAV026_CHANGED_FILES.md
## CMMS-TPT — NAV-02.6 Changed Files

Date: 2026-11-24

### Tracked (modified)
- `frontend/components/dashboard/sidebar-nav.tsx` — NAV_GROUPS restructured to 12 groups (Stage 1); untouched by remediation.
- `frontend/lib/i18n.ts` — added `nav.overview` entry.
- `frontend/lib/route-perms.ts` — prefix map now sourced from independent `ROUTE_PERM_MAP` instead of sidebar group unions.

### Untracked (new)
- `frontend/lib/route-perm-map.ts` — independent route prefix → perm map (baseline-derived).

### Documentation (new, untracked)
- NAV022_*, NAV025_*, NAV026_* docs and CSVs.

### Not changed
- No backend/API/DB/auth/role files.
- No route files (app/).
- No sidebar appearance/grouping beyond Stage 1.
- No deployment artifacts.