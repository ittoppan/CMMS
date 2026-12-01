# NAV018_DECISION_REGISTER.md
## CMMS-TPT — Decision Register (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY

Columns: ID | Decision | Old state | New state | Reason | User impact | Evidence | Risk | Approval required

| ID | Decision | Old state | New state | Reason | User impact | Evidence | Risk | Approval required |
|---|---|---|---|---|---|---|---|---|
| D-01 | MERGE group | 14 candidate groups (Planning & Scheduling separate) | 12 final groups (merged into Maintenance Planning) | Overlap: /shutdown, /process-flows already in Maintenance Planning; /planning, /planning/calendar are hubs; /field/plan fits field work. Avoids 1-item group. | Fewer top-level groups; planning items still reachable. | NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md overlap groups; NAV017C canonical ownership. | Low | Yes (menu restructure) |
| D-02 | MOVE | /manuals, /manuals/create, /manuals/edit in Maintenance Operations | /manuals, /manuals/create, /manuals/edit in Knowledge & Documents | Manuals are content/knowledge, not repair work. Covers /manuals, /manuals/create, /manuals/edit (all moved per parent). | Users find manuals under Knowledge. | NAV01_ROUTE_RELATIONSHIP_MAP.md cluster I; NAV017C ownership; CSV: /manuals (MOVE, Secondary), /manuals/create, /manuals/edit (MOVE, None). | Low | Yes |
| D-03 | MOVE | /notifications in System | /notifications in Overview | Daily user-facing surface. | Faster access to notifications. | NAV01_PROPOSED_INFORMATION_ARCHITECTURE.md. | Low | Yes |
| D-04 | MOVE (contextual owner only) | /alert-center (unmapped) | /alert-center owner = Overview (contextual); menu_visibility = None (no sidebar link) | Candidate duplicate of /notifications; contextual owner set, but no sidebar link created. Final keep/remove pending D-16. | No sidebar link until approved. | NAV017C suspicious route investigation; NAV018_ROUTE_TO_MENU_MAP.csv (/alert-center: owner Overview, vis None, decision INVESTIGATE). | Medium (possible duplicate) | Yes |
| D-05 | MOVE | /repair/my_tasks in Maintenance Operations | /repair/my_tasks in Overview (My Work) | Personal work is overview-level. | Faster personal work access. | Proposed IA Overview. | Low | Yes |
| D-06 | MOVE | /dashboard in Maintenance Operations (current sidebar) | /dashboard in Overview | Dashboard is overview-level. | Clearer IA. | Proposed IA. | Low | Yes |
| D-07 | CROSS-LINK (not duplicate primary) — PROPOSED | /asset-reliability/* currently listed under Reliability group in source sidebar (sidebar-nav.tsx nav.reliability) | Proposed: primary owner = Asset Management; Reliability entries become contextual cross-links (NOT yet in source) | Avoids duplicate primary owners in target IA. | If adopted, users reach via Asset Management; cross-link from Reliability. | Proposed IA only. Source evidence: sidebar-nav.tsx lists /asset-reliability/* under nav.reliability group, not Asset Management. Status: NOT VERIFIED as implemented (pending NAV-02). | Medium (requires NAV-02 implementation) | Yes |
| D-08 | CROSS-LINK | /assets vs /asset_registry | Keep both URLs; /assets as child/cross-link of Asset Management | Avoid URL rename in this phase. | No URL change. | NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md. | Low | Yes (future merge) |
| D-09 | CROSS-LINK | /reliability/* vs /asset-reliability/* | Distinct owners: Reliability & RCA vs Asset Management | Namespaces have different scope. | No change. | Canonical ownership. | Low | Yes |
| D-10 | CROSS-LINK | /documents/* vs /engineering-changes | Engineering changes canonical under Knowledge; documents/* redirects remain legacy aliases. | Redirects already in place. | No change. | 12 redirect pages. | Low | No (already redirect) |
| D-11 | CROSS-LINK | /knowledge vs /manuals | Manuals moved to Knowledge; cross-link retained. | Unified knowledge surface. | Manuals still reachable. | Proposed IA. | Low | Yes |
| D-12 | LEGACY CANDIDATE | /repair-request top-level | Alias of /repair/request | Legacy alias. | Deprecation pending. | NAV017C suspicious route. | Medium (if used externally) | Yes |
| D-13 | LEGACY CANDIDATE | /tv | Wallboard variant of /dashboard/wallboard | Possible duplicate. | Deprecation pending. | NAV017C suspicious route. | Medium | Yes |
| D-14 | LEGACY CANDIDATE | 12 legacy candidates: 11 server-side redirects (contractors/permits, documents/edit, documents/engineering-changes, documents/forms, documents/manuals, documents/review, documents/shutdown, engineering-changes/edit, engineering-changes/requests, knowledge/articles/edit, repair-request) + 1 standalone deprecation candidate (/tv) | Keep as legacy aliases (no deletion) | Redirects already canonicalize; /tv is a standalone wallboard variant pending deprecation decision. | No user impact. | NAV017C suspicious investigation; source page.tsx redirect() calls. | Low | No |
| D-15 | INVESTIGATE | /my-repairs | Possibly duplicate of /repair/my_tasks | Needs usage evidence. | Pending. | NAV017C. | Medium | Yes (user decision) |
| D-16 | INVESTIGATE (keep/remove) | /alert-center | Keep vs remove decision (duplicate of /notifications?) | Needs usage evidence; independent of D-04 owner assignment. | Pending. | NAV017C suspicious route investigation. | Medium | Yes |
| D-17 | INVESTIGATE | /predictive-maintenance | Overlaps /pm_am and analytics | Needs usage evidence. | Pending. | NAV017C. | Medium | Yes |
| D-18 | INVESTIGATE | /spare-reorder | Overlaps /spare_parts | Needs usage evidence. | Pending. | NAV017C. | Medium | Yes |
| D-19 | KEEP OUTSIDE SIDEBAR | /, /login, /install, /onboarding, /change-password, /profile, /scan, /sync-center | Remain outside sidebar | Auth/utility/mobile/PWA surfaces. | Access via header/quick actions. | NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md (8 outside sidebar after /register reconciled to sidebar). | Low | No |
| D-20 | KEEP | All other child/detail/create-edit/utility routes | Keep as child pages under parent sidebar owner | No URL changes. Exception: routes moved per parent (e.g. /manuals, /manuals/create, /manuals/edit moved to Knowledge & Documents under D-02) are not kept under the original parent. | No impact. | NAV017C canonical ownership. | Low | No |
| D-21 | PERMISSION | 14 unmapped routes fail-open at route level | Document as permission gaps; no fix in this phase | Safety: do not change guards now. | No change. | NAV017C_PERMISSION_GAP_REPORT.md. | High (security) | Yes (future) |
| D-22 | NO NEW PERMISSION KEYS | — | Preserve all existing perm keys | Permission architecture frozen. | No change. | MASTER_ROLE_PERMISSION_MATRIX.md. | Low | No |
| D-23 | RECONCILE /register | CSV decision said KEEP OUTSIDE SIDEBAR while classification/menu_visibility said Primary Sidebar | /register is a sidebar item (System group, perm register) per sidebar-nav.tsx; decision corrected to KEEP | Source code is authoritative; documentation aligned to source. | No user impact (already in sidebar). | frontend/components/dashboard/sidebar-nav.tsx System group items includes /register. | Low | No |

### Unresolved questions (require user decision before NAV-02)
1. Deprecate /repair-request, /my-repairs, /tv, /alert-center, /predictive-maintenance, /spare-reorder? (D-12, D-13, D-15–D-18)
2. Merge /assets into /asset_registry? (D-08)
3. Change fail-open route guard to fail-closed for unmapped routes? (D-21) — breaking, needs approval.
4. Whether to add a "Field & Mobile" group instead of keeping scan/sync/tv outside sidebar. (D-19)
5. Final Thai labels and icon choices (i18n alignment) in NAV-02.