# NAV02_PERMISSION_MAPPING_AUDIT.md
## CMMS-TPT — NAV-02 Permission Mapping Audit (Post-Stage-1)

Date: 2026-11-24  |  Mode: READ-ONLY

### A. Sidebar href → permission key mapping
- All 141 sidebar items retain their original `perm` keys (verified by set equality: 131 distinct keys, 0 diff vs CSV baseline).
- No href → perm mapping added, removed, or renamed.

### B. Menu group → permission key collection
- Group membership changed (items regrouped into 12 groups), but the perm key attached to each item is unchanged.
- Group permission unions (pathPrefixes) changed for some groups due to regrouping; this affects inherited guards for child routes. See section E.

### C. pathPrefixes audit
- Overview: ["/dashboard", "/repair/my_tasks", "/notifications", "/home", "/my-repairs", "/alert-center"] (new group)
- Maintenance Operations (nav.work_orders): ["/repair", "/approval", "/forms", "/field"] (removed /dashboard, /manuals)
- Maintenance Planning (nav.planning): ["/pm_am", "/inspections", "/planning", "/field/plan", "/shutdown", "/process-flows", "/predictive-maintenance"] (merged)
- Asset Management (nav.pm_machines): ["/asset_registry", "/assets", "/qr-sheet", "/equipment_borrowing", "/facility-layout"]
- Reliability & RCA (nav.reliability): ["/reliability", "/asset-reliability", "/mtbf_mttr", "/rca"] (unchanged — D-07 NOT implemented)
- Calibration: ["/calibration"] (unchanged)
- Spare Parts & Inventory (nav.parts_external): ["/spare_parts", "/suppliers", "/contractors"] (unchanged)
- Supervisor: ["/supervisor"] (unchanged)
- Workforce: ["/workforce"] (unchanged)
- Analytics & Reports: ["/analytics", "/reports", "/andon-board", "/cost", "/budget"] (unchanged)
- Knowledge & Documents (nav.knowledge_ops): ["/knowledge", "/documents", "/engineering-changes", "/safety", "/iot", "/manuals"] (+/manuals)
- System: ["/notifications/history", "/settings", "/pages", "/editor", "/audit-log", "/feedback", "/users", "/roles", "/register"] (changed /notifications → /notifications/history)

### D. Exact-match behavior
- Unchanged: `route-perms.ts` not modified. EXACT_MAP derivation from NAV_GROUPS items unchanged in mechanism.

### E. Longest-prefix behavior
- Unchanged mechanism. Prefix sets changed as above. Longest-prefix selection still applies. For `/notifications/history`, the longer `/notifications/history` prefix (System group) wins over `/notifications` (Overview group) — preserving backend-relevant scoping intent. For `/repair/my_tasks`, `/repair/my_tasks` (Overview) wins over `/repair` (Maintenance Operations).

### F. Route-to-permission resolution for all 263 routes
- No route path changed (263 routes intact).
- Effective permission for child routes may have shifted where their parent prefix moved groups (e.g., /repair/create still under /repair → Maintenance Operations perms; /manuals/* now under /manuals → Knowledge perms; /notifications/* under /notifications → Overview perms; /notifications/history under /notifications/history → System perms).
- These shifts are a consequence of the approved regrouping and are frontend-guard-level only. Backend authorization (api_permissions.php / requirePerm()) is untouched and not inferred from menu visibility.
- `/asset-reliability/*` remains under Reliability & RCA (D-07 NOT implemented). PASS.

### G. Fail-open behavior
- `route-perms.ts` not modified. Fail-open policy unchanged. PASS.

### H. Added/Removed/Changed mappings summary
- Added mappings: 0 new perm keys.
- Removed mappings: 0 perm keys.
- Changed perm-key→item mappings: 0 (each item keeps its perm key).
- Changed group ownership of items: yes (as authorized by D-02..D-06).
- Changed prefix behavior: yes (documented above) — consequence of regrouping, mechanism unchanged.

### Verdict
PASS — No unexpected permission key changes. Perm key set preserved (131/131). Prefix mechanism unchanged. /asset-reliability/* remains under Reliability & RCA. Fail-open unchanged. Route paths unchanged. Group ownership changes match approved D-02..D-06.