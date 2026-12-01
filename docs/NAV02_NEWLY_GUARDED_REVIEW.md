# NAV02_NEWLY_GUARDED_REVIEW.md
## CMMS-TPT — NAV-02 Newly Guarded Routes Review

Date: 2026-11-24 | Mode: READ-ONLY

### Routes newly guarded (baseline: fail-open → current: guarded)
| Route | Current Prefix | Current Perms | Baseline | Risk | Notes |
|---|---|---|---|---|---|
| /alert-center | /alert-center | dashboard, repair/my_tasks, notifications | fail-open (unmapped) | MEDIUM | Unmapped route per NAV-01.8 (INVESTIGATE). Now inherits Overview group perms. Could restrict users who previously had access. |
| /home | /home | dashboard, repair/my_tasks, notifications | fail-open (unmapped) | MEDIUM | Dashboard/home entry. Now guarded by Overview perms. |
| /my-repairs | /my-repairs | dashboard, repair/my_tasks, notifications | fail-open (unmapped) | MEDIUM | User's own repairs view. Now guarded by Overview perms. |
| /predictive-maintenance | /predictive-maintenance | pm_am, pm_am/calendar, pm_am/checksheet, pm_am/create, inspections, planning, planning/calendar, field/plan, shutdown, pm_am/batch_schedule, inspections/run, inspections/templates, process_flows | fail-open (unmapped) | MEDIUM | Unmapped route per NAV-01.8. Now inherits Maintenance Planning perms. |

### Security Review
- All 4 routes were previously fail-open (unmapped) → any authenticated user could access.
- They are now guarded by group perm unions, which may restrict access for some roles.
- This is an unintended authorization change (not approved). Must be a user decision.
- Recommended: revert to fail-open for these 4 unless an explicit perm requirement is documented and approved.

### Verdict
REQUIRES USER DECISION. Recommend restoring fail-open (baseline) for all 4 unless approved otherwise.