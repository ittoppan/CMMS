# MASTER PRODUCTION DEPLOYMENT — CMMS-TPT

> สร้าง: 2026-11-24 · สถานะ: DRAFT (เตรียมไว้ล่วงหน้า — BLOCKED จนกว่า staging ผ่าน + อนุมัติ)
> **ห้าม deploy production จนกว่า staging ผ่านทุกเกณฑ์ + ได้รับอนุมัติเป็นลายลักษณ์อักษร**

## 1. เงื่อนไขก่อนเริ่ม (Gating)

ต้องครบทุกข้อก่อนดำเนินการ:

- [ ] Staging ผ่านทุกเกณฑ์ (MASTER_STAGING_DEPLOYMENT.md §6)
- [ ] Backup ล่าสุดตรวจสอบแล้ว (DATABASE_RECOVERY.md §1, restore test ผ่าน)
- [ ] Rollback plan พร้อม (MASTER_ROLLBACK_PLAN.md)
- [ ] Deployment package (commit/tag) ระบุชัด
- [ ] Configuration checklist ครบ (.env, IIS, TLS, PWA)
- [ ] 0 Critical/High severity issue ที่ยังไม่ได้รับการยอมรับ
- [ ] **อนุมัติเป็นลายลักษณ์อักษรจากเจ้าของระบบ** (email/เอกสาร)

## 2. Prerequisites ที่เตรียมได้ล่วงหน้า (ไม่ต้องอนุมัติ deploy)

- [x] Backup mechanism + restore procedure (DATABASE_RECOVERY.md)
- [x] Rollback plan (MASTER_ROLLBACK_PLAN.md)
- [x] Production checklist (PRODUCTION_CHECKLIST.md)
- [x] Deployment runbook (DEPLOYMENT.md)
- [x] Security audit (SECURITY.md, SECURITY_MATRIX.md, API_SECURITY_AUDIT.md)
- [x] Test strategy (QA_MATRIX.md)
- [x] Incident response (INCIDENT_RESPONSE.md)
- [ ] Backup copy นอกเครื่อง (out of scope — ฝั่งดูแลระบบ)
- [ ] TLS/HTTPS cert สำหรับ production domain (BLOCKED — ฝั่งดูแลระบบ)

## 3. ขั้นตอน Production (เมื่อได้รับอนุมัติ)

1. Backup production (DB + uploads) — `scripts/backup-task.ps1` หรือ `bash scripts/backup.sh`
2. ตรวจสอบ backup: ไฟล์ .gz ล่าสุด + ขนาด + log ไม่มี error
3. Deploy ตาม `DEPLOYMENT.md` §1-12:
   - git fetch/pull origin main (commit ที่อนุมัติ)
   - รัน migration ใหม่ (ถ้ามี) — additive only
   - build: `deploy-next.ps1` → BUILD_ID
   - restart app pool
   - smoke test
4. ตรวจสอบ Application (login, dashboard, WO, reports)
5. ตรวจสอบ Database connection (`/api/health.php` → 200 db:ok)
6. ตรวจสอบ Authentication (login/logout/session)
7. ตรวจสอบ Permission (role 5 ไม่เข้าถึงข้อมูลที่ไม่มีสิทธิ์)
8. ตรวจสอบ Dashboard (KPI/chart ใช้ข้อมูลจริง)
9. ตรวจสอบ Work Order (create/assign/status/export)
10. ตรวจสอบ Notifications (Email/LINE/Telegram/Teams/Push)
11. ตรวจสอบ PWA (install, offline, push)
12. ตรวจสอบ Logs (php-error.log, watchdog.log ไม่มี error ใหม่)
13. ตรวจสอบ Performance (Lighthouse/Core Web Vitals)
14. Post-deployment smoke test (PRODUCTION_CHECKLIST.md §B)
15. เฝ้าระวัง 30 นาที (DEPLOYMENT.md §12)
16. ถ้าพบปัญหาร้ายแรง → Rollback ตาม MASTER_ROLLBACK_PLAN.md

## 4. ข้อห้าม (Non-negotiable)

- ห้าม database migration ที่เปลี่ยน schema/data production โดยไม่ได้รับอนุมัติแยก
- ห้ามใช้ production DB เป็นสนามทดสอบ
- ห้าม mass close/delete work order
- ห้ามเปลี่ยน permission โดยพลการ
- ห้าม deploy โดยไม่มี backup ที่ตรวจสอบแล้ว

## 5. Post-deployment Verification Log (กรอกเมื่อรันจริง)

| รายการ | ผล | หลักฐาน |
|---|---|---|
| Commit/Tag | PENDING | |
| BUILD_ID | PENDING | |
| Backup file | PENDING | |
| /health | PENDING | |
| Login | PENDING | |
| Permission | PENDING | |
| Dashboard | PENDING | |
| Work Order | PENDING | |
| Notifications | PENDING | |
| PWA | PENDING | |
| Logs | PENDING | |
| Performance | PENDING | |
| Smoke test | PENDING | |

## 6. Rollback Trigger

ถ้าพบปัญหาใดต่อไปนี้ → ดำเนินการ rollback ทันทีตาม MASTER_ROLLBACK_PLAN.md:
- /health 500 หรือ db down
- Login ไม่ได้
- Data corruption/หาย
- Performance ตกฮวบ (>50% regression)
- Security incident

## 7. สถานะปัจจุบัน

- Staging: BLOCKED (MASTER_STAGING_DEPLOYMENT.md)
- Production: BLOCKED (รอ staging + อนุมัติ)
- อนุมัติ: ยังไม่ได้รับ
