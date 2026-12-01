# MASTER ROLLBACK PLAN — CMMS-TPT

> สร้าง: 2026-11-24 · สถานะ: DRAFT (เตรียมไว้ล่วงหน้า — ยังไม่ต้องอนุมัติ deploy)
> เอกสารนี้เป็นแผน rollback ที่ **เตรียมไว้ล่วงหน้า** ไม่ได้เป็นการ deploy จริง ไม่แตะข้อมูล production

## 1. วัตถุประสงค์

กำหนดขั้นตอนที่ **ทำได้ทันที** เมื่อ deployment/staging ล้มเหลวหรือพบ regression หลัง go-live โดยไม่ต้องตัดสินใจใหม่ในขณะเกิดเหตุ และไม่สูญเสียข้อมูลธุรกิจ

## 2. ขอบเขต

- ครอบคลุม: Frontend Next.js (standalone :3001), PHP API (IIS app pool cmms-tpt), DB (MySQL cmms_tpt), uploads (public/uploads), env/config
- ไม่ครอบคลุม: การเปลี่ยน DNS/ドメイン, การย้ายเครื่อง, การลบข้อมูลธุรกิจ (ต้องอนุมัติแยก)

## 3. ระดับความรุนแรงและทางเลือก

| ระดับ | เงื่อนไข | ทางเลือก | เวลาเป้าหมาย |
|---|---|---|---|
| L1 | UI glitch / หน้าเดียวพัง แต่ระบบใช้ได้ | Forward fix (แก้โค้ด → deploy ใหม่) | < 1 ชม. |
| L2 | ฟีเจอร์หลักพัง (login/dashboard/WO) แต่ DB ปกติ | Rollback code ไป commit ก่อนหน้า (git revert + deploy-next.ps1) | < 30 นาที |
| L3 | Data corruption / schema ผิด / ข้อมูลหาย | Restore DB จาก backup (DATABASE_RECOVERY.md §5) + rollback code | < 2 ชม. |
| L4 | ทั้งระบบล่ม (IIS/Node/MySQL ไม่ขึ้น) | Incident response (INCIDENT_RESPONSE.md) + restore ทั้ง stack | < 4 ชม. |

## 4. Rollback Code (L2)

### 4.1 เงื่อนไขก่อนทำ
- มี commit/tag ก่อนหน้าที่ทราบว่า stable (`git tag --points-at` / `git log`)
- มี backup ล่าสุด (ไม่ต้อง restore DB ถ้าไม่แตะข้อมูล)
- หยุดผู้ใช้เข้าถึงชั่วคราว (แจ้ง LINE/กลุ่ม admin)

### 4.2 ขั้นตอน
```powershell
# 1) ระบุ commit ที่ stable
git -C C:\inetpub\wwwroot\cmms-tpt log --oneline -10

# 2) revert commit ที่มีปัญหา (สร้าง commit ใหม่ ไม่ rewrite history)
git -C C:\inetpub\wwwroot\cmms-tpt revert <bad-commit-sha> --no-edit

# 3) build + deploy frontend
powershell -ExecutionPolicy Bypass -File scripts/deploy-next.ps1

# 4) restart app pool
Restart-WebAppPool -Name "cmms-tpt"

# 5) smoke
curl.exe -s -o NUL -w "%{http_code}" http://localhost:8081/api/health.php   # 200
curl.exe -s -o NUL -w "%{http_code}" http://localhost:3001/login              # 200
```

### 4.3 ยืนยัน
- `/health` → 200 `{status:ok,db:ok}`
- Login ด้วยบัญชีจริง → dashboard ขึ้น ไม่มี hydration error
- นับ `node server.js` process = 1

## 5. Rollback Database (L3)

ทำตาม `docs/DATABASE_RECOVERY.md` §5 ทุกขั้น พร้อมบันทึก incident:

1. หยุด app pool `cmms-tpt` (หรือ iisreset) เพื่อหยุด write
2. หา backup ล่าสุด: `Get-ChildItem backups -Filter 'cmms-tpt_db_*.sql.gz' | Sort-Object LastWriteTime -Descending | Select -First 1`
3. สร้างฐานใหม่ `cmms_tpt_restore` (อย่าทับฐานเดิมทันที)
4. import: `gzip -dc <file> | mysql -h127.0.0.1 -P3306 -uroot cmms_tpt_restore`
5. ตรวจ: 110 ตาราง, users/repairs ตรงกับหลักฐาน, Thai location hex ตรง
6. ชี้ `.env` DB_NAME → `cmms_tpt_restore` (หรือ rename ฐาน)
7. restart app pool → smoke test
8. บันทึก incident + แจ้งผู้ดูแล

### 5.1 Restore uploads
```powershell
# แตก uploads tar.gz ไปยัง public/uploads (สำรองของเดิมก่อน)
tar -xzf backups/cmms-tpt_uploads_YYYYMMDD_HHMMSS.tar.gz -C public/
```

## 6. Rollback Config / Env

- `.env` ไม่ถูก commit → ถ้า env หาย ต้อง restore จาก vault/สำเนา admin (ดู DATABASE_RECOVERY.md §3)
- IIS config (`applicationHost.config`) → restore จาก backup ของเครื่อง (out of scope — ฝั่งดูแล)
- Scheduled Tasks (CMMS-Backup/NextJS/Watchdog) → export/import ผ่าน Task Scheduler (out of scope)

## 7. เกณฑ์การตัดสินใจ (Decision Matrix)

| สัญญาณ | การกระทำ |
|---|---|
| `/health` 500 หรือ db down | L3 (restore DB) |
| Login ไม่ได้แต่ /health 200 | L2 (rollback code) |
| หน้าเดียวพัง | L1 (forward fix) |
| Data หาย/ซ้ำ | L3 (restore + investigate) |
| ไม่แน่ใจ | หยุดเขียนก่อน (app pool off) → ประเมิน → ตัดสิน |

## 8. สิ่งที่ต้องมีล่วงหน้า (Prerequisites ที่เตรียมได้โดยไม่ต้องอนุมัติ deploy)

- [x] Backup mechanism (CMMS-Backup task) — มีอยู่แล้ว (DATABASE_RECOVERY.md)
- [x] Restore procedure ทดสอบแล้ว (2026-09-17, 110 ตาราง)
- [x] Rollback plan (เอกสารนี้)
- [ ] Smoke test checklist (PRODUCTION_CHECKLIST.md §B) — ใช้ได้ทันที
- [ ] Incident response runbook (INCIDENT_RESPONSE.md) — มีอยู่แล้ว
- [ ] Backup copy นอกเครื่อง — **ยังไม่ได้ทำ** (out of scope — ฝั่งดูแลระบบ)
- [ ] Restore test รายเดือน — ยังไม่ได้กำหนด (แนะนำทุก 3 เดือน)

## 9. ผู้รับผิดชอบและอนุมัติ

- L1/L2: ผู้ดูแลระบบ (admin) ทำได้เอง
- L3/L4: ต้องแจ้งเจ้าของระบบ + บันทึก incident ก่อน restore production
- **ห้าม** restore production DB โดยไม่มี backup ที่ตรวจสอบแล้ว

## 10. บันทึกการเปลี่ยนแปลง

| วันที่ | ผู้จัดทำ | หมายเหตุ |
|---|---|---|
| 2026-11-24 | Agent (draft) | สร้างจาก DEPLOYMENT.md + DATABASE_RECOVERY.md + PRODUCTION_CHECKLIST.md |
