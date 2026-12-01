# NAV017C_SUSPICIOUS_ROUTE_INVESTIGATION.md
## CMMS-TPT — Suspicious Route Investigation (NAV-01.7C)

Audit date: 2026-11-24

| Route | Exists? | Type | Classification | Notes |
|---|---|---|---|---|
| / (root, frontend/app/page.tsx) | Yes | Static (top-level) | Hidden/System (landing/redirect) | Was mislabeled as /page.tsx in prior inventory |
| /login | Yes | Static (top-level) | Auth Page | Auth entry |
| /change-password | Yes | Static (top-level) | Utility Page | Self-service password change |
| /calibration/create | Yes | Static | Create/Edit Page | Child of /calibration |
| /calibration/edit | Yes | Static | Create/Edit Page | Child of /calibration |
| /documents/forms | Yes | Static | Child Page | Redirects (documents/forms) |
| /documents/manuals | Yes | Static | Child Page | Redirects |
| /documents/shutdown | Yes | Static | Child Page | Redirects |
| /iot/condition | Yes | Static | Child Page | Under /iot/monitor group |
| /reports/report-center | Yes | Static | Utility Page | Report center hub (12 report links) |
| /users/leaderboard | Yes | Static | Child Page | Under /users |
| /spare_parts/reservations | Yes | Static | Child Page | Under /spare_parts |
| /reliability/assets/[id] | Yes | Dynamic | Detail Page | Child of /reliability/assets |
| /settings/master/[entity] | Yes | Dynamic | Create/Edit Page | Master data CRUD |
| /safety/work_permit/[id] | Yes | Dynamic | Detail Page | Child of /safety/work_permit |
| /workforce/technicians/[userId] | Yes | Dynamic | Detail Page | Child of /workforce/technicians |

### Additional suspicious (from NAV-01)
| Route | Exists? | Classification | Notes |
|---|---|---|---|
| /alert-center | Yes | Needs Investigation | Possibly duplicate of /notifications |
| /my-repairs | Yes | Needs Investigation / Legacy? | Possibly duplicate of /repair/my_tasks |
| /repair-request | Yes | Legacy/Alias | Top-level redirect to /repair/request |
| /predictive-maintenance | Yes | Needs Investigation | Overlaps /pm_am and analytics |
| /scan | Yes | Utility Page | QR scan (mobile) |
| /spare-reorder | Yes | Needs Investigation | Overlaps /spare_parts |
| /sync-center | Yes | Utility Page | PWA offline sync |
| /tv | Yes | Legacy/Alias? | Wallboard variant of /dashboard/wallboard |
| /asset-reliability/profile | Yes (not in prior inventory) | Child Page | EXTRA_MENU_HREFS (unmapped) |
| /rca/new | Yes | Child Page | EXTRA_MENU_HREFS (unmapped) |
| /field/work | Yes (no [id]) | Child Page | EXTRA_MENU_HREFS (unmapped) |

### Redirect() pages (12) — classified as Alias/Child
contractors/permits, documents/edit, documents/engineering-changes, documents/forms, documents/manuals, documents/review, documents/shutdown, engineering-changes/edit, engineering-changes/requests, knowledge/articles/edit, root (frontend/app), repair-request.

### Re-export (1)
/home → re-exports /dashboard/my.

### Conclusion
All 16 specifically-requested suspicious routes exist. /page.tsx was a mislabel for root /. No missing pages among sidebar links.
