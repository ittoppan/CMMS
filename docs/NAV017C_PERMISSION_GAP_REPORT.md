# NAV017C_PERMISSION_GAP_REPORT.md
## CMMS-TPT — Permission Gap Report (NAV-01.7C)

Audit date: 2026-11-24

## Layer 1 — Sidebar visibility
- Driver: `useMenuPermission().canShow(perm)` in `frontend/components/dashboard/sidebar-nav.tsx`.
- 141 sidebar items, each with a `perm` key.
- Items with `secondary: true` hidden behind "show more" (lower discoverability).
- Permission keys: see NAV01_ROLE_PERMISSION_MATRIX.md (11 groups).

## Layer 2 — Frontend route guard
- Driver: `frontend/lib/route-perms.ts` derives RequiredPerms from NAV_GROUPS (exact + prefix, longest match).
- Mapped routes (249): guarded when permission loaded; fail-open if perm key absent or permission null.
- Unmapped routes (14): requiredPermsFor() returns null → routeIsBlocked() returns false → NO guard (fail-open). These routes are NOT permission-gated at route level:
  /, /login, /install, /change-password, /my-repairs, /onboarding, /profile, /predictive-maintenance, /repair-request, /scan, /spare-reorder, /sync-center, /tv, /alert-center.
- EXTRA_MENU_HREFS (/field/work, /asset-reliability/profile, /rca/new) also not in NAV_GROUPS items → rely on prefix guard only.

## Layer 3 — Backend API authorization
- E11-1: `API_ENDPOINT_MENU_KEYS` map + `api_enforce_endpoint_permission()` — ~20 endpoints enforced.
- E11-2: explicit `requirePerm()` on ~23 SQL-writing endpoints.
- stock_take PUT leak fixed (menu check before null write spec).
- Variables_order = GPCS (no 'E') → .env auto-loaded by db.php; shell env not propagated.

## Gaps
1. 14 unmapped routes have no frontend route-level guard (fail-open). Risk: any authenticated user can access them by URL.
2. Unmapped routes also have no explicit API menu key in some cases (e.g. /scan, /tv, /sync-center) — backend may not enforce.
3. Fail-open policy means missing perm key → allowed. Defense-in-depth relies on backend requirePerm() (E11-2) for writes only; reads may be exposed.
4. Dynamic detail routes (/rca/[id], etc.) inherit prefix perms — OK but verify backend checks ownership (e.g. user.sub scoping).

## Recommendations (for NAV-02 / future, not applied now)
- Add unmapped routes to NAV_GROUPS (or a "Hidden/System" group) so route-perms gates them.
- Add explicit `requirePerm()` to read endpoints for unmapped routes where needed.
- Consider changing fail-open to fail-closed for unknown routes (breaking change — needs approval).
- Verify backend ownership scoping on detail routes.

## Safety
No changes applied. Report only.
