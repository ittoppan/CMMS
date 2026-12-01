# NAV018_FINAL_MENU_MAPPING.md
## CMMS-TPT — Final Menu Mapping & Navigation Blueprint (NAV-01.8)

Audit date: 2026-11-24  |  Mode: READ-ONLY — DESIGN & DOCUMENTATION ONLY

Source of truth: actual Next.js App Router under `frontend/app/` (263 routes) + `frontend/components/dashboard/sidebar-nav.tsx` NAV_GROUPS (141 unique hrefs). All figures verified in NAV-01.7C.

---

## 1. Final Navigation Architecture Summary

| Metric | Value |
|---|---:|
| Total routes | 263 |
| Static routes | 244 |
| Dynamic routes | 19 |
| Existing sidebar unique hrefs | 141 |
| Final recommended sidebar groups | **12** |
| Primary sidebar entries | **63** |
| Secondary (collapsed) entries | **78** |
| Routes not directly in sidebar | 122 |
| Unmapped (no sidebar link) | 14 |
| Legacy/Alias candidates | 12 (11 Redirect + 1 Deprecation Candidate) |
| Re-export pages | 1 |
| Permission keys preserved | all (no rename/remove) |

### Evaluated candidate groups (14) → Final decision

| # | Candidate group | Final decision |
|---:|---|---|
| 1 | Overview | KEEP (core) |
| 2 | Maintenance Operations | KEEP (core) |
| 3 | Maintenance Planning | KEEP (absorbs #8) |
| 4 | Asset Management | KEEP |
| 5 | Reliability & RCA | KEEP |
| 6 | Calibration | KEEP |
| 7 | Spare Parts & Inventory | KEEP |
| 8 | Planning & Scheduling | **MERGE** into Maintenance Planning (see §3) |
| 9 | Supervisor | KEEP |
| 10 | Workforce | KEEP |
| 11 | Analytics & Reports | KEEP |
| 12 | Knowledge & Documents | KEEP |
| 13 | System | KEEP |
| 14 | Additional group | NOT NEEDED (no genuine gap) |

Final group count: **12**. No new routes created.

---

## 2. Design Principles Applied

- Engineer-first workflow: My Work, Repair Request, Work Orders, PM, Inspection first.
- Single canonical Primary Owner per route; contextual cross-links instead of duplicate menu entries.
- Maximum 2 levels (group → item); secondary items collapsed behind "show more".
- Permission-aware: every sidebar item retains its existing `perm` key; `useMenuPermission().canShow()` unchanged.
- Responsive: collapsible sidebar (desktop), compact (tablet), touch-first bottom/quick access (mobile).
- No emoji icons; Lucide icons only; TOPPAN navy/white/blue/teal.

---

## 3. Key Structural Decisions (summary)

1. **Planning & Scheduling merged into Maintenance Planning.** Overlap evidence: `/shutdown` and `/process-flows` already lived in Maintenance Planning; `/planning`, `/planning/calendar` are planning hubs; `/field/plan` belongs with field work but is retained as "Field Plan" inside Maintenance Planning to avoid a 1-item group. Avoids duplicate groups and excessive depth.
2. **Manuals moved** from Maintenance Operations → Knowledge & Documents (content/knowledge ownership).
3. **Notifications moved** from System → Overview (daily user-facing surface); `/notifications/history` stays System.
4. **Alert Center moved** into Overview (as contextual entry, flagged INVESTIGATE).
5. **My Tasks / My Repairs moved** into Overview ("My Work").
6. **Dashboard moved** into Overview.
7. **Asset Registry vs Assets (alt)**: `/assets` and `/assets/create` retained as child routes of Asset Management (cross-link from `/asset_registry`); no merge of URLs in this phase (pending evidence).
8. **Reliability namespaces**: `/asset-reliability/*` owned by Asset Management; `/reliability/*` owned by Reliability & RCA. Distinct owners, no duplicate primary entries.
9. **Calibration** remains a dedicated group (15 items, but split primary/secondary).
10. **System group** keeps auth/utility pages as outside-sidebar entries (not sidebar items).

---

## 4. Final Menu Tree (12 groups)

Icon names are Lucide. Thai labels are display names (final i18n keys to be aligned in NAV-02). "P" = Primary (always visible), "S" = Secondary (collapsed behind "show more").

### 4.1 Overview
- Thai: ภาพรวม
- Icon: Home
- Purpose: Personal dashboard, my work, notifications, alerts.
- Primary users: All authenticated users.
- Default landing: /dashboard
- Permission keys: dashboard, repair/my_tasks, notifications
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /dashboard | dashboard |
  | P | /repair/my_tasks | repair/my_tasks |
  | P | /notifications | notifications |
- Child/hidden routes (not in sidebar): /home (re-export of /dashboard/my), /dashboard/my, /dashboard/list, /dashboard/backlog-aging, /dashboard/data-quality, /dashboard/facility, /dashboard/lubrication, /dashboard/pm-compliance, /dashboard/predictive-ai, /dashboard/production-impact, /dashboard/shift-handover, /dashboard/utility-energy, /dashboard/wallboard
- Investigate / Cross-link (not normal child pages): /my-repairs (INVESTIGATE, possible duplicate of /repair/my_tasks); /alert-center (INVESTIGATE, possible duplicate of /notifications; contextual cross-link only, menu_visibility None until approved)
- Cross-links: /my-repairs ↔ /repair/my_tasks; /home ↔ /dashboard/my; /alert-center ↔ /notifications
- Mobile: pinned quick access to My Work + Repair Request.

### 4.2 Maintenance Operations
- Thai: งานซ่อมบำรุง
- Icon: Wrench
- Purpose: Repair requests, work orders, assignment, tracking, approval, forms, field work.
- Primary users: Technicians, supervisors, engineers.
- Default landing: /repair
- Permission keys: repair, repair/request, repair/assign, repair/tracking, field, repair/workload, repair/kanban, repair/history, approval, forms, forms/designer
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /repair | repair |
  | P | /repair/assign | repair/assign |
  | P | /repair/request | repair/request |
  | P | /repair/tracking | repair/tracking |
  | S | /approval | approval |
  | S | /field | field |
  | S | /forms | forms |
  | S | /forms/designer | forms/designer |
  | S | /repair/history | repair/history |
  | S | /repair/kanban | repair/kanban |
  | S | /repair/workload | repair/workload |
- Child/hidden routes: /repair/create, /repair/edit, /repair/view, /repair/print, /repair/my_tasks (moved to Overview), /field/work/[id], /forms/run/[id], /approval/center, /manuals (moved to Knowledge)
- Cross-links: /repair-request (legacy) → /repair/request; /manuals → Knowledge & Documents.

### 4.3 Maintenance Planning
- Thai: วางแผนบำรุงรักษา
- Icon: CalendarDays
- Purpose: PM/AM, inspections, shutdown, process flows, planning calendar, field plan.
- Primary users: Planners, supervisors, engineers.
- Default landing: /pm_am
- Permission keys: pm_am, pm_am/calendar, pm_am/checksheet, pm_am/create, inspections, pm_am/batch_schedule, inspections/run, inspections/templates, field/plan, planning, planning/calendar, shutdown, process_flows
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /field/plan | field/plan |
  | P | /inspections | inspections |
  | P | /planning | planning |
  | P | /planning/calendar | planning/calendar |
  | P | /pm_am | pm_am |
  | P | /pm_am/calendar | pm_am/calendar |
  | P | /pm_am/checksheet | pm_am/checksheet |
  | P | /pm_am/create | pm_am/create |
  | P | /shutdown | shutdown |
  | S | /inspections/run | inspections/run |
  | S | /inspections/templates | inspections/templates |
  | S | /pm_am/batch_schedule | pm_am/batch_schedule |
  | S | /process-flows | process_flows |
- Child/hidden routes: /pm_am/dashboard, /pm_am/edit, /pm_am/view, /pm_am/plans, /pm_am/plans/create, /pm_am/plans/[id], /pm_am/checklists, /inspections/history, /shutdown/[id], /predictive-maintenance (INVESTIGATE)
- Cross-links: /predictive-maintenance ↔ /pm_am, /analytics.

### 4.4 Asset Management
- Thai: จัดการเครื่องจักร
- Icon: Building2
- Purpose: Asset registry, facility layout, QR, borrowing, asset reliability.
- Primary users: Engineers, maintenance planners.
- Default landing: /asset_registry
- Permission keys: asset_registry, qr-sheet, equipment_borrowing, asset_reliability, asset_reliability/critical, asset_reliability/lifecycle, asset_reliability/aging, asset_reliability/replacement, asset_reliability/overhaul, asset_reliability/data-quality, asset_reliability/reports, asset_reliability/config, asset_registry/bom_tree, asset_registry/criticality
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /asset-reliability | asset_reliability |
  | P | /asset_registry | asset_registry |
  | P | /facility-layout | asset_registry |
  | P | /qr-sheet | qr-sheet |
  | S | /asset-reliability/aging | asset_reliability/aging |
  | S | /asset-reliability/config | asset_reliability/config |
  | S | /asset-reliability/critical | asset_reliability/critical |
  | S | /asset-reliability/data-quality | asset_reliability/data-quality |
  | S | /asset-reliability/lifecycle | asset_reliability/lifecycle |
  | S | /asset-reliability/overhaul | asset_reliability/overhaul |
  | S | /asset-reliability/replacement | asset_reliability/replacement |
  | S | /asset-reliability/reports | asset_reliability/reports |
  | S | /asset_registry/bom_tree | asset_registry/bom_tree |
  | S | /asset_registry/criticality | asset_registry/criticality |
  | S | /equipment_borrowing | equipment_borrowing |
- Child/hidden routes: /asset_registry/create, /edit, /view, /plant_map, /oee, /assets, /assets/create
- Cross-links: /assets ↔ /asset_registry; /asset-reliability/profile (contextual).

### 4.5 Reliability & RCA
- Thai: ความเชื่อถือได้และ RCA
- Icon: ShieldCheck
- Purpose: Reliability analysis, MTBF/MTTR, failure modes, RCA, studies.
- Primary users: Reliability engineers, analysts.
- Default landing: /reliability
- Permission keys: reliability, reliability/assets, reliability/failure-modes, reliability/bad-actors, mtbf_mttr, rca, reliability/trend, reliability/weibull, reliability/pm-effectiveness, reliability/growth, reliability/studies, reliability/data-quality, reliability/config, rca/events, rca/taxonomy
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /mtbf_mttr | mtbf_mttr |
  | P | /mtbf_mttr/production_hours | mtbf_mttr |
  | P | /rca | rca |
  | P | /reliability | reliability |
  | P | /reliability/assets | reliability/assets |
  | P | /reliability/bad-actors | reliability/bad-actors |
  | P | /reliability/failure-modes | reliability/failure-modes |
  | S | /rca/events | rca/events |
  | S | /rca/taxonomy | rca/taxonomy |
  | S | /reliability/config | reliability/config |
  | S | /reliability/data-quality | reliability/data-quality |
  | S | /reliability/growth | reliability/growth |
  | S | /reliability/pm-effectiveness | reliability/pm-effectiveness |
  | S | /reliability/studies | reliability/studies |
  | S | /reliability/trend | reliability/trend |
  | S | /reliability/weibull | reliability/weibull |
- Note: /asset-reliability/* is currently listed under the Reliability group in source sidebar (sidebar-nav.tsx, nav.reliability). The blueprint (D-07) PROPOSES moving primary ownership to Asset Management with contextual cross-links from Reliability. This is NOT yet implemented in source (pending NAV-02). Cross-links are Proposed IA, not Source-verified. No /asset-reliability/* entry is counted in this group's routes in the target IA.
- Child/hidden routes: /reliability/assets/[id], /reliability/studies/[id], /rca/[id], /rca/new, /rca/events, /rca/taxonomy, /mtbf_mttr/create, /edit, /production_hours/create, /edit.

### 4.6 Calibration
- Thai: สอบเทียบ
- Icon: Gauge
- Purpose: Instruments, plans, schedule, execution, certificates, OOT, PO, tracking, reports.
- Primary users: Calibration technicians, QA.
- Default landing: /calibration
- Permission keys: calibration, calibration/instruments, calibration/plans, calibration/schedule, calibration/certificates, calibration/dashboard, calibration/standards, calibration/procedures, calibration/oot, calibration/reports, calibration/data-quality, calibration/mobile, calibration/config, calibration/po, calibration/tracking
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /calibration | calibration |
  | P | /calibration/certificates | calibration/certificates |
  | P | /calibration/instruments | calibration/instruments |
  | P | /calibration/plans | calibration/plans |
  | P | /calibration/schedule | calibration/schedule |
  | S | /calibration/config | calibration/config |
  | S | /calibration/dashboard | calibration/dashboard |
  | S | /calibration/data-quality | calibration/data-quality |
  | S | /calibration/mobile | calibration/mobile |
  | S | /calibration/oot | calibration/oot |
  | S | /calibration/po | calibration/po |
  | S | /calibration/procedures | calibration/procedures |
  | S | /calibration/reports | calibration/reports |
  | S | /calibration/standards | calibration/standards |
  | S | /calibration/tracking | calibration/tracking |
- Child/hidden routes: /calibration/create, /edit, /instruments/[id], /run/[id], /calendar.

### 4.7 Spare Parts & Inventory
- Thai: อะไหล่และคลัง
- Icon: Boxes
- Purpose: Parts, stock, issue/return, stock take, reservations, Sage, optimization, reorder, suppliers, contractors.
- Primary users: Storekeepers, buyers, maintenance.
- Default landing: /spare_parts
- Permission keys: spare_parts, spare_parts/balances, spare_parts/issue_center, suppliers, spare_parts/overview, spare_parts/returns, spare_parts/stock_take, spare_parts/sage_shipments, spare_parts/sage_po, spare_parts/sage_sync, spare_parts/optimization, contractor, contractor/work
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /spare_parts | spare_parts |
  | P | /spare_parts/balances | spare_parts/balances |
  | P | /spare_parts/issue_center | spare_parts/issue_center |
  | P | /suppliers | suppliers |
  | S | /contractors | contractor |
  | S | /contractors/work | contractor/work |
  | S | /spare_parts/optimization | spare_parts/optimization |
  | S | /spare_parts/overview | spare_parts/overview |
  | S | /spare_parts/returns | spare_parts/returns |
  | S | /spare_parts/sage_po | spare_parts/sage_po |
  | S | /spare_parts/sage_shipments | spare_parts/sage_shipments |
  | S | /spare_parts/sage_sync | spare_parts/sage_sync |
  | S | /spare_parts/stock_take | spare_parts/stock_take |
- Child/hidden routes: /spare_parts/create, /edit, /reservations, /contractors/[id], /create, /suppliers/create, /edit, /spare-reorder (INVESTIGATE)
- Cross-links: /spare-reorder ↔ /spare_parts.

### 4.8 Supervisor
- Thai: หัวหน้างาน
- Icon: BadgeCheck
- Purpose: Supervisor dashboard, queue, review, plan, verify.
- Primary users: Supervisors.
- Default landing: /supervisor
- Permission keys: supervisor, supervisor/queue, supervisor/review, supervisor/plan, supervisor/verify
- Items: all Primary (5):
  | Type | Route | Permission |
  |---|---|---|
  | P | /supervisor | supervisor |
  | P | /supervisor/plan | supervisor/plan |
  | P | /supervisor/queue | supervisor/queue |
  | P | /supervisor/review | supervisor/review |
  | P | /supervisor/verify | supervisor/verify |

### 4.9 Workforce
- Thai: กำลังคน
- Icon: Users
- Purpose: Technicians, skills, certifications, training, capacity, shifts, crews, conflicts, my workforce.
- Primary users: HR, supervisors, workforce planners.
- Default landing: /workforce
- Permission keys: workforce, workforce/technicians, workforce/skills, workforce/certifications, workforce/training, workforce/capacity, workforce/shifts, workforce/crews, workforce/conflicts, workforce/mine
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /workforce | workforce |
  | P | /workforce/certifications | workforce/certifications |
  | P | /workforce/skills | workforce/skills |
  | P | /workforce/technicians | workforce/technicians |
  | P | /workforce/training | workforce/training |
  | S | /workforce/capacity | workforce/capacity |
  | S | /workforce/conflicts | workforce/conflicts |
  | S | /workforce/crews | workforce/crews |
  | S | /workforce/mine | workforce/mine |
  | S | /workforce/shifts | workforce/shifts |
- Child/hidden routes: /workforce/technicians/[userId].

### 4.10 Analytics & Reports
- Thai: วิเคราะห์และรายงาน
- Icon: BarChart3
- Purpose: Analytics, KPI, intelligence, advanced, ESG, TCO, reports hub, report center, andon, cost, budget.
- Primary users: Managers, analysts.
- Default landing: /analytics
- Permission keys: analytics, reports, reports/monthly_pdf, andon-board, cost, budget, reports/export_excel, reports/import_excel
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /analytics | analytics |
  | P | /analytics/kpi | analytics |
  | P | /andon-board | andon-board |
  | P | /budget | budget |
  | P | /cost | cost |
  | P | /reports | reports |
  | P | /reports/monthly_pdf | reports/monthly_pdf |
  | S | /analytics/advanced | analytics |
  | S | /analytics/intelligence | analytics |
  | S | /reports/export_excel | reports/export_excel |
  | S | /reports/import_excel | reports/import_excel |
- Child/hidden routes: /analytics/esg_carbon, /analytics/tco, /reports/* (12 report-center pages), /reports/report-center, /alert-center (INVESTIGATE, cross-link to /notifications).

### 4.11 Knowledge & Documents
- Thai: องค์ความรู้และเอกสาร
- Icon: BookOpen
- Purpose: Knowledge base, articles, gaps, reviews, taxonomy, usage, documents, engineering changes, safety/LOTO, IoT, manuals.
- Primary users: Engineers, safety officers, document controllers.
- Default landing: /knowledge
- Permission keys: knowledge, knowledge/search, knowledge/articles, document_control/overview, engineering_change/overview, safety/work_permit, iot/monitor, knowledge/articles/create, knowledge/gaps, knowledge/reviews, knowledge/categories, knowledge/usage, manuals
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /documents | document_control/overview |
  | P | /engineering-changes | engineering_change/overview |
  | P | /iot/monitor | iot/monitor |
  | P | /knowledge | knowledge |
  | P | /knowledge/articles | knowledge/articles |
  | P | /knowledge/search | knowledge/search |
  | P | /safety/work_permit | safety/work_permit |
  | S | /knowledge/articles/create | knowledge/articles/create |
  | S | /knowledge/gaps | knowledge/gaps |
  | S | /knowledge/reviews | knowledge/reviews |
  | S | /knowledge/taxonomy | knowledge/categories |
  | S | /knowledge/usage | knowledge/usage |
  | S | /manuals | manuals |
- Child/hidden routes: /knowledge/articles/[id], /create, /edit, /knowledge/gaps/[id], /documents/[id], /create, /edit, /review, /engineering-changes/[id], /create, /edit, /requests, /safety/work_permit/[id], /create, /iot/condition.

### 4.12 System
- Thai: ระบบ
- Icon: Settings
- Purpose: Settings, users, roles, notifications history, audit log, feedback, pages CMS, editor, profile, password, install, sync, scan, TV, onboarding.
- Primary users: Admins.
- Default landing: /settings
- Permission keys: audit_log, editor/builder, feedback, notifications/history, pages, register, roles, settings, settings/notifications, system_health, users
- Items:
  | Type | Route | Permission |
  |---|---|---|
  | P | /register | register |
  | P | /settings | settings |
  | P | /users | users |
  | S | /audit-log | audit_log |
  | S | /editor/builder | editor/builder |
  | S | /feedback | feedback |
  | S | /notifications/history | notifications/history |
  | S | /pages | pages |
  | S | /roles | roles |
  | S | /settings/design | settings |
  | S | /settings/health | system_health |
  | S | /settings/menus | settings |
  | S | /settings/notifications | settings/notifications |
  | S | /settings/pwa | settings |
  | S | /settings/repair-options | settings |
  | S | /settings/services | settings |
- Child/hidden routes: /settings/master/[entity], /settings/notification-prefs, /settings/notification-rules, /settings/push, /users/create, /edit, /leaderboard, /roles/create, /edit, /pages/[slug], /editor, /onboarding, /profile, /change-password, /install, /sync-center, /scan, /tv, / (root).

---

## 5. Outside-Sidebar Entries (not in sidebar, KEEP OUTSIDE SIDEBAR)

| Route | Type | Reason |
|---|---|---|
| / | Hidden/System | Root landing/redirect |
| /login | Auth Page | Auth entry |
| /install | Utility Page | PWA install |
| /onboarding | Hidden/System | First-run onboarding |
| /change-password | Utility Page | Self-service password |
| /profile | Utility Page | Header avatar menu |
| /scan | Utility Page | QR scan (mobile) |
| /sync-center | Utility Page | PWA offline sync |

These are reachable via header/quick actions, not sidebar.

---

## 6. Legacy / Alias Candidates (LEGACY CANDIDATE)

| Route | Canonical target | Evidence needed |
|---|---|---|
| /repair-request | /repair/request | confirm no unique data |
| /tv | /dashboard/wallboard | confirm wallboard parity |
| /contractors/permits | /contractors | redirect already |
| /documents/edit | /documents | redirect already |
| /documents/engineering-changes | /engineering-changes | redirect already |
| /documents/forms | /forms | redirect already |
| /documents/manuals | /manuals | redirect already |
| /documents/review | /documents | redirect already |
| /documents/shutdown | /shutdown | redirect already |
| /engineering-changes/edit | /engineering-changes | redirect already |
| /engineering-changes/requests | /engineering-changes | redirect already |
| /knowledge/articles/edit | /knowledge/articles | redirect already |

No deletion in this phase. Deprecation decision pending user approval.

---

## 7. Needs Investigation (INVESTIGATE)

| Route | Question | Cross-link |
|---|---|---|
| /my-repairs | Duplicate of /repair/my_tasks? | /repair/my_tasks |
| /alert-center | Duplicate of /notifications? | /notifications |
| /predictive-maintenance | Overlaps /pm_am and analytics? | /pm_am, /analytics |
| /spare-reorder | Overlaps /spare_parts? | /spare_parts |

Pending usage analytics / user decision. Marked in NAV018_DECISION_REGISTER.md.

---

## 8. Permission Preservation

- All 141 sidebar items retain their existing `perm` keys (no rename/remove).
- No permission keys added.
- Role definitions, role 5 viewer read-only, admin full access unchanged.
- Backend API authorization (E11-1/E11-2) unchanged.
- Permission gaps (14 unmapped routes) documented in NAV018_PERMISSION_IMPACT.md.

---

## 9. Route-to-Group Mapping (counts)

| Group | Routes | Primary sidebar | Secondary sidebar |
|---|---:|---:|---:|
| Overview | 18 | 3 | 0 |
| Maintenance Operations | 19 | 4 | 7 |
| Maintenance Planning | 23 | 9 | 4 |
| Asset Management | 25 | 4 | 11 |
| Reliability & RCA | 24 | 7 | 9 |
| Calibration | 20 | 5 | 10 |
| Spare Parts & Inventory | 22 | 4 | 9 |
| Supervisor | 5 | 5 | 0 |
| Workforce | 11 | 5 | 5 |
| Analytics & Reports | 26 | 7 | 4 |
| Knowledge & Documents | 33 | 7 | 6 |
| System | 37 | 3 | 13 |
| **Total** | **263** | **63** | **78** |

Note: /asset-reliability/* primary owner = Asset Management (25 routes includes 9 asset-reliability routes). Reliability & RCA sidebar shows them as contextual secondary (cross-link), not duplicate primary ownership.

---

**NAV-01.8 FINAL MENU MAPPING — READY FOR USER REVIEW**
