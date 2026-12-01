# NAV01_ROUTE_RELATIONSHIP_MAP.md
## CMMS-TPT — Route Relationship Map (NAV-01)

Audit date: 2026-11-24

## 1. Workflow clusters (Engineer-first)

### A. Repair / Work Orders
- Entry: `/repair/request` (also `/repair-request` legacy)
- Hub: `/repair` (list), `/repair/kanban`, `/repair/tracking`
- Detail/Edit/Print/View: `/repair/view`, `/repair/edit`, `/repair/print`, `/repair/[...]` (none dynamic at top-level; uses query id)
- Assignment: `/repair/assign`, `/repair/my_tasks` (also `/my-repairs`)
- Supervisor queue: `/supervisor`, `/supervisor/queue`, `/supervisor/review`, `/supervisor/plan`, `/supervisor/verify`
- Field: `/field`, `/field/plan`, `/field/work/[id]`
- Approval: `/approval`, `/approval/center`
- Forms: `/forms`, `/forms/designer`, `/forms/run/[id]`
- Manuals: `/manuals`, `/manuals/create`, `/manuals/edit`
- Dashboard entry: `/dashboard`, `/dashboard/my`, `/home`

### B. Maintenance Planning & PM/AM
- Hub: `/pm_am`, `/pm_am/dashboard`, `/pm_am/calendar`
- Plans: `/pm_am/plans`, `/pm_am/plans/create`, `/pm_am/plans/[id]`, `/pm_am/edit`, `/pm_am/create`
- Execution: `/pm_am/checksheet`, `/pm_am/checklists`
- Batch: `/pm_am/batch_schedule`
- Inspections: `/inspections`, `/inspections/history`, `/inspections/run`, `/inspections/templates`
- Predictive: `/predictive-maintenance` (unmapped)
- Shutdown/Turnaround: `/shutdown`, `/shutdown/[id]`
- Process flows: `/process-flows`

### C. Asset Registry & Equipment History
- Registry: `/asset_registry`, `/asset_registry/create`, `/edit`, `/view`, `/plant_map`, `/bom_tree`, `/criticality`, `/oee`
- Assets (alt): `/assets`, `/assets/create`
- Facility layout: `/facility-layout`
- QR: `/qr-sheet`
- Borrowing: `/equipment_borrowing`, `/create`, `/edit`
- Asset reliability: `/asset-reliability`, `/[id]`, `/critical`, `/lifecycle`, `/aging`, `/replacement`, `/overhaul`, `/data-quality`, `/reports`, `/config`, `/profile`
- Reliability: `/reliability`, `/assets`, `/failure-modes`, `/bad-actors`, `/trend`, `/weibull`, `/pm-effectiveness`, `/growth`, `/studies`, `/studies/[id]`, `/data-quality`, `/config`
- MTBF/MTTR: `/mtbf_mttr`, `/edit`, `/create`, `/production_hours`, `/production_hours/edit`, `/production_hours/create`
- RCA: `/rca`, `/rca/new`, `/rca/[id]`, `/rca/events`, `/rca/taxonomy`

### D. Calibration & Measuring Instruments
- Hub: `/calibration`, `/calibration/dashboard`
- Instruments: `/calibration/instruments`, `/[id]`, `/create`, `/edit`
- Plans/Schedule: `/calibration/plans`, `/calibration/schedule`, `/calibration/calendar`
- Execution: `/calibration/run/[id]`, `/calibration/procedures`, `/calibration/standards`
- Certificates/OOT/PO/Tracking: `/calibration/certificates`, `/oot`, `/po`, `/tracking`
- Reports/Data: `/calibration/reports`, `/data-quality`
- Mobile: `/calibration/mobile`
- Config: `/calibration/config`

### E. Spare Parts & Inventory
- Hub: `/spare_parts`, `/spare_parts/overview`
- Stock: `/spare_parts/balances`, `/stock_take`, `/returns`, `/issue_center`
- Sage: `/spare_parts/sage_shipments`, `/sage_po`, `/sage_sync`
- Optimization: `/spare_parts/optimization`
- Reorder: `/spare-reorder` (unmapped)
- Suppliers: `/suppliers`, `/suppliers/create`, `/edit`
- Contractors: `/contractors`, `/create`, `/[id]`, `/permits`, `/work`

### F. Contractor & Vendor
- Contractors: `/contractors`, `/create`, `/[id]`, `/permits`, `/work`
- Suppliers: `/suppliers`, `/create`, `/edit`

### G. Failure Analysis & Reliability
- (see C) reliability cluster

### H. Engineer & Technician Management
- Workforce: `/workforce`, `/technicians`, `/skills`, `/certifications`, `/training`, `/capacity`, `/shifts`, `/crews`, `/conflicts`, `/mine`
- Roles: `/roles`, `/roles/create`, `/roles/edit`
- Users: `/users`, `/users/create`, `/users/edit`
- Register: `/register`

### I. Knowledge Base & Documents
- Knowledge: `/knowledge`, `/knowledge/search`, `/knowledge/articles`, `/create`, `/edit`, `/[id]`, `/gaps`, `/gaps/[id]`, `/reviews`, `/taxonomy`, `/usage`
- Documents: `/documents`, `/create`, `/edit`, `/[id]`, `/review`, `/manuals`, `/forms`, `/engineering-changes`, `/shutdown`
- Engineering changes: `/engineering-changes`, `/create`, `/edit`, `/[id]`, `/requests`
- Safety/LOTO: `/safety/work_permit`, `/create`, `/[id]`
- IoT: `/iot/monitor`
- Manuals: `/manuals`, `/create`, `/edit`

### J. Reports & Analytics
- Analytics: `/analytics`, `/advanced`, `/esg_carbon`, `/intelligence`, `/kpi`, `/tco`
- Reports: `/reports` (hub?), `/reports/monthly_pdf`, `/reports/work-orders`, `/requests`, `/pm`, `/inspections`, `/assets`, `/spare-parts`, `/cost`, `/downtime`, `/technicians`, `/sla`, `/mttr-mtbf`, `/scheduled` (report-center links)
- Andon: `/andon-board`
- Cost/Budget: `/cost`, `/budget`
- Alert center: `/alert-center` (unmapped)

### K. Notifications & System Settings
- Notifications: `/notifications`, `/notifications/history`
- Settings: `/settings`, `/repair-options`, `/menus`, `/services`, `/pwa`, `/design`, `/notifications`, `/health`
- Audit log: `/audit-log`
- Feedback: `/feedback`
- Pages CMS: `/pages`, `/pages/[slug]`
- Editor: `/editor`, `/editor/builder`
- Onboarding: `/onboarding`
- Profile/Password: `/profile`, `/change-password`
- Alert center: `/alert-center`

### L. Dashboards (13)
- `/dashboard`, `/dashboard/my`, `/dashboard/list`, `/dashboard/backlog-aging`, `/dashboard/data-quality`, `/dashboard/facility`, `/dashboard/lubrication`, `/dashboard/pm-compliance`, `/dashboard/predictive-ai`, `/dashboard/production-impact`, `/dashboard/shift-handover`, `/dashboard/utility-energy`, `/dashboard/wallboard`
- `/home` re-exports `/dashboard/my`

### M. Mobile / PWA / Field
- `/field`, `/field/plan`, `/field/work/[id]`
- `/scan`, `/sync-center`, `/install`, `/tv`
- `/calibration/mobile`

## 2. Cross-cutting
- Auth: `/login`, `/register`
- Top-level legacy: `/repair-request`
