# NAV018_FINAL_CHANGELOG.md
## CMMS-TPT — NAV-01.8 Final Change Log

Audit date: 2026-11-24  |  Mode: READ-ONLY — DOCUMENTATION ONLY
Scope: reconciliation of 7 NAV-01.8 documents + 2 new deliverables. No source code, route, DB, API, auth, role, permission, or deployment changes.

---

## Summary of changed files

| File | Action |
|---|---|
| NAV018_FINAL_MENU_MAPPING.md | Revised |
| NAV018_ROUTE_TO_MENU_MAP.csv | Revised |
| NAV018_DECISION_REGISTER.md | Revised |
| NAV018_PERMISSION_IMPACT.md | Revised |
| NAV018_UX_NAVIGATION_SPEC.md | Revised |
| NAV018_VALIDATION_REPORT.md | Revised |
| NAV018_RECONCILIATION_REPORT.md | Revised (final pass) |
| NAV018_FINAL_EVIDENCE_VALIDATION.md | New |
| NAV018_FINAL_CHANGELOG.md | New |

---

## Detailed changes (final reconciliation pass)

### 1. NAV018_ROUTE_TO_MENU_MAP.csv

| Row / Field | Old value | New value | Reason | Evidence |
|---|---|---|---|---|
| /dashboard, decision | KEEP | MOVE | Aligns with D-06 (dashboard moved to Overview) | sidebar-nav.tsx: /dashboard currently in nav.work_orders group; FINAL_MENU_MAPPING §4.1 lists under Overview |
| /repair/my_tasks, decision | KEEP | MOVE | Aligns with D-05 (my tasks moved to Overview) | sidebar-nav.tsx: /repair/my_tasks in nav.work_orders; FINAL_MENU_MAPPING §4.1 |
| /scan, reason | Child/detail/create-edit/utility route under parent | Utility / Outside Sidebar - QR scan mobile | Clarify outside-sidebar utility disposition | sidebar-nav.tsx: /scan not in NAV_GROUPS items; D-19 |
| /sync-center, reason | Child/detail/create-edit/utility route under parent | Utility / Outside Sidebar - PWA offline sync | Clarify outside-sidebar utility disposition | D-19 |
| /editor, permission_key | settings (inherited via prefix /editor; backend menu_module_map maps editor->settings) | settings (frontend: inherited via prefix /editor; backend: menu_module_map maps editor->settings) | Separate backend mapping from frontend guard verification | src/helpers/menu_module_map.php L169 |
| /editor, evidence_status | Verified (source) | Backend verified (menu_module_map.php L169); frontend guard inherited via prefix | Clarify verification scope | Source cited |
| /editor, reason | Child/detail/create-edit/utility route under parent | Child/detail/create-edit/utility route under parent (parent UNKNOWN; backend mapping verified) | Note parent conflict | NAV018_PERMISSION_IMPACT.md §3.1 |
| /home, reason | Child/detail/create-edit/utility route under parent | Re-export of /dashboard/my; no route guard (fail-open GAP) | Reflect re-export + fail-open gap | frontend/app/(dashboard)/home/page.tsx |
| /assets, permission_key | N/A (inherited: Asset Management group via prefix /assets) | N/A (inherited: Asset Management group via prefix /assets; no dedicated backend key) | Specify inherited permission per evidence | assets/page.tsx breadcrumb → /asset_registry |
| /assets/create, permission_key | N/A (inherited: Asset Management group via prefix /assets) | N/A (inherited: Asset Management group via prefix /assets; no dedicated backend key) | Specify inherited permission per evidence | assets/create/page.tsx breadcrumb → /asset_registry |

### 2. NAV018_FINAL_MENU_MAPPING.md

| Section | Old value | New value | Reason | Evidence |
|---|---|---|---|---|
| §4.2 Permission keys | dashboard, repair, ..., repair/my_tasks, ..., manuals (14 keys) | repair, repair/request, repair/assign, repair/tracking, field, repair/workload, repair/kanban, repair/history, approval, forms, forms/designer (11 keys) | Remove permission keys moved to Overview/Knowledge not used by this group | CSV sidebar perm set for Maintenance Operations = 11 |
| §4.4 Permission keys | 12 keys (missing bom_tree/criticality) | 14 keys (+ asset_registry/bom_tree, asset_registry/criticality) | Add keys present in CSV sidebar items | CSV Asset Management sidebar perms = 14 |
| §4.4 Child/hidden routes | included /asset-reliability and sub-routes | removed /asset-reliability/* (sidebar items) | Sidebar items are not child/hidden routes | §4.4 items table |
| §4.5 Note | claimed entries listed under Reliability are cross-links (none listed) | clarified no /asset-reliability/* entry in items table; cross-links only | Fix misleading reference to non-existent table entries | §4.5 items table |
| §4.10 Permission keys | 10 keys (incl. analytics/intelligence, analytics/advanced) | 8 keys (removed the two slash variants) | Slash variants are not separate perm keys in source | CSV Analytics sidebar perms = 8 (all 'analytics') |
| §4.11 Child/hidden routes | included /knowledge/reviews (duplicate of sidebar item) | removed duplicate | Avoid duplicate listing | §4.11 items table |
| §4.12 Permission keys | 17 keys (incl. notifications, settings/* variants) | 11 keys (audit_log, editor/builder, feedback, notifications/history, pages, register, roles, settings, settings/notifications, system_health, users) | Align with CSV sidebar perm set | CSV System sidebar perms = 11 |
| §4.1 Child/hidden routes | /my-repairs listed as normal child page | moved to Investigate / Cross-link note | /my-repairs is INVESTIGATE, not normal child | NAV017C suspicious route investigation |
| §4.1 Child/hidden routes | /alert-center only in Cross-links | added to Investigate / Cross-link note | Clarify contextual owner, no sidebar link | D-04, D-16 |

### 3. NAV018_DECISION_REGISTER.md

| ID | Old value | New value | Reason | Evidence |
|---|---|---|---|---|
| D-04 | MOVE /alert-center → Overview (INVESTIGATE) | MOVE (contextual owner only): owner = Overview, menu_visibility = None, no sidebar link; final keep/remove pending D-16 | Separate owner assignment from keep/remove decision | CSV /alert-center: owner Overview, vis None, decision INVESTIGATE |
| D-16 | INVESTIGATE /alert-center duplicate of /notifications | INVESTIGATE (keep/remove): independent of D-04 | Clarify scope | NAV017C |

### 4. NAV018_PERMISSION_IMPACT.md

| Section | Change | Reason | Evidence |
|---|---|---|---|
| §2 (Maintenance Operations keys) | removed dashboard, repair/my_tasks, manuals | Align with CSV | §2 comparison |
| §2 (Analytics & Reports keys) | removed analytics/intelligence, analytics/advanced | Align with CSV | CSV |
| §2 (System keys) | replaced with 11 CSV keys | Align with CSV | CSV |
| §3.2 (new) | Added frontend route guard vs backend API authorization separation | Explicit separation per requirement | route-perms.ts, api_permissions.php |

### 5. NAV018_UX_NAVIGATION_SPEC.md

| Section | Change | Reason | Evidence |
|---|---|---|---|
| New §0 | Added scope boundary: existing vs proposed; fail-open unchanged; fail-closed separate | Separate existing/proposed behavior | sidebar-nav.tsx, dashboard/layout.tsx, dashboard/page.tsx |
| §8 | Annotated localStorage group-state as Proposed | Current code uses single openKey without persistence | sidebar-nav.tsx (no localStorage) |
| §6 | Annotated favorites as Proposed; recent as Existing | Evidence check | dashboard/page.tsx FREQ_KEY |

### 6. NAV018_VALIDATION_REPORT.md

| Section | Change | Reason | Evidence |
|---|---|---|---|
| §7 | Deliverables table revised to 9 files (Created/Updated) | Reflect final state | git status |
| §4 | Dynamic route parent table retained (19 PASS) + /editor NOT VERIFIED | Evidence-based status | CSV parent verification |
| §6 | Decision count 23 retained | D-23 exists | DECISION_REGISTER |
| §8 | Permission preservation with set-equality evidence | No "no code touched" as sole evidence | 131/131 set equality |

### 7. NAV018_RECONCILIATION_REPORT.md

| Section | Change | Reason | Evidence |
|---|---|---|---|
| Final pass | Noted additional revisions in this pass | Keep report current | This changelog |

### 8. New files

| File | Purpose |
|---|---|
| NAV018_FINAL_EVIDENCE_VALIDATION.md | Final evidence validation summary (PASS/FAIL/NOT VERIFIED) |
| NAV018_FINAL_CHANGELOG.md | This file |

---

## Cross-document consistency (final)

- Total routes: 263 (CSV, all docs)
- Static: 244 / Dynamic: 19
- Sidebar hrefs: 141 (Primary 63 + Secondary 78)
- Groups: 12
- Outside sidebar: 8
- Legacy candidates: 12 (11 Redirect + 1 Deprecation Candidate)
- Permission gaps: 14
- Decisions: D-01..D-23
- Permission keys: 0 added / 0 removed / 0 renamed (verified by set equality per group)
- Cross-links not counted as duplicate primary owners (verified: 141 unique item routes)

## Status

All acceptance gates evaluated. See NAV018_VALIDATION_REPORT.md §10 and NAV018_FINAL_EVIDENCE_VALIDATION.md §F. NAV-02 not started. Awaiting user approval.

---

## Final quality gate pass (2026-11-24)

- Deliverable classification corrected: 7 original + 2 reconciliation + 2 acceptance = 11.
- /assets permission evidence rewritten: navigation parent /asset_registry; frontend guard verified via route-perms.ts prefix; backend key none; backend read scoping NOT VERIFIED (breadcrumb no longer used as permission evidence).
- /editor permission evidence rewritten: backend mapping editor→settings; frontend guard verified independently via route-perms.ts prefix; parent UNKNOWN.
- Fail-open wording corrected: frontend route guard does not enforce permission for unmapped routes; backend authorization and data access not verified.
- G07/G08/G12 gate wording corrected.
- All counts preserved (263/244/19/141/63/78/12/8/12/14/23; decisions and classification unchanged).

---

## Final pass (additional changes)

- D-02 updated to cover /manuals, /manuals/create, /manuals/edit.
- D-20 updated with exception note for routes moved per parent.
- D-07 marked Proposed (NOT VERIFIED in source; current sidebar lists /asset-reliability/* under Reliability group).
- CSV: 3 redirect edit pages reclassified from Create/Edit Page to Legacy/Alias (Legacy/Alias 9→12, Create/Edit 32→29).
- VALIDATION_REPORT §5.2 classification counts updated.
- FINAL_MENU_MAPPING §4.5 note updated to mark D-07 as Proposed.
- FINAL_EVIDENCE_VALIDATION §G updated with items 7-8.