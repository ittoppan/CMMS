# NAV017C_COMPLETE_DYNAMIC_ROUTE_LIST.md
## CMMS-TPT — Complete Dynamic Route List (NAV-01.7C)

Audit date: 2026-11-24  |  Verified from source code (19 routes)

| # | Route | Source File | Parameter | Purpose | Group | Sidebar Owner | Permission |
|---:|---|---|---|---|---|---|---|
| 1 | /asset-reliability/[id] | frontend/app/(dashboard)/asset-reliability/[id]/page.tsx | id | Asset reliability detail | Asset Management | /asset-reliability | asset_reliability |
| 2 | /calibration/instruments/[id] | frontend/app/(dashboard)/calibration/instruments/[id]/page.tsx | id | Instrument detail | Calibration | /calibration/instruments | calibration/instruments |
| 3 | /calibration/run/[id] | frontend/app/(dashboard)/calibration/run/[id]/page.tsx | id | Calibration run detail | Calibration | /calibration | calibration |
| 4 | /contractors/[id] | frontend/app/(dashboard)/contractors/[id]/page.tsx | id | Contractor detail | Spare Parts & Inventory | /contractors | contractor |
| 5 | /documents/[id] | frontend/app/(dashboard)/documents/[id]/page.tsx | id | Document detail | Knowledge & Documents | /documents | document_control/overview |
| 6 | /engineering-changes/[id] | frontend/app/(dashboard)/engineering-changes/[id]/page.tsx | id | Engineering change detail | Knowledge & Documents | /engineering-changes | engineering_change/overview |
| 7 | /field/work/[id] | frontend/app/(dashboard)/field/work/[id]/page.tsx | id | Field work detail | Maintenance Operations | /field | field |
| 8 | /forms/run/[id] | frontend/app/(dashboard)/forms/run/[id]/page.tsx | id | Form run detail | Maintenance Operations | /forms | forms |
| 9 | /knowledge/articles/[id] | frontend/app/(dashboard)/knowledge/articles/[id]/page.tsx | id | Knowledge article detail | Knowledge & Documents | /knowledge/articles | knowledge/articles |
| 10 | /knowledge/gaps/[id] | frontend/app/(dashboard)/knowledge/gaps/[id]/page.tsx | id | Knowledge gap detail | Knowledge & Documents | /knowledge | knowledge |
| 11 | /pages/[slug] | frontend/app/(dashboard)/pages/[slug]/page.tsx | slug | CMS page | System | /pages | pages |
| 12 | /pm_am/plans/[id] | frontend/app/(dashboard)/pm_am/plans/[id]/page.tsx | id | PM plan detail | Maintenance Planning | /pm_am/plans | pm_am |
| 13 | /rca/[id] | frontend/app/(dashboard)/rca/[id]/page.tsx | id | RCA detail | Reliability & RCA | /rca | rca |
| 14 | /reliability/assets/[id] | frontend/app/(dashboard)/reliability/assets/[id]/page.tsx | id | Reliability asset detail | Reliability & RCA | /reliability/assets | reliability/assets |
| 15 | /reliability/studies/[id] | frontend/app/(dashboard)/reliability/studies/[id]/page.tsx | id | Reliability study detail | Reliability & RCA | /reliability/studies | reliability/studies |
| 16 | /safety/work_permit/[id] | frontend/app/(dashboard)/safety/work_permit/[id]/page.tsx | id | Work permit detail | Knowledge & Documents | /safety/work_permit | safety/work_permit |
| 17 | /settings/master/[entity] | frontend/app/(dashboard)/settings/master/[entity]/page.tsx | entity | Master data entity CRUD | System | /settings | settings |
| 18 | /shutdown/[id] | frontend/app/(dashboard)/shutdown/[id]/page.tsx | id | Shutdown detail | Maintenance Planning | /shutdown | shutdown |
| 19 | /workforce/technicians/[userId] | frontend/app/(dashboard)/workforce/technicians/[userId]/page.tsx | userId | Technician detail | Workforce | /workforce/technicians | workforce/technicians |

## Notes
- All dynamic routes are detail pages (child of a sidebar parent).
- Sidebar ownership = parent menu item that owns the detail (via pathPrefix).
- Permission = inherited from parent group (route-perms prefix map).
