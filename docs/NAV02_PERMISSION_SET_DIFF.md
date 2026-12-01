# NAV02_PERMISSION_SET_DIFF.md
## CMMS-TPT — NAV-02 Permission Set Diff (Stage 1)

Date: 2026-11-24

### Baseline (NAV-01.8)
- Distinct perm keys in sidebar (source): 131
- Distinct perm keys in CSV (sidebar items): 131
- Set equality: 0 diff both ways

### After Stage 1
- Distinct perm keys in sidebar (source): 131
- Set equality vs CSV: 0 diff both ways
- Added: 0
- Removed: 0
- Renamed: 0

### Verification
- `route-perms.ts` NOT modified (exact + prefix semantics preserved).
- `useMenuPermission.ts` NOT modified.
- `api_permissions.php` / `API_ENDPOINT_MENU_KEYS` / `requirePerm()` NOT modified.
- Role definitions NOT modified.
- Frontend menu visibility ≠ backend authorization (not inferred).

### Conclusion
Permission set preserved exactly (131/131). No drift. PASS.