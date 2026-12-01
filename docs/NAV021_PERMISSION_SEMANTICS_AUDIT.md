# NAV021_PERMISSION_SEMANTICS_AUDIT.md
## CMMS-TPT — NAV-02.1 Permission Semantics Audit

Date: 2026-11-24 | Mode: READ-ONLY (documentation only)

### 1. Source of truth
- `frontend/lib/route-perms.ts` — resolver implementation (verified).
- `frontend/components/dashboard/sidebar-nav.tsx` — NAV_GROUPS (sidebar).
- `frontend/lib/useMenuPermission.ts` — permission fetch + canShow.
- `frontend/app/(dashboard)/layout.tsx` — consumer (routeIsBlocked).
- `public/api/v1/menu_permissions.php` — backend permission matrix (role → menu_key → 0/1), default 1.

### 2. Exact-match resolution precedence
- `requiredPermsFor(pathname)` first checks `EXACT_MAP.get(norm(pathname))`.
- If present, returns `{ perms, exact: true }` immediately. No prefix search.
- Exact entries come from `NAV_GROUPS` items' hrefs (item-level). 141 exact entries (one per sidebar item href). Duplicate hrefs merge perms (append if not present).

### 3. Longest-prefix resolution
- If no exact match, iterate `PREFIX_MAP`; for each prefix where `p === pre || p.startsWith(pre + "/")`, track the longest prefix length.
- Return `{ perms, exact: false }` for the longest match, or null if none.
- `norm()` strips trailing slash (length>1). So `/repair/` → `/repair`.

### 4. Permission array semantics (OR)
- `routeIsBlocked` returns `req.perms.every((key) => permission[key] === 0)`.
- Blocked only when ALL required perms are explicitly 0. If ANY is non-zero (1 or missing→treated as allowed), not blocked.
- Semantics: the listed perms are alternatives (OR) for access; block requires ALL denied.
- Note: this is a "deny-all" threshold, not a single-perm gate.

### 5. Meaning of permission values
- Backend: `is_granted` stored as 0 or 1. API returns 1/0 per menu_key.
- `permission[key] === 0` → explicitly denied.
- `permission[key] === 1` → granted.
- `permission[key]` undefined/missing → NOT === 0 → allowed (fail-open per key).
- `permission` null (not loaded / fetch failed) → `routeIsBlocked` returns false immediately (fail-open).
- `canShowAll` (fallback) → true when role unknown or fetch failed.

### 6. Missing permission key behavior
- Missing key in permission object → `permission[key]` is undefined → `!== 0` is true → canShow returns true. Route guard: `permission[key] === 0` is false → not blocked. Fail-open per key.

### 7. Permission loading and error behavior
- `useMenuPermission` starts `canShowAll=true`, `permission=null`, `loading=true`.
- On fetch success with `json.permission`, sets permission + canShowAll=false.
- On fetch failure (catch), sets canShowAll=true (show all). 401 → redirect /login.
- `routeIsBlocked(pathname, null)` → false. So during loading or on error, all routes accessible (fail-open).

### 8. Route guards vs sidebar visibility
- Sidebar visibility: `canShow(item.perm)` → `permission[perm] !== 0` (default true). Per item (single perm).
- Route guard: `routeIsBlocked` uses requiredPermsFor → may require multiple perms (OR). Different granularity: sidebar uses single perm per item; route guard uses group union for prefixes.
- They are NOT identical logic. Sidebar filters items; route guard blocks pages. A page can be guarded by a broader perm set than its sidebar item.

### 9. Dynamic route handling
- Resolver operates on normalized pathname strings. It does not know Next.js dynamic segments. `/repair/view` is treated as a literal path; `/repair/view/123` matches prefix `/repair` → group union.
- Dynamic routes inherit prefix perms. No special-casing.

### 10. Normalization and trailing slash
- `norm()` strips a single trailing slash if length>1. `/` stays `/`.
- Exact map keys are normalized. Prefix keys normalized.
- Pathname normalized before lookup.

### 11. Backend authorization boundary
- Backend (`menu_permissions.php`) enforces per-role menu_key grants for menu visibility only.
- Route-level 403 is frontend-only (layout.tsx). Backend API endpoints have their own auth (session/LIFF token) but do NOT enforce menu_key per route. Frontend route guard is UX-level, not a security boundary for data.
- Therefore route-perms changes affect UX access, not data security. But still must be governed.

### 12. Summary of semantics (verified from code)
| Aspect | Behavior |
|---|---|
| Exact vs prefix | Exact first, then longest prefix |
| Multiple perms in array | OR (block only if ALL are 0) |
| Value 0 | Denied |
| Value 1 | Granted |
| Missing key | Allowed (fail-open) |
| Null permission | Allowed (fail-open) |
| Fetch error | Allowed (fail-open) |
| Trailing slash | Stripped |
| Dynamic routes | Inherit prefix perms |
| Route guard vs sidebar | Different granularity |