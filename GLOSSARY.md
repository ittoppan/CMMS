# Glossary

Single-context domain vocabulary for CMMS (Computerized Maintenance Management System).

## Repair Work Order (ใบงานซ่อม)

A `repair` row representing a maintenance/breakdown job on an asset.

Status lifecycle (immutable once `closed`):

| Status | Thai | Meaning |
|---|---|---|
| `open` | เปิดงาน | Reported; not yet acknowledged |
| `acknowledged` | รับทราบ | Supervisor acknowledged / assigned |
| `in_progress` | กำลังซ่อม | Technician working on it |
| `waiting_parts` | รออะไหล่ | Blocked on spare parts |
| `waiting_approval` | รออนุมัติ | Blocked on approval (e.g. cost) |
| `resolved` | ซ่อมเสร็จ รอตรวจ | Technician finished; awaiting verification |
| `closed` | ปิดงาน | Verified and closed (immutable) |
| `cancelled` | ยกเลิก | Cancelled |
| `rejected` | ปฏิเสธ | Not a real work order |

Notes:
- `resolved` ≈ "completed by technician"; `closed` ≈ "verified by supervisor". Notification events `completed`/`verified`/`closed` map onto these.
- `stale` is not a status; it is a derived flag when `created_at` exceeds `stale_wo_close_days` (default 30) while status is still active.

## Asset (เครื่องจักร/อุปกรณ์)

An `asset_registry` row representing a physical machine/equipment.

Status (keep existing 4 values; do not add more — retired ≈ disposed, installed ≈ active):

| Status | Thai | Meaning |
|---|---|---|
| `active` | ใช้งาน | In service |
| `inactive` | ไม่ใช้งาน | Out of service (not disposed) |
| `under_repair` | กำลังซ่อม | Has an open repair WO |
| `disposed` | จำหน่าย/ปลดระวาง | Retired from service |

Notes:
- `under_repair` is a derived-ish status; prefer deriving from open WOs where possible rather than manual edits.

## Workforce (ช่าง/ทีม)

Workforce module manages technicians' skills, certifications, authorizations, training, shifts and capacity.

Key terms:
- `skill` (catalog) → `technician_skills` records a user's level (1..n) with validity.
- `certification` (worker_certifications) — internal or contractor, with expiry.
- `authorization` — company permission to act (not a credential); has expiry.
- `training` — course completion recorded only on real user action (no auto-grant except skill grant on course pass).
- `shift` / `availability` / `capacity` — planned, no attendance table yet.
- `crew` — planning group distinct from per-work-order `work_assignees`.
- `contractor` workforce — reused from Phase 31 contractors, never inserted into `users`.

`WF_CONFLICT_REASONS` enumerates why a candidate cannot be assigned (skill gap, cert missing/expired, authorization missing/expired, outside shift, on leave, over capacity, double booked, in training, unmapped requirement, no skill data, team skill gap, finished work order).

## PM (Preventive Maintenance)

A `pm_am` row representing a scheduled maintenance task on an asset.

Status (from schema, keep as-is):

| Status | Thai | Meaning |
|---|---|---|
| `scheduled` | กำหนดการ | Planned, not yet started |
| `in_progress` | กำลังทำ | Being executed |
| `completed` | เสร็จ | Finished (with result pass/fail) |
| `overdue` | เกินกำหนด | Past due date, not completed |
| `cancelled` | ยกเลิก | Cancelled |

Notes:
- `result` (pass/fail) is recorded only when `status = completed`.
- Overdue is derived by date but persisted as a status for filtering.

## Document Control (เอกสารควบคุม)

A `controlled_documents` row with append-only revisions (`document_revisions`).

Document status workflow (keep as-is; backend is source of truth):

`draft → submitted → under_review → impact_assessment → pending_approval → approved → implementation → verification → completed` (plus `rejected`, `cancelled`)

Revision status has its own transitions (`doc_rev_valid_transitions`).

Notes:
- Only an `approved` revision can become `effective`.
- At most one effective revision per document (enforced by `effective_guard`).
- Approved history is immutable; only system-controlled columns (status/time) may change.
