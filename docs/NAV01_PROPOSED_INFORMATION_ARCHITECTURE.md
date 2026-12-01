# NAV01_PROPOSED_INFORMATION_ARCHITECTURE.md
## CMMS-TPT — Proposed Information Architecture (NAV-01)

Audit date: 2026-11-24  |  Status: PROPOSAL ONLY — awaiting user approval (NAV-02)

Note: Proposed tree uses only existing routes. No new routes created.

## Proposed top-level groups (Engineer-first)

Overview
├── Dashboard                          (/dashboard, /dashboard/my, /home)
├── My Work                            (/repair/my_tasks, /my-repairs)
├── Notifications                      (/notifications)
└── Alert Center                       (/alert-center)  [review]

Maintenance Operations
├── Repair Requests                    (/repair/request, /repair-request)
├── Work Orders                        (/repair, /repair/kanban, /repair/tracking, /repair/view, /repair/edit, /repair/print)
├── Assignment                         (/repair/assign)
├── Workload                           (/repair/workload)
├── History                            (/repair/history)
├── Approval                           (/approval, /approval/center)
├── Forms                              (/forms, /forms/designer, /forms/run/[id])
├── Manuals                            (/manuals, /create, /edit)
└── Field Work                         (/field, /field/plan, /field/work/[id])

Maintenance Planning
├── PM/AM Hub                          (/pm_am, /pm_am/dashboard)
├── PM Calendar                        (/pm_am/calendar)
├── PM Plans                           (/pm_am/plans, /create, /[id], /edit, /create)
├── PM Checksheets                     (/pm_am/checksheet, /checklists)
├── Batch Schedule                     (/pm_am/batch_schedule)
├── Inspections                        (/inspections, /history, /run, /templates)
├── Shutdown / Turnaround              (/shutdown, /[id])
├── Process Flows                      (/process-flows)
└── Predictive Maintenance             (/predictive-maintenance) [review]

Asset Management
├── Asset Registry                     (/asset_registry, /create, /edit, /view, /plant_map, /bom_tree, /criticality, /oee)
├── Assets (alt)                       (/assets, /create) [merge?]
├── Facility Layout                    (/facility-layout)
├── QR Sheets                          (/qr-sheet)
├── Equipment Borrowing                (/equipment_borrowing, /create, /edit)
└── Asset Reliability                  (/asset-reliability, /[id], /critical, /lifecycle, /aging, /replacement, /overhaul, /data-quality, /reports, /config, /profile)

Reliability & RCA
├── Reliability Hub                    (/reliability, /assets, /failure-modes, /bad-actors)
├── MTBF/MTTR                          (/mtbf_mttr, /edit, /create, /production_hours, /edit, /create)
├── RCA                                (/rca, /new, /[id], /events, /taxonomy)
├── Trend / Weibull / PM Effectiveness (/reliability/trend, /weibull, /pm-effectiveness, /growth, /studies, /studies/[id])
├── Data Quality                       (/reliability/data-quality, /asset-reliability/data-quality)
└── Config                             (/reliability/config, /asset-reliability/config)

Calibration
├── Calibration Hub                    (/calibration, /dashboard)
├── Instruments                        (/calibration/instruments, /[id], /create, /edit)
├── Plans / Schedule / Calendar        (/calibration/plans, /schedule, /calendar)
├── Run / Procedures / Standards       (/calibration/run/[id], /procedures, /standards)
├── Certificates / OOT / PO / Tracking (/calibration/certificates, /oot, /po, /tracking)
├── Reports / Data Quality             (/calibration/reports, /data-quality)
├── Mobile                             (/calibration/mobile)
└── Config                             (/calibration/config)

Spare Parts & Inventory
├── Spare Parts Hub                    (/spare_parts, /overview)
├── Stock / Balances / Stock Take      (/spare_parts/balances, /stock_take, /returns, /issue_center)
├── Sage Integration                   (/spare_parts/sage_shipments, /sage_po, /sage_sync)
├── Optimization                       (/spare_parts/optimization)
├── Reorder                            (/spare-reorder) [review]
├── Suppliers                          (/suppliers, /create, /edit)
└── Contractors                        (/contractors, /create, /[id], /permits, /work)

Planning & Scheduling
├── Planning Hub                       (/planning, /calendar)
├── Field Plan                         (/field/plan)
└── Shutdown                           (/shutdown, /[id])

Supervisor
├── Supervisor Hub                     (/supervisor)
├── Queue / Review / Plan / Verify     (/supervisor/queue, /review, /plan, /verify)

Workforce
├── Workforce Hub                      (/workforce)
├── Technicians / Skills / Certs / Training  (/workforce/technicians, /skills, /certifications, /training)
├── Capacity / Shifts / Crews / Conflicts    (/workforce/capacity, /shifts, /crews, /conflicts)
└── Mine                               (/workforce/mine)

Analytics & Reports
├── Analytics Hub                      (/analytics)
├── KPI / Intelligence / Advanced / TCO / ESG  (/analytics/kpi, /intelligence, /advanced, /tco, /esg_carbon)
├── Reports Hub                        (/reports, /reports/monthly_pdf)
├── Report Center (12)                 (/reports/work-orders, /requests, /pm, /inspections, /assets, /spare-parts, /cost, /downtime, /technicians, /sla, /mttr-mtbf, /scheduled)
├── Andon Board                        (/andon-board)
├── Cost / Budget                      (/cost, /budget)
└── Alert Center                       (/alert-center) [review]

Knowledge & Documents
├── Knowledge Hub                      (/knowledge, /search, /articles, /create, /edit, /[id])
├── Knowledge Gaps / Reviews / Taxonomy / Usage  (/knowledge/gaps, /gaps/[id], /reviews, /taxonomy, /usage)
├── Documents                          (/documents, /create, /edit, /[id], /review)
├── Engineering Changes                (/engineering-changes, /create, /edit, /[id], /requests)
├── Safety / LOTO                      (/safety/work_permit, /create, /[id])
├── IoT Monitor                        (/iot/monitor)
└── Manuals                            (/manuals, /create, /edit)

System
├── Settings                           (/settings, /repair-options, /menus, /services, /pwa, /design, /notifications, /health)
├── Users / Roles / Register           (/users, /create, /edit, /roles, /create, /edit, /register)
├── Notifications History              (/notifications/history)
├── Audit Log                          (/audit-log)
├── Feedback                           (/feedback)
├── Pages CMS                          (/pages, /pages/[slug])
├── Editor / Builder                   (/editor, /editor/builder)
├── Onboarding                         (/onboarding)
├── Profile / Change Password          (/profile, /change-password)
└── Install / Sync / TV / Scan         (/install, /sync-center, /tv, /scan) [review]

Dashboards (13) — keep under Overview or separate "Dashboards" group
├── /dashboard, /dashboard/my, /home, /dashboard/list, /dashboard/backlog-aging, /dashboard/data-quality, /dashboard/facility, /dashboard/lubrication, /dashboard/pm-compliance, /dashboard/predictive-ai, /dashboard/production-impact, /dashboard/shift-handover, /dashboard/utility-energy, /dashboard/wallboard

Mobile / PWA
├── /field, /scan, /sync-center, /install, /tv, /calibration/mobile

Auth (outside sidebar)
├── /login, /register

## Routing decisions (per existing route)
- Keep in current group: most items already aligned.
- Move to another group: /field → could move from work_orders to its own "Field" group; /asset_registry/facility-layout → Asset Management; /documents/engineering-changes → Knowledge.
- Keep outside Sidebar: 6 auth/onboarding/profile/install.
- Review with user: 8 (alert-center, my-repairs, repair-request, predictive-maintenance, scan, spare-reorder, sync-center, tv).

## Notes
- All 263 routes must have a final home; 14 unmapped need decisions.
- Naming normalization (snake_case → kebab-case) is out of scope for NAV-01 (audit only); flagged for NAV-02.
- No routes deleted or renamed in this proposal.
