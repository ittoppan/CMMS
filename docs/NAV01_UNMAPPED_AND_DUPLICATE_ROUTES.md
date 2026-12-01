# NAV01_UNMAPPED_AND_DUPLICATE_ROUTES.md
## CMMS-TPT — Unmapped & Duplicate Routes (NAV-01 Audit)

Audit date: 2026-11-24  |  Source: sidebar-nav.tsx NAV_GROUPS vs frontend/app routes

## 1. Routes not linked to any Sidebar menu (14)

| # | Route | Classification | Notes |
|---:|---|---|---|
| 1 | `/` | Keep outside Sidebar | Root redirect/landing |
| 2 | `/login` | Keep outside Sidebar | Auth entry (no menu) |
| 3 | `/install` | Keep outside Sidebar | PWA install page |
| 4 | `/onboarding` | Keep outside Sidebar | First-run onboarding |
| 5 | `/change-password` | Keep outside Sidebar | Self-service password change |
| 6 | `/profile` | Keep outside Sidebar | User profile (header avatar) |
| 7 | `/alert-center` | Review with user | Possibly duplicate of `/notifications` |
| 8 | `/my-repairs` | Review with user | Possibly duplicate of `/repair/my_tasks` |
| 9 | `/repair-request` | Review with user | Legacy alias of `/repair/request` |
| 10 | `/predictive-maintenance` | Review with user | Possibly overlaps `/pm_am` / analytics |
| 11 | `/scan` | Review with user | QR scan entry (mobile) |
| 12 | `/spare-reorder` | Review with user | Possibly overlaps `/spare_parts` |
| 13 | `/sync-center` | Review with user | Offline sync (PWA) |
| 14 | `/tv` | Review with user | TV/wallboard variant of `/dashboard/wallboard` |

## 2. Suspected duplicate / overlapping routes

| Pair | Observation |
|---|---|
| `/repair` vs `/repair-request` | Two repair entry pages; `/repair-request` appears legacy (top-level, not in NAV_GROUPS) |
| `/repair/my_tasks` vs `/my-repairs` | Two "my tasks" pages |
| `/asset_registry` vs `/assets` | Two asset registries (different naming) |
| `/asset_registry/*` vs `/asset-reliability/*` | Registry vs reliability split across two namespaces |
| `/pm_am` vs `/predictive-maintenance` | PM vs predictive overlap |
| `/dashboard/wallboard` vs `/tv` | Two wallboard views |
| `/notifications` vs `/alert-center` | Two notification surfaces |
| `/spare_parts` vs `/spare-reorder` | Reorder may duplicate stock flows |
| `/documents` vs `/engineering-changes` | Engineering changes also under documents |
| `/knowledge` vs `/manuals` | Knowledge base vs manuals overlap |
| `/calibration/*` (16 pages) | Large surface; some routes may be unused (mobile, data-quality, tracking) |
| `/reliability/*` vs `/asset-reliability/*` | Two reliability namespaces |

## 3. Dynamic routes (13)

| Route | Source |
|---|---|
| `/asset-reliability/[id]` | detail |
| `/calibration/instruments/[id]` | instrument detail |
| `/calibration/run/[id]` | run detail |
| `/contractors/[id]` | contractor detail |
| `/documents/[id]` | document detail |
| `/engineering-changes/[id]` | EC detail |
| `/field/work/[id]` | field work detail |
| `/forms/run/[id]` | form run detail |
| `/knowledge/articles/[id]` | article detail |
| `/knowledge/gaps/[id]` | gap detail |
| `/pages/[slug]` | CMS page |
| `/rca/[id]` | RCA detail |
| `/reliability/studies/[id]` | study detail |
| `/shutdown/[id]` | shutdown detail |
| `/workforce` (none dynamic) | — |

## 4. Legacy / hidden / unlinked indicators
- `frontend/app/repair-request/page.tsx` and `frontend/app/repair/request/page.tsx` both exist → likely legacy alias.
- `frontend/components/dashboard/sidebar-nav.tsx` comment notes menu reduced from 17 groups → 9 groups; many items `secondary: true` (hidden behind "show more").
- `frontend/lib/quick-links.ts` EXTRA_MENU_HREFS lists `/field/work`, `/asset-reliability/profile`, `/rca/new` (not in NAV_GROUPS items) → unmapped highlights.

## 5. Recommendation summary
- Keep outside Sidebar: 6 (/, /login, /install, /onboarding, /change-password, /profile)
- Review with user: 8 (/alert-center, /my-repairs, /repair-request, /predictive-maintenance, /scan, /spare-reorder, /sync-center, /tv)
- Investigate duplicates: 12 pairs listed above
