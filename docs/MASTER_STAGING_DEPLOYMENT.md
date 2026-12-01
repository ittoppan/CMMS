# MASTER STAGING DEPLOYMENT — CMMS-TPT

> สร้าง: 2026-11-24 · สถานะ: DRAFT (เตรียมไว้ล่วงหน้า — Phase 11 BLOCKED)
> **ห้าม deploy production จนกว่า staging ผ่าน + ได้รับอนุมัติจากเจ้าของระบบ**

## 1. วัตถุประสงค์

กำหนดขั้นตอนสร้างและทดสอบ Staging Environment แยกจาก Production เพื่อตรวจสอบ build/workflow/permission/notification/PWA ก่อน go-live โดย **ไม่แตะ Production DB**

## 2. ข้อกำหนดเบื้องต้น (Prerequisites) — ต้องมีก่อนเริ่ม

### 2.1 โครงสร้างพื้นฐาน (BLOCKED — ต้องอนุมัติ/จัดเตรียม)
- [ ] **Staging host** แยกจาก production (เครื่องใหม่หรือ VM/container) — ห้ามใช้ production host เป็น staging
- [ ] **TLS/HTTPS certificate** สำหรับ staging domain (push notification + PWA install ต้อง HTTPS)
- [ ] **Domain/DNS** สำหรับ staging (เช่น `staging.cmms-tpt.local` หรือ subdomain)
- [ ] **MySQL instance แยก** (ฐาน `cmms_tpt_staging`) — ห้ามใช้ production DB
- [ ] **Node.js 22** + IIS (หรือ nginx) บน staging host
- [ ] **PHP 8.x** + extensions (pdo_mysql, mbstring, gd, zip) บน staging
- [ ] **Scheduled tasks** (CMMS-Backup/NextJS/Watchdog) ตั้งค่าบน staging

### 2.2 ข้อมูล (BLOCKED — ต้องอนุมัติ)
- [ ] **อนุมัติใช้ข้อมูลทดสอบ** (seed data) ใน staging — ห้ามคัดลอก production data โดยไม่ได้รับอนุมัติ (PDPA/ความลับ)
- [ ] หรือ **อนุมัติ anonymize production dump** สำหรับ staging (ต้องมีขั้นตอน anonymize ก่อน)
- [ ] บัญชีทดสอบทุก role (User/Operate/Foreman/Supervisor/Admin) บน staging

### 2.3 การอนุมัติ (BLOCKED)
- [ ] อนุมัติจากเจ้าของระบบเป็นลายลักษณ์อักษร (email/เอกสาร) ก่อน provision staging
- [ ] งบประมาณ/ทรัพยากร (host, cert, domain) อนุมัติแล้ว

## 3. สิ่งที่เตรียมได้ล่วงหน้าโดยไม่ต้องอนุมัติ (Documentation & Drill)

- [x] Backup procedure (`DATABASE_RECOVERY.md` §1-2) — มีอยู่แล้ว
- [x] Restore procedure ทดสอบแล้ว (2026-09-17)
- [x] Rollback plan (`MASTER_ROLLBACK_PLAN.md`)
- [x] Production checklist (`PRODUCTION_CHECKLIST.md`)
- [x] Deployment runbook (`DEPLOYMENT.md`)
- [x] Security audit docs (`SECURITY.md`, `SECURITY_MATRIX.md`, `API_SECURITY_AUDIT.md`)
- [x] Test strategy (`QA_MATRIX.md`, Playwright specs)
- [ ] Backup/restore drill บน staging — รอ staging พร้อม
- [ ] Rollback drill บน staging — รอ staging พร้อม

## 4. ขั้นตอน Staging (เมื่อ prerequisites พร้อม)

1. Provision staging host + TLS + DNS
2. ติดตั้ง PHP/Node/MySQL ตาม `DEPLOYMENT.md` §ข้อกำหนดล่วงหน้า
3. Clone repo → checkout commit ที่จะทดสอบ
4. สร้าง DB `cmms_tpt_staging` + import seed/anonymized dump
5. ตั้งค่า `.env` (staging values — DB_NAME, APP_URL, ALLOWED_ORIGINS ชี้ staging domain)
6. รัน migration ตาม `DEPLOYMENT.md` §3
7. Build: `deploy-next.ps1` → ได้ BUILD_ID + standalone/server.js
8. Restart app pool + Node service
9. Smoke test (PRODUCTION_CHECKLIST.md §B)
10. รัน full test suite: design-audit, tsc, php unit, Playwright E2E, axe, Lighthouse
11. ทดสอบ notification (Email/LINE/Telegram/Teams/Push) บน staging
12. ทดสอบ PWA install + offline บน staging (HTTPS)
13. ทดสอบ backup/restore drill บน staging DB
14. ทดสอบ rollback drill (revert commit → deploy → verify)
15. บันทึกผลใน `MASTER_STAGING_DEPLOYMENT.md` §5

## 5. ผลการทดสอบ Staging (กรอกเมื่อรันจริง)

| รายการ | ผล | หลักฐาน |
|---|---|---|
| Build (BUILD_ID) | PENDING | |
| Smoke test | PENDING | |
| E2E Playwright | PENDING | |
| axe (0 Critical/Serious) | PENDING | |
| Lighthouse (perf≥85, a11y≥95) | PENDING | |
| Notification E2E | PENDING | |
| PWA install/offline | PENDING | |
| Backup/restore drill | PENDING | |
| Rollback drill | PENDING | |

## 6. เกณฑ์ผ่าน Staging (ต้องครบทุกข้อก่อนขออนุมัติ production)

- [ ] 0 Critical/High severity issue ที่ยังไม่ได้รับการยอมรับ
- [ ] ทุก workflow สำคัญผ่าน (login, repair request, WO, PM, asset, spare parts, reports, export)
- [ ] Role/permission ถูกต้อง (role 5 ไม่เข้าถึงข้อมูลที่ไม่มีสิทธิ์)
- [ ] Mobile 390px ไม่มี horizontal overflow
- [ ] PWA install + offline ทำงาน (HTTPS)
- [ ] Notification channels ที่อยู่ใน scope ผ่าน
- [ ] Backup/restore drill ผ่าน
- [ ] Rollback drill ผ่าน
- [ ] Performance ผ่านเป้า หรือมีข้อยกเว้นที่บันทึกและยอมรับ

## 7. สิ่งที่ยัง BLOCKED (ต้องรอ)

- Staging host / TLS / domain (§2.1)
- MySQL instance แยก (§2.1)
- อนุมัติใช้ข้อมูลทดสอบ (§2.2)
- อนุมัติจากเจ้าของระบบ (§2.3)
