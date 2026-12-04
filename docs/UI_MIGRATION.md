# UI Migration — กติกาการย้ายหน้าเข้า component กลาง

> อ้างอิง: `docs/UI_AUDIT.md` (252 หน้า) · component กลางอยู่ใน `frontend/components/layout/` และ `frontend/components/ui/`
> สถานะเริ่มต้น: redirect = skipped, หน้านอก shell = todo-last, ที่เหลือ = todo, `/(dashboard)/repair` = done (ต้นแบบ)

## (ก) กติกาการย้ายแต่ละแบบหน้า

- **list**: `PageShell > PageHeader` (1 primaryAction, ที่เหลือเป็น actions) `> KpiStrip` (ถ้ามีตัวเลขสรุป) `> ListToolbar > ตาราง`
  - ตารางต้องมี `overflow-x-auto`
  - ตัวกรองรองซ่อนใน `advancedFilters`
  - มือถือไม่แสดงปุ่ม Export เด่น
- **dashboard**: `PageShell > PageHeader > KpiStrip > การ์ดกราฟ` (ใช้ `ChartTip`/`Legend` ตัวเดียวร่วมกัน — ปัจจุบันยังอยู่ใน `dashboard/page.tsx`, ดึงเป็น component กลางในขั้น dashboard)
- **form**: `PageShell > PageHeader > FormPage/FormSection/FormActions`
- **detail**: `PageShell > DetailHeader > InfoGrid` + ส่วนประวัติ/timeline
- **hub**: `PageShell > PageHeader > HubGrid` (+ `ModuleGuide` ท้ายหน้า)
- **settings**: `PageShell > PageHeader > การ์ดตั้งค่า + แถบบันทึก/รีเซ็ต`

## (ข) กติกาเหล็ก (ห้ามละเมิด)

1. ห้ามเปลี่ยน logic: API call, query key, state, validation, permission check, export, การนำทาง
2. ห้ามเปลี่ยน route/URL และห้ามลบหน้า
3. หน้า redirect/re-export (12 หน้า) ให้ข้าม
4. หน้า `reports/*` ที่ห่อ `components/reports/report-page` ให้แก้ที่ `report-page` ตัวเดียว ไม่แก้ทีละหน้า
5. หน้านอก dashboard shell (login, register, install, change-password, scan, tv, qr-sheet, my-repairs) ข้ามไว้ ทำแยกท้ายสุด
6. หน้าที่รูปแบบพิเศษ (kanban, bom_tree, editor/builder, forms/designer, plant_map, andon-board, calendar) ให้เปลี่ยนแค่หัวหน้าและระยะห่าง ไม่รื้อเนื้อหา
7. หัวหน้าทุกหน้าต้องมาจาก `PageHeader`/`DetailHeader` เท่านั้น (เลิก `cmms-page-hero` และ `ui/page-header` ในหน้าที่ย้าย)
8. สี hex ที่ hardcode ให้เปลี่ยนเป็น token/CSS variable ถ้ามี ถ้าไม่มี token ให้ปล่อยไว้และจดในรายงาน
9. ปุ่ม/ลิงก์ที่เตี้ยกว่า 40px ให้แก้เป็น >= 40px; `<table>` ดิบต้องมี `overflow-x-auto`; grid >= 3 คอลัมน์ต้องมี breakpoint
10. ตัวอักษรเนื้อหาภาษาไทยห้ามเล็กกว่า `text-sm` (ยกเว้น badge/caption)
11. ถ้าหน้าไหนซับซ้อนจน logic กับหน้าตาพันกันแยกไม่ได้ ให้ข้ามหน้านั้น แล้วจดเหตุผลในตาราง ห้ามฝืนแก้

## (ค) เกณฑ์ตรวจหลังย้ายแต่ละหน้า (ต้องผ่านทั้งหมด)

- `npx tsc --noEmit` ผ่าน และ lint ไฟล์ที่แก้ผ่าน
- Playwright test ของโมดูลนั้น (ถ้ามี) ผ่าน
- การกระทำหลักของหน้า (ค้นหา, กรอง, บันทึก, export) ยังทำงานเท่าเดิม
- ไม่มี `<table>` ล้นหน้าจอ 390px

## (ง) ตารางความคืบหน้า (252 หน้า)

| path | แบบหน้า | สถานะ | หมายเหตุ |
|---|---|---|---|
| /(dashboard)/alert-center | hub | done | migrated (PageShell→PageHeader); Astryx Button (2026-12-03) |
| /(dashboard)/analytics/advanced | dashboard | done |  |
| /(dashboard)/analytics/esg_carbon | dashboard | done |  |
| /(dashboard)/analytics/intelligence | dashboard | done |  |
| /(dashboard)/analytics/kpi | dashboard | done | provenance affordances (Phase 3: ProvenanceFooter, DrilldownModal, coverage badge, stale banner) |
| /(dashboard)/analytics | hub | done | 2026-12-02 กราฟรายเดือนวางคู่ 2 คอลัมน์บน xl · 2026-12-02 provenance affordances (Phase 3) |
| /(dashboard)/analytics/tco | list | done |  |
| /(dashboard)/andon-board | hub | done | special page (no standard header) |
| /(dashboard)/approval/center | list | done | re-export approval/page (2026-11-20) |
| /(dashboard)/approval | list | done | PageShell → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/asset-reliability/[id] | detail | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/aging | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/config | form | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/critical | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/data-quality | dashboard | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/lifecycle | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/overhaul | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability | hub | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/replacement | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset-reliability/reports | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/asset_registry/bom_tree | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/criticality | dashboard | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/oee | dashboard | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/plant_map | dashboard | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/asset_registry/view | detail | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/assets/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/assets | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/audit-log | list | done | migrated (PageShell→PageHeader) |
| /(dashboard)/budget | dashboard | done |  |
| /(dashboard)/calibration/calendar | dashboard | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/certificates | list | done | PageShell → PageHeader (2026-11-21); Astryx Button (2026-12-03) |
| /(dashboard)/calibration/config | settings | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/create | form | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/dashboard | dashboard | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/data-quality | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/edit | form | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/instruments/[id] | detail | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/instruments | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/mobile | form | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/oot | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/plans | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/po | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/procedures | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/reports | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/run/[id] | form | done | PageShell → PageHeader (2026-11-21); Astryx Card + Table (2026-12-03) |
| /(dashboard)/calibration/schedule | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/standards | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/calibration/tracking | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/contractors/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/contractors/create | form | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/contractors | list | done | cmms-page-hero → DetailHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/contractors/permits | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/contractors/work | list | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/cost | dashboard | done |  |
| /(dashboard)/dashboard/list | list | done |  Astryx Card + Table (2026-12-03) |
| /(dashboard)/dashboard/my | dashboard | done | KPI จริง (MTTR/SLA/PM) แทน N/A, กราฟแนวโน้ม 14 วันจาก action=trend แทนข้อมูลตัวอย่าง (2026-12-02) |
| /(dashboard)/dashboard | dashboard | skipped |  | wallboard — ใช้ tower-* layout ของตัวเอง ไม่มี PageShell/PageHeader มาตรฐาน · 2026-12-02 แถบสรุปใช้ layout แนวนอน (ป้ายซ้าย/ตัวเลขขวา) |
| /(dashboard)/documents/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/documents/create | form | done | cmms-page-hero → PageHeader (2026-11-20) |
| /(dashboard)/documents/edit | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/documents/engineering-changes | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/documents/forms | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/documents/manuals | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/documents | list | done | cmms-page-hero → DetailHeader (layoutStyle คงไว้) (2026-11-20) |
| /(dashboard)/documents/review | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/documents/shutdown | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/editor/builder | form | done | migrated (PageShell→PageHeader) |
| /(dashboard)/editor | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/engineering-changes/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/engineering-changes/create | form | done | cmms-page-hero → PageHeader (2026-11-20) |
| /(dashboard)/engineering-changes/edit | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/engineering-changes | list | done | cmms-page-hero → DetailHeader (layoutStyle คงไว้) (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/engineering-changes/requests | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/equipment_borrowing/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/equipment_borrowing/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/equipment_borrowing | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/facility-layout | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/feedback | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/field | hub | done | ย้าย hero → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/field/plan | list | done | ย้าย ui/page-header → PageHeader (2026-11-20) |
| /(dashboard)/field/work/[id] | detail | done | ย้าย top Card → DetailHeader (2026-11-20) |
| /(dashboard)/forms/designer | form | done | PageShell → PageHeader (special: เฉพาะ header/spacing) (2026-11-20) |
| /(dashboard)/forms | hub | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/forms/run/[id] | form | done | PageShell → PageHeader (3 จุด: loading/404/main) (2026-11-20) |
| /(dashboard)/home | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/inspections/history | list | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/inspections | hub | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/inspections/run | form | done | ย้าย hero → DetailHeader (pending/offline ย้ายเป็น alert แยก) (2026-11-20) |
| /(dashboard)/inspections/templates | list | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/iot/condition | list | done | Astryx Card + Table (2026-12-03) |
| /(dashboard)/iot/monitor | dashboard | done |  |
| /(dashboard)/knowledge/articles/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/knowledge/articles/create | form | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/knowledge/articles/edit | redirect | skipped | redirect/re-export — ข้าม |
| /(dashboard)/knowledge/articles | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/knowledge/gaps/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/knowledge/gaps | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/knowledge | hub | done | cmms-page-hero → DetailHeader (layoutStyle คงไว้) (2026-11-20) |
| /(dashboard)/knowledge/reviews | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/knowledge/search | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20) |
| /(dashboard)/knowledge/taxonomy | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20) |
| /(dashboard)/knowledge/usage | list | done | cmms-page-hero → PageHeader (layoutStyle คงไว้) (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/manuals/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/manuals/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/manuals | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr/production_hours/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr/production_hours/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/mtbf_mttr/production_hours | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/notifications/history | list | done | migrated (PageShell→PageHeader) |
| /(dashboard)/notifications | list | done | migrated (PageShell→PageHeader) |
| /(dashboard)/pages/[slug] | detail | done | migrated (PageShell→PageHeader) |
| /(dashboard)/pages | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/planning/calendar | list | done | ย้าย ui/page-header → PageHeader (calendar พิเศษ: เฉพาะ header/spacing) (2026-11-20) |
| /(dashboard)/planning | list | done | ย้าย ui/page-header → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/batch_schedule | form | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/calendar | dashboard | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/checklists | list | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/checksheet | form | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/create | form | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/dashboard | dashboard | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/edit | form | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/pm_am | hub | done | ย้าย hero → DetailHeader (2026-11-20) · 2026-12-02 ตารางโปร่งขึ้นบนจอกว้าง (ผ่าน .cmms-ui-table) |
| /(dashboard)/pm_am/plans/[id] | detail | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/pm_am/plans/create | form | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/plans | list | done | ย้าย hero → PageHeader (2026-11-20) |
| /(dashboard)/pm_am/view | detail | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/predictive-maintenance | hub | done | migrated (PageShell→PageHeader); Astryx Button (2026-12-03) |
| /(dashboard)/process-flows | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/profile | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/rca/[id] | detail | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/rca/events | list | done | cmms-page-hero → DetailHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/rca/new | form | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/rca | dashboard | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/rca/taxonomy | list | done | cmms-page-hero → DetailHeader (2026-11-20) |
| /(dashboard)/reliability/assets/[id] | detail | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/assets | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/bad-actors | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/config | settings | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/data-quality | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/failure-modes | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/growth | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/pm-effectiveness | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/studies/[id] | detail | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/studies | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/trend | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/reliability/weibull | list | done | PageShell → PageHeader (2026-11-21) |
| /(dashboard)/repair/assign | list | done | ย้าย hero → PageHeader (2026-11-20) · 2026-12-02 โชว์รูปช่างในช่องเลือก "หัวหน้าชุด" (ทั้งรายการเลือกและค่าที่เลือกแล้ว) · 2026-12-02 คอลัมน์สถานะ/ผู้รับผิดชอบโชว์ avatar ทีมซ่อมร่วมต่อจากหัวหน้าชุด (คลิกดูรายชื่อ แทนชิป "+N ทีม") |
| /(dashboard)/repair/create | form | done | ย้าย sr-only eyebrow → PageHeader (2026-11-20) |
| /(dashboard)/repair/edit | form | done | ย้าย PageShell → PageHeader (2026-11-20) · 2026-11-28 ทำ avatar/สื่อให้ null-safe · แสดงชื่อ/รูปอะไหล่จาก spare_parts + ค่าจ้างภายนอกในสรุปค่าใช้จ่าย · 2026-11-30 ย้ายแกลเลอรีสื่ออ่านอย่างเดียวไปหน้า view เหลือเฉพาะตัวอัปโหลดรูปหลังซ่อม · **repair_attachments (repair_attachment.php) ไม่แสดงบนหน้านี้โดยเจตนา — /repair/view คือ evidence hub หลัก; การเพิ่ม gallery บน edit เป็น feature แยกต่างหาก ไม่ใช่ bug** |
| /(dashboard)/repair/history | list | done | ย้าย hero → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/repair/kanban | list | done | ย้าย hero → PageHeader (kanban พิเศษ: เฉพาะ header/spacing) (2026-11-20) |
| /(dashboard)/repair/my_tasks | list | done | ย้าย PageShell → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/repair | list | done | ต้นแบบ (PageShell + Kpi + toolbar) — เสร็จแล้ว · 2026-11-28 ตัดคอลัมน์/แกลเลอรีสื่อซ้ำออก · 2026-11-30 ใช้หลักฐานรวมที่หน้า view · 2026-12-02 แยกคอลัมน์ "รูปก่อนซ่อม" / "รูปหลังซ่อม" ในตาราง (API เติม before_photo_* / after_photo_*) · เพิ่มตัวกรอง "ยังไม่มีรูปหลังซ่อม" เฉพาะงานปิดแล้ว (URL: `?after_photo=missing`) · 2026-12-02 สลับ "เกินกำหนด" ขึ้นก่อน "เสร็จสิ้น" และตารางโปร่งขึ้นบนจอกว้าง · คอลัมน์ผู้รับผิดชอบแสดง avatar ทีมซ่อมร่วม (TeamAvatarStack) · แสดงข้อความเหนือตารางเมื่อเปิดตัวกรอง "ยังไม่มีรูปหลังซ่อม" (เฉพาะงานที่ปิดแล้ว) · เพิ่มชิป KPI "ไม่มีรูปหลังซ่อม" กดเพื่อเปิด/ปิดตัวกรองได้; Astryx Card (2026-12-03) |
| /(dashboard)/repair/print | detail | done | ย้าย screen header → PageHeader (print document ไม่แตะ) (2026-11-20) |
| /(dashboard)/repair/tracking | list | done | ย้าย hero → PageHeader (2026-11-20) · 2026-12-02 คอลัมน์ช่างแสดง avatar ทีมซ่อมร่วม (TeamAvatarStack); Astryx Card (2026-12-03) |
| /(dashboard)/repair/view | detail | done | ย้าย PageShell → DetailHeader (2026-11-20) · 2026-11-30 ใช้ RepairMediaGallery ร่วมแสดงก่อน/หลัง/วิดีโอ/ไฟล์แนบ |
| /(dashboard)/repair/workload | dashboard | done | ย้าย hero → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/reports/assets | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/cost | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/downtime | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/export_excel | form | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/import_excel | list | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/inspections | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/monthly_pdf | list | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/mttr-mtbf | dashboard | skipped | ห่อ ReportPage — แก้ที่ report-page ตัวเดียว (โมดูล reports) (2026-11-20) |
| /(dashboard)/reports | hub | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/pm | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/report-center | hub | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/requests | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/scheduled | list | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/sla | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/spare-parts | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/technicians | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/reports/work-orders | dashboard | done | PageHeader/DetailHeader (report-page) (2026-11-20) |
| /(dashboard)/roles/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/roles/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/roles | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/safety/work_permit/[id] | detail | done | PageShell → DetailHeader (2026-11-20) |
| /(dashboard)/safety/work_permit/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/safety/work_permit | list | done | PageShell → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/settings/design | settings | done |  |
| /(dashboard)/settings/health | settings | done |  |
| /(dashboard)/settings/master/[entity] | settings | done |  |
| /(dashboard)/settings/menus | settings | done |  |
| /(dashboard)/settings/notification-prefs | settings | done |  |
| /(dashboard)/settings/notification-rules | settings | done |  |
| /(dashboard)/settings/notifications | settings | done |  |
| /(dashboard)/settings | settings | done | 2026-12-02 จัดหมวดใหม่ทั้งหน้า: หน้าย่อยแบ่ง 5 หมวด (ข้อมูลหลัก/สิทธิ์/แจ้งเตือน/แอป/ระบบ) · กลุ่มตั้งค่าแบ่ง 4 หมวด + การ์ดแบบย่อ · sidebar ในโหมดแก้ไขใช้ชื่อไทย + sticky |
| /(dashboard)/settings/permission-diff | settings | done | Astryx Card + Table (2026-12-03) |
| /(dashboard)/settings/push | settings | done |  |
| /(dashboard)/settings/pwa | settings | done |  |
| /(dashboard)/settings/repair-options | settings | done |  |
| /(dashboard)/settings/services | settings | done |  |
| /(dashboard)/shutdown/[id] | detail | done | migrated (PageShell→PageHeader) |
| /(dashboard)/shutdown | list | done | migrated (PageShell→PageHeader) |
| /(dashboard)/spare-reorder | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/spare_parts/balances | list | done | ย้าย PageShell → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/spare_parts/create | form | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/edit | form | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/issue_center | list | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/optimization | dashboard | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/overview | list | done | ย้าย PageShell → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/spare_parts | list | done | ย้าย PageShell → PageHeader (2026-11-20) Astryx Card + Table (2026-12-03) |
| /(dashboard)/spare_parts/reservations | list | done | ย้าย PageShell → PageHeader (2026-11-20) |
| /(dashboard)/spare_parts/returns | list | done | ย้าย PageShell → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/spare_parts/sage_po | list | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/sage_shipments | list | done | ย้าย PageShell → PageHeader (2026-11-20) Astryx Card + Table (2026-12-03) |
| /(dashboard)/spare_parts/sage_sync | list | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/spare_parts/stock_take | form | done | ย้าย hero → DetailHeader (2026-11-20) |
| /(dashboard)/supervisor | hub | done | ย้าย ui/page-header → PageHeader (2026-11-20); Astryx Card (2026-12-03) |
| /(dashboard)/supervisor/plan | list | done | ย้าย ui/page-header → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/supervisor/queue | list | done | ย้าย ui/page-header → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/supervisor/review | list | done | ย้าย ui/page-header → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/supervisor/verify | list | done | ย้าย ui/page-header → PageHeader (2026-11-20); Astryx Card + Table (2026-12-03) |
| /(dashboard)/suppliers/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/suppliers/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/suppliers | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/sync-center | hub | done | migrated (PageShell→PageHeader) |
| /(dashboard)/users/create | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/users/edit | form | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/users/leaderboard | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/users | list | done | PageShell → PageHeader (2026-11-20) |
| /(dashboard)/workforce/capacity | list | done |  |
| /(dashboard)/workforce/certifications | list | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/conflicts | list | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/crews | list | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/mine | dashboard | done |  |
| /(dashboard)/workforce | hub | done | a11y icon aria-hidden (2026-11-28) |
| /(dashboard)/workforce/shifts | list | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/skills | list | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/technicians/[userId] | detail | done | a11y forms/labels/aria (2026-11-28) |
| /(dashboard)/workforce/technicians | list | done |  |
| /(dashboard)/workforce/training | list | done | a11y forms/labels/aria (2026-11-28) |
| /change-password | form | done | outside shell — auth gate (standalone); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header; PageHeader ไม่เหมาะกับ gate layout |
| /install | form | done | outside shell — public PWA install page (standalone); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |
| /login | form | done | outside shell — full-screen auth (standalone); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header; tablet/mobile panel center (2026-11-28); form auto-center preserved (2026-11-30) |
| /my-repairs | list | done | outside shell — standalone component (MyRepairs); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |
| / | redirect | skipped | redirect/re-export — ข้าม |
| /qr-sheet | detail | done | outside shell — print page (standalone); ลบ usePageHero ที่ไม่ได้ใช้; ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |
| /register | form | done | outside shell — auth gate (standalone); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |
| /repair-request | redirect | skipped | redirect/re-export — ข้าม |
| /repair/request | form | done | standalone (no shell) |
| /scan | hub | done | outside shell — field scan (standalone); ลบ usePageHero ที่ไม่ได้ใช้; ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |
| /tv | settings | done | outside shell — kiosk rotator (standalone); ไม่ใช้ PageShell/cmms-page-hero/ui/page-header |

## (จ) ลำดับโมดูล (ตามที่ผู้ใช้ใช้บ่อยก่อน)

1. repair (ทำเป็นต้นแบบแล้ว — `/(dashboard)/repair` = done)
2. pm_am
3. supervisor + field
4. spare_parts
5. inspections + planning
6. approval + documents + forms + manuals
7. knowledge
8. rca + mtbf_mttr + contractors + engineering-changes + safety
9. reports (แก้ที่ `report-page` ตัวเดียว)
10. users + roles + suppliers + assets + asset_registry + equipment_borrowing
11. calibration + reliability + asset-reliability + workforce + settings (ใช้ PageShell อยู่แล้ว ปรับให้เข้ากฎ)
12. dashboard (หน้าแรก), analytics, cost, budget, iot
13. หน้านอก shell

## (ฉ) รูปแบบรายงานหลังจบแต่ละโมดูล

รายงานต้องระบุ: ไฟล์ที่แก้, หน้าที่ข้าม + เหตุผล, สิ่งที่ไม่แน่ใจ, ผลเทส (tsc, lint, Playwright ถ้ามี)

## Component กลางที่มี

- `frontend/components/layout/`: `PageHeader`, `KpiStrip`, `ListToolbar`, `DetailHeader`, `InfoGrid`, `FormPage`, `FormSection`, `FormActions`, `HubGrid`, `HubCard`, primitives
- `frontend/components/AppShell.tsx`: shell ใหม่ (local) ใช้ Side Nav เป็นหลัก แทน Astryx AppShell — ห่อ sidebar + topbar + mobile drawer/bottom nav + kiosk mode (2026-12-03)
- `frontend/components/ui/`: `EmptyState`, `Skeleton` (ใช้ต่อ ไม่สร้างใหม่)
- `ChartTip`/`Legend` ยังไม่ได้ดึงเป็น component กลาง — อยู่ใน `dashboard/page.tsx`, ดึงในขั้น dashboard (โมดูล 12)
- ~~Demo ชั่วคราว~~ **ลบแล้ว 2026-11-23 (Phase 2)**: `/ui-demo`, `/ui-kit` — ตัวอย่างการใช้งานจริงดู `/supervisor`, `/supervisor/queue`, `/repair/view` และ `docs/COMPONENT_LIBRARY.md`

## (ช) Accessibility: จุดที่คลิกได้ต้องเข้าถึงด้วยคีย์บอร์ด (`3ae9b10d`)

กฎ: อะไรที่ `onClick` ได้ ต้อง `Tab` ไปถึง, กด `Enter`/`Space` ได้ และเห็น focus ring (`focus-visible:outline-2 outline-offset-2 outline-[var(--cmms-border-focus)]`) — ถ้าภายในมีการ์ด/แถวที่มีปุ่มซ้อนอยู่ ให้ปุ่มจริงเป็นตัวรับ focus ไม่ใช่ใส่ `role="button"` ที่ตัวห่อ

- `settings/menus`: การ์ดพรีวิวบทบาท → ปุ่มชื่อบทบาท (`aria-pressed`) เป็นตัวรับ focus, การ์ดทั้งใบยังคลิกได้ด้วยเมาส์
- ปุ่มไอคอนล้วน (ไม่มีข้อความ) ต้องมี `aria-label` เสมอ และไอคอนข้างในใส่ `aria-hidden="true"` — ตรวจทั้ง `frontend/app` (2026-11-26): 23 ปุ่มไอคอนล้วนมีชื่อครบ 0 จุดขาด; จุดที่เพิ่ม: `calibration/calendar` (เดือนก่อนหน้า/ถัดไป), `facility-layout` 4 ปุ่มลบ (พอร์ต ×3, ตู้ ×1), `supervisor/review` ปุ่มไม่อนุมัติ
- อัปโหลดรูปแปลน: `POST /api/v1/facility_plan_upload.php` (multipart `file`) — CSRF + `requirePerm('settings','manage')`, รับ JPEG/PNG/WebP ≤ 10 MB (ตรวจ `finfo` + `getimagesize`), เก็บที่ `public/uploads/facility/` และตอบ `{path,width,height}`; UI มีปุ่ม "อัปโหลดรูป" ทั้งห้องและชั้น โดยช่อง URL เดิมยังใช้เป็น fallback · proxy ของ Next จำกัด body 10 MB จึงตั้ง `experimental.proxyClientMaxBodySize: "12mb"` ให้ไฟล์ 10 MB ถึง PHP ได้
- รูป floor plan (`facility-layout` 2 จุด — ห้อง/ชั้น): ใส่ `width`/`height` จาก `image_width`/`image_height` ที่บันทึกไว้ใน config ถ้ายังไม่มีใช้ `useImageSize` (`frontend/lib/use-image-size.ts`) preload วัด `naturalWidth/Height` ฝั่ง client + cache ต่อ URL → ไม่เพิ่ม field/endpoint ใหม่; `onLoad` เขียนค่าจริงกลับเข้า config ตามเดิม (บันทึกเมื่อกดบันทึกผ่าน `POST /api/v1/facility_layout.php` ที่ whitelist ทั้ง `rooms` และ `floors` อยู่แล้ว) · เปลี่ยน/ล้าง `image_url` → รีเซ็ต `image_width/image_height` เป็น 0 ทั้งฝั่ง client และ helper (ถ้า URL ว่าง server บังคับ 0) · กล่อง `.cmms-plan-box` ใช้ `aspect-ratio: w / h` (inline `planBoxStyle`) แทน `minHeight: 320` เมื่อรู้ขนาด → สูงกล่อง = สูงรูปจริง หมุดพิกัด % จึงตรงกับรูป; ยังคง `minHeight: 320` เฉพาะกรณีที่ยังไม่รู้ขนาด
- `settings/pwa`: dropzone เปลี่ยนไอคอน → `role="button"` + `tabIndex` + `aria-label` + Enter/Space เปิด file input
- `components/RepairRequestForm.tsx`: ขั้น stepper ที่ย้อนกลับได้ → `role="button"` + `tabIndex` + `aria-current="step"` + Enter/Space (ขั้นที่ยังไม่ถึงไม่ใส่ `tabIndex`); แบนเนอร์ผูกบัญชี LINE → `role="link"` + `tabIndex` + Enter/Space
- `audit-log` (ตาราง log) และ `spare_parts/balances` (ตารางยอดคงเหลือ) — แถวคลิกเปิดรายละเอียด/ประวัติ: เพิ่ม `role="button"` + `tabIndex={0}` + `aria-label` + Enter/Space + focus ring (ตารางทั้งสองไม่มีปุ่มซ้อนในแถว)
- `settings` (หน้าแรก): การ์ดหน้าย่อย (`SUB_PAGES`) และการ์ดกลุ่มการตั้งค่า (`TOPICS`) คลิกทั้งใบ → เพิ่ม `role="button"` + `tabIndex={0}` + `aria-label` + Enter/Space (เนื้อในการ์ดไม่มีปุ่มซ้อน)
- `pm_am/checklists`: panel ของ dialog ไม่ใช่ div ที่คลิกได้อีก — ย้ายไปใช้ `e.target === e.currentTarget` ที่ backdrop แทน `stopPropagation`; backdrop ยังเป็น `role="presentation"` คลิกปิดได้สำหรับเมาส์ และมี Escape สำหรับคีย์บอร์ดอยู่แล้ว
- `asset_registry/bom_tree`: ชื่อชิ้นส่วนเป็นปุ่มจริงสำหรับเลือก (`aria-pressed`) เพราะแถวมีปุ่มซ้อน
- ยกเว้นโดยเจตนา: canvas คลิกวางตำแหน่ง (`facility-layout`) และจุดที่มี `onKeyDown` อยู่แล้ว (`ui/table.tsx` td ของ checkbox, `tv` `role="application"`)
- modal แบบ inline (`pm_am/checklists`, `field/work/[id]` pause+complete, `knowledge/articles/[id]` Modal, `knowledge/reviews`, `dashboard/wallboard` งานค้าง) ใช้ `useDialogA11y` (`frontend/lib/use-dialog-a11y.ts`): Escape ปิด, `Tab`/`Shift+Tab` วนในกล่อง, โฟกัสเข้าเมื่อเปิดและคืนให้ปุ่มที่เปิดเมื่อปิด; ตัวกล่องเป็น `role="dialog" aria-modal="true" aria-labelledby="…" tabIndex={-1}` และ backdrop เป็น `role="presentation"` (คลิกนอกกล่องยังปิดได้ แต่ไม่ใช่ทางเดียว)
- `transition`: ไม่ใช้ `transition: all` / `transition-all` เลยใน `frontend/` — เขียน property ที่เปลี่ยนจริง (เช่น `width`, `background-color`, `border-color`, `color`, `box-shadow`, `transform`) เพื่อไม่ให้ browser เฝ้า property ที่ไม่เกี่ยวกับแอนิเมชัน; จุดที่แก้: `editor` (พรีวิว viewport), `settings/menus` (การ์ดพรีวิวบทบาท), `settings` (ชิปภาษา), `components/LiffLangToggle`, `components/ui/accordion` (`transition-colors`), `components/ui/progress` (`transition-transform`)
- `autoFocus`: ไม่ใช้เลยใน `frontend/` — จุดที่ต้องโฟกัสช่องกรอกเมื่อ “ผู้ใช้เปิด” กล่อง (sage_shipments 3 dialog, `SagePartAddModal`, `QrScanner` ช่องกรอกรหัส) ใช้ `ref` + `useEffect` ที่ผูกกับ state เปิด/ปิดแทน จึงไม่แย่งโฟกัสตอนหน้าโหลด
- `dashboard/wallboard` (modal งานค้าง): เดิมมี `role="dialog"`/`aria-modal`/Escape เองแล้ว แต่ไม่มี focus trap — ย้าย `role`/`aria-modal`/`aria-label`/`tabIndex` ไปที่ `.tower-modal-card` ใส่ `ref` ของ hook, ตัว `.tower-modal` ชั้นนอกเป็น `role="presentation"` และ backdrop button ตั้ง `tabIndex={-1}` ไม่ให้เป็นจุดรับ focus
- สำรวจทั้ง `frontend/app` (2026-11-26): กล่อง `fixed inset-0` + backdrop ทุกตัวมี hook ครบแล้ว — จุดที่ยังขาดอยู่ที่ component ที่หน้า app เรียกใช้ จึงเติม hook ให้: `components/spare/SagePartAddModal.tsx` (เดิมมี `role`/`aria-modal` ที่ชั้น backdrop ไม่มี Escape/trap/คืนโฟกัส), `components/SuccessDialog.tsx` (เดิมมี Escape เองแต่ไม่มี trap และโฟกัสไม่เข้า/ไม่คืน; ย้าย `role` ไปที่การ์ด, backdrop เป็น `presentation`), `components/field/QrScanner.tsx` (จอเต็มแบบ modal: เดิมไม่มี Escape เลย/ไม่มี role) — กล่องที่เหลือ (`AnimatedDialog`, `ui/dialog`, `ui/sheet`, `ui/drawer`, `ui/alert-dialog`) เป็น Radix จัดการ focus/Escape เองอยู่แล้ว
- wrapper ที่เดิมแค่ `stopPropagation` (`settings/menus`) ไม่เป็น div ที่คลิกได้อีก ใช้ `data-card-ignore` แล้วให้การ์ดตรวจ `closest()` แทน — คีย์บอร์ดจึงไม่ต้อง Tab ไปที่ wrapper

## (ซ) `<img>` ต้องมี `width`/`height` กัน layout shift

กฎ: ทุก `<img>` ใส่ `width`/`height` เป็นตัวเลขจริงของกล่องที่ render — รูปที่ CSS บังคับขนาดไว้แล้วก็ยังต้องมี เพื่อไม่ให้เกิด shift ก่อน CSS โหลด; รูปที่ไหลตามความกว้าง (fluid) ให้ใส่สัดส่วนจริงของภาพ ไม่ใช่ขนาดที่เดา

- `frontend/components/ImageUploadField.tsx`: พรีวิว 96×72 (ตรงกับ `style`)
- `frontend/components/PMChecksheetDocument.tsx`: ลายเซ็น 2 ใบ 280×90 (ขนาด canvas ลายเซ็น)
- `frontend/components/RepairRequestForm.tsx`: รูปโปรไฟล์ LINE 44×44 (`.cmms-avatar`), รูปใน `.cmms-photo-thumb` 96×96 (ช่องเป็น `aspect-ratio: 1`)
- `frontend/components/WorkOrderClosureDocument.tsx`: รูปก่อน/หลังซ่อม 400×200 (กล่องสูง 200 คงที่ กว้าง fluid), ลายเซ็นผู้รับมอบงาน 280×90
- `frontend/components/ui/employee-avatar.tsx`: `width`/`height` = `size` prop (24/32/40/56/80)
- `facility-layout` (รูปแปลนห้อง + ชั้น): เก็บ `image_width`/`image_height` ของ **ไฟล์จริง** ไว้ใน JSON เดียวกับ `image_url` (ใน `settings.facility_layout_config`) — ไม่มีตาราง/คอลัมน์/migration ใหม่; `0` = ยังไม่รู้ขนาด; ค่าเติมอัตโนมัติจาก `naturalWidth`/`naturalHeight` ตอน `onLoad` แล้วผู้ใช้กดบันทึกเอง (ไม่ auto-save); แก้ URL → ล้างค่าเป็น 0 เพื่อไม่ใช้สัดส่วนเก่ากับรูปใหม่; helper `facility_layout_sanitize()` ต้อง whitelist 2 key นี้ **ทั้งบล็อกห้องและบล็อกชั้น** ไม่งั้นค่าถูกทิ้งตอน POST
### กลุ่มภาพ fluid — ล็อกขนาดด้วยคลาส CSS (ไม่เดาตัวเลขบน attribute)

รูปที่ความกว้าง/สูงมาจาก layout (fluid) ไม่มีตัวเลขจริงให้ใส่ ใช้คลาสใน `app/globals.css` เป็นตัวกัน CLS แทน:

| คลาส | นิยาม | ที่ใช้ |
|---|---|---|
| `.cmms-img-signature` | `aspect-ratio: 280 / 90` (canvas ลายเซ็นที่ระบบสร้างเอง), `width:100%`, `height:auto`, `max-height:96px`, `object-fit:contain` | `pm_am/view` 2 ใบ, `PMChecksheetDocument` 2 ใบ, `WorkOrderClosureDocument` 1 ใบ |
| `.cmms-img-fill` | `width/height:100%` + `object-fit:cover` — กล่องแม่ตรึงสัดส่วนไว้แล้ว | `repair/edit` (`aspect-square`), `WorkOrderClosureDocument` before/after (กล่องสูง 200) |
| `.cmms-img-thumb` | `width:100%`, `height:80px`, `object-fit:cover` | `repair/view` ภาพแนบ 2 ใบ (การ์ดสูงเท่ากันทุกใบ) |
| `.cmms-img-part` | `aspect-ratio: 4 / 3`, `max-height:180px`, `object-fit:cover` | `asset_registry/bom_tree` รูปชิ้นส่วน |
| `.cmms-plan-box` | `aspect-ratio: var(--cmms-plan-ratio, auto)` | กล่องรูปแปลน 2 จุด (ค่าจริงส่งผ่าน CSS var) |

ผลคือ `width`/`height` attribute เหลือเฉพาะรูปที่รู้ขนาดจริง (canvas ลายเซ็น 280×90, กล่องที่กำหนดขนาดตายตัว) — รูป fluid ไม่มี attribute ที่เป็นตัวเลขเดาอีกแล้ว; ที่ถอดออก: `400×200` (before/after), `400×400` (aspect-square), `320×240` (bom_tree), `320×80` (ภาพแนบ repair/view)

- โลโก้ที่ CSS บีบด้วย `max-width` (`(dashboard)/layout` 104/112/88px, `.cmms-login-logo-img--hero` 260px, `--form` 120px): attribute ใช้ **ขนาดกล่องที่ render จริง** ไม่ใช่สัดส่วนของ `logo.png` (554×91) — เพราะสัดส่วนจริงทำให้กล่องก่อนโหลดกว้าง 170–268px แล้วถูกบีบลงทีหลัง (เกิด shift แนวนอนในแถวเดียวกับชื่อระบบ); ค่า 104×28 / 112×28 / 88×28 / 260×44 / 120×22 มาจาก `height`+`max-width` ใน CSS ไม่ใช่การเดา
- กล่องรูปแปลน (fluid width) ล็อกสัดส่วนด้วย `aspect-ratio` (ประกาศใน `.cmms-plan-box`) จาก `image_width`/`image_height` จริง ซึ่ง `planBoxStyle()` ส่งมาเป็น CSS var `--cmms-plan-ratio` — กล่องจึงเท่ากล่องรูปเป๊ะ ⇒ พิกัดหมุด `%` ตรงทั้งก่อนและหลังรูปโหลด และไม่มีแถบว่างเมื่อรูปสูงจริงต่ำกว่า 320px; ถ้ายังไม่รู้ขนาด (`0`) จะถอยไปใช้ `minHeight: 320` แบบเดิม **ไม่มีการเดาสัดส่วน**

## (ด) ปรับปรุง UI หน้าศูนย์รวม Dashboard (2026-11-26)

- แก้ `frontend/components/layout/hub-grid.tsx` (additive): `HubCard` เพิ่ม prop `accent` (ค่าเริ่มต้นคงเดิม), icon chip ใช้ `color-mix` กับ accent, hover lift/shadow/border accent, ChevronRight ตอน hover, description `line-clamp-2`
- แก้ `frontend/app/(dashboard)/dashboard/page.tsx`: hero toolbar (flat wash + จำนวน Dashboard/กลุ่ม + วงเบลอ accent), หัวข้อกลุ่มมีแถบสี accent + count pill, ส่ง `accent` ตาม `g.key` (A–F) ให้ `HubCard` และการ์ด "ใช้บ่อย"; planned card คง opacity เดิม
- ห้าม gradient (audit) → ใช้ flat surface + วงเบลอ accent แทน linear-gradient
- ไม่เปลี่ยน logic/API/state/permission/navigation/route


## (จ) Astryx Card migration (2026-12-03)

- ย้าย `@/components/ui/card` (Card/CardHeader/CardTitle/CardDescription/CardContent/CardFooter) ทั้งหมดไป `@astryxdesign/core/Card` แล้ว ในทุกหน้าและ component (raw `<table>` → `<Table>` ด้วย)
- ไม่มีไฟล์ source ใดที่ยัง import `@/components/ui/card` เหลือ (ยกเว้น .next build artifacts)
- tsc 0 errors, design-audit 0 FAIL/0 WARN

## (ฉ) รีวิว bulk Card migration + แก้ padding regression (2026-12-03)

รีวิว commit `87a6f1eb` (202 ไฟล์) เทียบกับ component จริงใน `@astryxdesign/core` แล้วพบจุดที่ทำให้หน้าตาเพี้ยนจริง 1 จุด (แก้แล้ว) และจุดที่ต้องตัดสินใจอีก 4 เรื่อง (ยังไม่แก้)

### 1. แก้แล้ว — Card ได้ padding เพิ่ม 16px ทั้งระบบ

- `Astryx Card` มี `padding` default = spacing step 4 (16px) และ `variant="default"` วาด border ให้เอง ส่วน `@/components/ui/card` เดิม **padding 0** (padding มาจาก `CardHeader`/`CardContent` ที่ `p-5`) → หลัง migrate การ์ดทุกใบมี padding ซ้อนอีก 16px รอบแรก: หัวการ์ด/เส้นคั่น `border-b` ไม่ชิดขอบการ์ด เนื้อหาถูกดันเข้า และช่องไฟแนวตั้งเพี้ยนทั้งหน้า
- แก้ด้วย `padding={0}` ทุกแท็ก `<Card>` — **929 แท็ก ใน 231 ไฟล์** คง `className` เดิมทั้งหมด ไม่แตะ logic/state/API/permission
- 111 ใบที่ใส่ `p-4`/`p-5`/`p-6` ไว้ใน `className` ไม่กระทบทั้งก่อนและหลังแก้ เพราะ `astryx.css` ถูกห่อด้วย `@layer astryx-base` → utility ของ Tailwind (unlayered) ชนะ StyleX ของ Astryx เสมอ ไม่ว่าไฟล์ CSS จะ import มาก่อนหรือหลัง
- ตรวจแล้ว: tsc 0 error, design-audit 0 FAIL/0 WARN (264 หน้า), `scripts/next-build-check.sh` ผ่าน (BUILD_ID ออก, standalone/server.js ครบ)

### 2. ยังไม่แก้ — card chrome ไม่ตาม `--cmms-*` อีกแล้ว

- `themes/toppan.ts` extends `neutralTheme` แล้ว override แค่ accent เป็น TOPPAN blue — ไม่ได้ bridge token ของการ์ด
- ผล: พื้น/ขอบ/radius ของการ์ดมาจาก neutral theme (`--color-background-card: light-dark(#ffffff, #1b1b1b)`, radius ตาม Astryx scale) ไม่ใช่ `--cmms-bg-card` / `--cmms-radius-lg` (16px, บาง theme 14px)
- อาการที่เห็นได้: หน้า `settings/design` ให้ผู้ใช้เลือก theme preset ซึ่งเขียนทับ `--cmms-*` — พื้นหน้าเปลี่ยนแต่การ์ดยังขาว/radius เดิม
- ทางเลือก (ต้องเลือกก่อนลงมือ): (ก) bridge ใน `themes/toppan.ts` ให้ `--color-background-card`/`--color-border`/`--radius-*` ชี้ค่าจาก `--cmms-*` — ได้ทั้งระบบพร้อมกัน แต่ผูก Astryx กับ CMMS token ถาวร; (ข) override เฉพาะ scope `[data-astryx-theme="toppan"]` ใน `globals.css` — จำกัดวงกว่า; (ค) ยอมรับ chrome ของ Astryx แล้วเลิกใช้ preset ที่เปลี่ยนสีการ์ด (ต้องแจ้งผู้ใช้)

### 3. ยังไม่แก้ — ตารางยังไม่ได้ style ของ Astryx จริง + scroll container ซ้อน

- `<Table>` ใน children mode ส่ง children ดิบลง `<table>` (`BaseTable` บรรทัด `children: children ? children : …`) → `<thead>/<tr>/<td>` เดิม **ไม่ได้รับ** density/dividers/hover เพราะของพวกนั้นผูกกับ `TableRow`/`TableCell` ที่อ่าน `TableContext`
- `Table` ห่อ scroll wrapper ให้เองแล้ว (`div` + `overflow` + `tabIndex=0` + `containerBleed` margin ติดลบ) แต่ยังเหลือ `<div className="overflow-x-auto">` ครอบอีกชั้น **65 จุด** → scroll container ซ้อน (แถบเลื่อนอยู่ผิดชั้น, sticky header เพี้ยนได้)
- ทางเลือก: (ก) ถอด `overflow-x-auto` ชั้นนอกออกทั้ง 65 จุด (Table จัดการเอง) — งานเบาและตรงกับ API; (ข) แปลงตารางเป็น data-driven mode (`data` + `columns`) ทีละหน้า เพื่อได้ density/dividers/hover — งานหนักและแตะโครงสร้าง JSX มาก ควรทำเป็น track แยกหลังจบ component track

### 4. ยังไม่แก้ — line endings ของ commit migration

- `87a6f1eb` เขียน 201 ไฟล์เป็น CRLF (blob ก่อนหน้าเป็น LF) → git เห็นเป็น "ลบทั้งไฟล์/เพิ่มทั้งไฟล์" (87,962+/88,016-) ทำให้ review และ `git blame` ย้อนหลังใช้ไม่ได้
- ควรทำเป็น commit แยก `chore: normalize line endings` + เพิ่ม `.gitattributes` (`*.tsx text eol=lf`) — ไม่ปนกับงาน UI

### 5. Component ถัดไป — แผนที่แนะนำ

เกณฑ์: ทำทีละ component, pilot 1 โมดูล, ผ่าน tsc + design-audit + `next-build-check.sh` แล้วจึง rollout; **ห้าม mechanical rename** เพราะ API ไม่ตรงกัน การ map ต้องเขียนจริงต่อ component

| ลำดับ | Component | เหตุผลที่เริ่มตรงนี้ | API ที่ต้อง map |
|---|---|---|---|
| 1 | Spinner / Skeleton | ใช้ทั่ว dashboard และเสี่ยงต่ำ (ไม่มี interaction) | `Skeleton` Astryx รับ `width`/`height` (number\|string) + `radius` enum ไม่ใช่ `className` → ต้องแปลงขนาดเป็น prop, ที่เป็น animation wave ต้องเทียบ |
| 2 | Badge | ใช้ในตาราง/สถานะจำนวนมาก นิยามไม่ซับซ้อน | `variant` ของ Astryx (success/error/warning/info) ≠ ชุดสี CMMS → ต้องทำ map กลางที่เดียว ไม่กระจายตามหน้า |
| 3 | Button | กระทบทุกหน้าและกฎ 40px | Astryx มี `loading`/`hitArea`/`size` — ต้องทำให้ปุ่มเดิมสูง ≥40px ครบ, ปุ่มไอคอนต้องได้ `aria-label` ต่อ |
| 4 | Dialog / Switch / Tabs | มี a11y ของโปรเจกต์อยู่แล้ว | ต้องเทียบ `useDialogA11y` (Escape/trap/คืนโฟกัส) ก่อนสลับ ไม่งั้น accessibility ถอยหลัง |
| 5 | Select / Input / Textarea / Label | ฟอร์มทั้งระบบ ผูก validation | ต้องคง `aria-describedby`/`aria-invalid` และข้อความ error เดิมทุกจุด |

เริ่มที่ Spinner/Skeleton โมดูล `dashboard` (ไฟล์เดียว: `components/dashboard/kit.tsx`) แล้ววัดผลก่อนขยาย

## (ช) Spinner/Skeleton pilot — `components/dashboard/kit.tsx` (2026-12-03)

pilot ตัวแรกของ component track (ตามแผน (ฉ) ข้อ 5) — ไฟล์เดียว, ไม่มี interaction, ไม่แตะ state/API

- `Skeleton`: `@/components/ui/skeleton` → `@astryxdesign/core/Skeleton` เฉพาะใน `LoadingGrid` (2 จุด)
- API ต่างกันจริง: CMMS รับ `className` (Tailwind) แต่ Astryx รับ `width`/`height` (number = px, string = CSS) + `radius` enum → แปลงขนาดเป็น prop ไม่ใช่ copy class
  - `h-4` → `height={16}`, `w-1/2` → `width="50%"`
  - `h-8` → `height={32}`, `w-3/4` → `width="75%"`
  - `rounded-[var(--cmms-radius-sm)]` (8px) → `radius={2}` (ได้จริง 10px = `--radius-element` — ใกล้สุดในสเกลของ Astryx ดูหมายเหตุสเกลในหัวข้อ (ฌ))
- a11y: CMMS Skeleton ใส่ `aria-busy="true"` ที่ตัว placeholder เอง; Astryx Skeleton เป็น `aria-hidden="true"` โดยสัญญาของ component (บอกให้ "region รอบนอก" เป็นตัวบอกสถานะ busy) → ย้าย `aria-busy="true"` ไปที่ `<div>` ของ `LoadingGrid` แทน — ความหมายเดิม (พื้นที่กำลังโหลด) ครบและไม่ประกาศ placeholder ว่างให้ screen reader
- ไม่ส่ง `index` (stagger) เพื่อให้จังหวะ pulse เท่าเดิม (เดิมทุกใบกระพริบพร้อมกัน)
- `Spinner` ไม่มีใช้ใน `kit.tsx` → pilot นี้จึงครอบเฉพาะ Skeleton; mapping ของ Spinner (CMMS = Loader2 + `role="status"` + `aria-live` + label) ยังต้องทำและตรวจเองตอนยกไปใช้จริง
- หน้าได้รับผล: `dashboard/list` (cards=4), `workforce` (cards=6) — ยังเหลืออีก 74 ไฟล์ที่ import `@/components/ui/skeleton` (rollout รอบถัดไป)
- ตรวจ: tsc 0 error, design-audit 0 FAIL/0 WARN (264 หน้า), `scripts/next-build-check.sh` ผ่าน

## (ฌ) Token bridge ของ card chrome + Skeleton rollout 3 หน้า (2026-12-03)

### bridge `--color-*` → `--cmms-*` (ปิด finding (ฉ) ข้อ 2)

- เพิ่มท้าย `frontend/app/globals.css` — selector `[data-astryx-theme]` (element ที่ `<Theme>` ของ Astryx ห่อ content, และ `<html>` จาก root sync)
  - `--color-background-card: var(--cmms-bg-card)` (Astryx Card ใช้ตัวนี้ที่ `background-color`)
  - `--color-border-emphasized: var(--cmms-border)` (Astryx Card ใช้ตัวนี้ที่ `border-color` ไม่ใช่ `--color-border`)
  - `--radius-container: var(--cmms-radius-lg)` (Card ตั้ง `--_card-radius: var(--radius-container)`)
- ผล: การ์ดกลับไปตรงกับ CMMS Card เดิมเป๊ะ — bg `#ffffff` (`--cmms-bg-card`), border 1px `#e6ebf2` (`--cmms-border`), radius 14px (`--cmms-radius-lg`) และตาม preset ใน `:root` (block ท้ายไฟล์) / ค่าที่ `ThemeProvider` เขียนทับ
- ไม่ใช้ `!important`: `astryx.css` ถูกครอบ `@layer astryx-base` และ `globals.css` ประกาศลำดับ layer ไว้ก่อน (`reset, theme, base, components, utilities`) → `astryx-base` ตกไปอยู่ layer สุดท้าย (แพ้ทุก layer) ส่วน rule ของเราไม่ครอบ layer จึงชนะเสมอ
- ไม่เกิด cycle `--cmms-bg-card` ↔ `--color-background-card`: `--cmms-*` ทั้งสามตัวมีค่าจริงใน `:root` block ท้ายไฟล์ (`#ffffff` / `#e6ebf2` / `14px`) ซึ่งมาหลัง declaration เดิมที่อ้าง `--color-*` — cascade จึงเลือกค่าจริงก่อน bridge อ่าน (ห้ามลบ block นั้น ไม่งั้น var จะวน)
- ยังไม่ bridge token อื่นโดยเจตนา: component อื่นของ Astryx ยังใช้ neutral theme (เช่น `--color-skeleton` ของ Skeleton ยังเป็น `#CCD3DB` ไม่ใช่ `#E6EBF2`) — ต้องตัดสินใจแยกถ้าจะทำให้เหมือน CMMS Spinner/Skeleton เดิม 100%

### Skeleton rollout 3 หน้าแรก

| หน้า | เดิม | ใหม่ |
|---|---|---|
| `budget` | `h-8 w-1/3` + `h-56 w-full` | `height={32} width="33.3333%"` + `height={224} width="100%"` |
| `cost` | `h-8 w-1/3` + `h-24 w-full` | `height={32} width="33.3333%"` + `height={96} width="100%"` |
| `contractors` | `h-28 rounded-2xl` (KPI 4 ใบ) | `height={112} radius={4}` |
| `contractors` | `h-12 rounded-xl` (แถว 5 แถว) | `height={48} radius={3}` |

- แปลง `rounded-2xl` (16px) → `radius={4}` (Astryx map ไปที่ `--radius-container` = 14px หลัง bridge ไม่ใช่ 16px), `rounded-xl`=12px → `radius={3}`, `rounded-[var(--cmms-radius-sm)]`=8px → `radius={2}` ตาม token ของ Astryx
- a11y: ย้าย `aria-busy="true"` จาก placeholder ไปที่ container ที่ห่อ skeleton (Astryx Skeleton เป็น `aria-hidden` โดยสัญญา) — `budget`/`cost` ใช้ wrapper `div.space-y-3.p-4`, `contractors` ใช้ container ของ KPI/ตาราง
- เหลืออีก 71 ไฟล์ที่ยัง import `@/components/ui/skeleton` (rollout รอบถัดไป ครั้งละ 3 หน้า)
- ตรวจ: tsc 0 error, design-audit 0 FAIL/0 WARN (264 หน้า), `scripts/next-build-check.sh` ผ่าน

### เพิ่ม `--color-skeleton` เข้า bridge (แก้ regression จาก pilot)

- Astryx theme ประกาศ `--color-skeleton: #a5abb9` บน wrapper ของ `<Theme>` — declaration บน element ชนะค่าที่สืบทอดมาจาก `:root` เสมอ แม้จะอยู่ใน layer → หลัง pilot placeholder ของ `budget`/`cost`/`contractors` เข้มขึ้นจาก `#E6EBF2` เป็น `#a5abb9`
- แก้: ย้ายค่าจริงไปเป็น token ของ CMMS (`--cmms-skeleton: #E6EBF2` ที่ `:root`) แล้ว bridge `--color-skeleton: var(--cmms-skeleton)` — ไม่มี literal ซ้ำสองที่ และไม่มี cycle (ค่าปลายทางเป็นค่าจริง)
- **สเกล radius ของ Astryx Skeleton (ตรวจจาก CSS ที่ build จริง ไม่ใช่จาก docstring ของ .d.ts)**

  | `radius` | class | token | ค่าจริง (toppan theme) |
  |---|---|---|---|
  | `none` | `x2u8bby` | — | `0` |
  | `0` | `xwksslw` | `--radius-none` | `0px` |
  | `1` | `xx3sua9` | `--radius-inner` | `6px` |
  | `2` | `xh6dtrn` | `--radius-element` | `10px` |
  | `3` | `x1hviunn` | `--radius-container` | `12px` → **14px** หลัง bridge |
  | `4` | `x1hviunn` | `--radius-container` | เท่ากับ `3` (ไม่ใช่ 16px) |
  | `rounded` | `xjspbzw` | `--radius-full` | `9999px` |

  ยืนยันคำตอบที่ถูกต้อง: `radius={3}` กับ `radius={4}` ชี้ token เดียวกัน (`--radius-container`) จริง → `rounded-xl` (12px) และ `rounded-2xl` (16px) เดิมจึงลงเอยที่ 14px เท่ากันหลัง bridge
  ของเดิมที่เขียนว่า `radius={2}` = 8px / `radius={1}` = 4px **ไม่ถูก** — นั่นคือค่าใน docstring ของ `Skeleton.d.ts` ซึ่งไม่ตรงกับ token ที่ theme นี้ส่งมา (10px / 6px) ให้ยึด CSS ที่ build แล้วเป็นหลัก

### Skeleton rollout รอบ 2 — analytics 3 หน้า (2026-12-03)

| หน้า | เดิม | ใหม่ |
|---|---|---|
| `analytics/advanced` | 4× `h-24 w-full` | `width="100%" height={96}` |
| `analytics/intelligence` | 4× `h-24 w-full` | `width="100%" height={96}` |
| `analytics/kpi` | `h-9 w-24` ×3 | `width={96} height={36}` |
| `analytics/kpi` | `h-9 w-32` | `width={128} height={36}` |

- `aria-busy`: `advanced`/`intelligence` ย้ายไปที่ grid ที่ห่อ skeleton ทั้งบล็อก; `analytics/kpi` ห่อ skeleton ด้วย `<div aria-busy="true">` เฉพาะช่องตัวเลข (การ์ด KPI ยังมี label/ lamp/ หมายเหตุจริงอยู่ข้าง ๆ จึงไม่ควรบอกว่าทั้งการ์ด busy)
- คงเหลือ 68 ไฟล์ที่ยัง import `@/components/ui/skeleton`

### line endings ของไฟล์นี้

- commit `7025b3cd` เปลี่ยน `docs/UI_MIGRATION.md` ทั้งไฟล์เป็น LF (จาก CRLF) เพราะคำสั่ง sed ที่ใช้ append → diff ออกมาเป็น 476/470 ทั้งที่เนื้อหาเพิ่มจริงแค่ ~9 บรรทัด
- ปัจจุบันไฟล์เป็น LF ล้วนแล้ว การแก้ไขครั้งถัดไปจึง diff เฉพาะบรรทัดที่เพิ่ม/แก้ (commit นี้พิสูจน์แล้ว)
- การลบ churn ออกจาก commit ที่ push ขึ้น origin แล้ว ต้อง rewrite history + force-push — ยังไม่ทำเพราะเป็นการเขียนทับประวัติที่แชร์กัน
- แก้ถาวรแล้ว: เพิ่ม `.gitattributes` (`* text=auto eol=lf`, ยกเว้น `*.bat`/`*.cmd`/`*.ps1` เป็น CRLF) พร้อม commit normalize ที่แก้เฉพาะ line endings — ต่อไปเครื่องมือที่เขียนไฟล์เป็น CRLF จะไม่ทำให้ diff บวมทั้งไฟล์อีก (git แปลงเป็น LF ตอน add ให้เอง)

### Skeleton rollout รอบ 3 — calibration 3 หน้า (2026-12-03)

| หน้า | เดิม | ใหม่ |
|---|---|---|
| `calibration/calendar` | 3× `h-16 w-full` | `width="100%" height={64}` |
| `calibration/config` | `h-48 w-full` | `width="100%" height={192}` |
| `calibration/dashboard` | `h-7 w-16` | `width={64} height={28}` |
| `calibration/dashboard` | 3× `h-8 w-full` | `width="100%" height={32}` |

- `aria-busy`: `calendar` อยู่ที่ `<div className="space-y-1 py-2">` ที่ห่อ skeleton ทั้งบล็อก; `config` อยู่ที่ container `space-y-6` ของ empty state; `dashboard` ห่อแต่ละ placeholder ด้วย `<div aria-busy="true">` เพราะการ์ด/ลิสต์รอบ ๆ มี label และจำนวนรายการจริงที่ยังต้องอ่านได้
- `calibration/calendar` เป็นหน้ารูปแบบพิเศษ (calendar) ตามกฎใน AGENTS.md — รอบนี้แตะเฉพาะ skeleton ไม่แตะหัวหน้า/ระยะห่าง/logic
- คงเหลือ 65 ไฟล์ที่ยัง import `@/components/ui/skeleton`

### Skeleton sweep ครบ 65 ไฟล์ + audit rule ใหม่ (2026-12-03)

- เก็บตกครบทุกไฟล์: 65 ไฟล์ / 136 tag (ทั้งระบบ 153 tag) — ไม่มีไฟล์ไหน import `@/components/ui/skeleton` เหลือแล้ว (0)
- mapping ที่ใช้: `h-N` → `height={N*4}`, `w-N` → `width={N*4}`, `w-full` → `"100%"`, `w-1/2` → `"50%"` ฯลฯ; `rounded-full` → `radius="rounded"`, `rounded-2xl` → `radius={4}`, `rounded-xl` → `radius={3}`, `rounded-lg` → `radius={2}`, `rounded-md`/`rounded` → `radius={1}`, `rounded-[10px]`/`[var(--cmms-radius-sm)]` → `radius={2}`; `animate-pulse` ตัดออก (Astryx animate เอง); class อื่น เช่น `mt-1` คงไว้เป็น `className`
- **กับดักสำคัญ**: Astryx Skeleton default `radius = 3` → `--radius-container` (14px) แต่ CMMS component เดิม default `--cmms-radius-sm` (8px) — tag ที่ไม่มีคลาส `rounded-*` จึงต้อง pin `radius={2}` (10px) ไม่งั้นมุมจะใหญ่ขึ้นเงียบ ๆ โดยไม่มีใครสั่ง
- `aria-busy`: 30 container ที่เนื้อในเป็น skeleton ล้วนถูกใส่ `aria-busy="true"` ให้อัตโนมัติในสวีปนี้; ที่เหลือเป็น wrapper ที่มีเนื้อหาจริงปนอยู่ (form/ลิสต์) ยังไม่ย้าย — ต้องดูทีละหน้า
- 2 เคสที่สวีปปกติจับไม่ได้ ต้องแก้มือ: `supervisor/page.tsx` มี `function Skeleton` local duplicate (ลบทิ้ง ใช้ของ Astryx), `components/ui/table.tsx` import `./skeleton` แบบ relative path
- audit rule ใหม่ (**ข้อ 8, FAIL**): `<Skeleton className="h-* w-*">` → ต้องใช้ `width`/`height` props เท่านั้น กันเคสหลุดแบบรอบก่อน (indent ต่างทำให้ replace ข้าม) — ทดสอบด้วย probe page แล้วขึ้น `[FAIL] skeleton-size` จริง และลบ probe ออกแล้ว
- `components/ui/skeleton.tsx` ตอนนี้ไม่มีผู้ใช้แล้ว (เก็บไว้ก่อน ยังไม่ลบ)

### Audit ขยายข้อ 8 ไปที่ `frontend/components` (2026-12-04)

- เดิมข้อ 8 (`skeleton-size`) อยู่ใน `audit_file()` ซึ่งวนเฉพาะ `frontend/app/**/page.tsx` → widget ร่วมอย่าง `components/ui/table.tsx` ถอยกลับไป `<Skeleton className="h-4 w-full">` แล้วไม่มีใครจับได้ (ไม่มีหน้าไหนเปลี่ยน)
- แยกตรรกะเป็น `skeleton_size_issues(text)` ใช้ร่วมทั้งสองทาง + เพิ่ม `list_components()` สแกน `frontend/components/**/*.tsx|jsx` (122 ไฟล์, ข้าม `node_modules`/`.next`) — รันเฉพาะข้อ 8 กับ component เพราะข้อ 4/6/7 (eyebrow/Andon/KPI) เป็นกฎระดับหน้า ไม่ใช่ระดับ widget
- `--diff REF` ยังใช้ได้เหมือนเดิม: page และ component ถูกกรองตามไฟล์ที่เปลี่ยนใต้ path ของตัวเอง (`frontend/app`, `frontend/components`)
- ผลรัน: `pages scanned: 264    components scanned: 122` → FAIL 0 / WARN 0, `--strict` PASS; `--json` มี key `components` เพิ่ม
- ทดสอบว่าไฟล์จริงจับได้: probe `<Skeleton className="h-4 w-8" />` ใน `components/ui/skeleton.tsx` → ทั้ง full mode และ `--diff HEAD` ขึ้น `[FAIL] skeleton-size L25  h-4 w-8 → ใช้ width/height props`; คืนไฟล์แล้ว (`git checkout --`) PASS เหมือนเดิม
- รอบนี้ไม่แตะ runtime code/หน้า → bundle ไม่เปลี่ยน จึงไม่ deploy

### ทดลอง theme Astryx บนหน้าจริง (2026-12-04) — ตอบคำถาม "theme หรือ layout"

- ฉีด token set จริงของ `@astryxdesign/theme-stone` / `theme-neutral` (`resolveThemeTokens`) ทับ `[data-astryx-theme]` แบบ unlayered บน 3 หน้าจริง (`/workforce`, `/analytics/kpi`, `/spare_parts`) แล้ววัด pixel diff 1440×900
- ผล: เปลี่ยน **0.20–1.54% ของพิกเซลทั้งจอ** (Stone 0.28/0.32/0.43%, Neutral 0.20/0.88/1.54%) และเปลี่ยนเฉพาะบริเวณที่ใช้สี accent — ดู `docs/theme-experiment/README.md` + ภาพ `*-current.png` / `*-stone.png` / `*-neutral.png` / `spare-parts--diff.png`
- เหตุ: DOM ของหน้าเหล่านี้เป็น Astryx component แค่ 6–10 element จาก 545–935 ส่วนที่เหลือคือ `.cmms-*` (46–71 element) + Tailwind utility (214–318 element) และทั้งแอปใช้ Astryx แค่ `Card` 219 / `Skeleton` 69 / `Table` 44 / `Button` 3 ไฟล์
- บทเรียนเสริม: theme ที่ build เป็น `theme.css` ตามปกติ (`@layer reset, astryx-base, astryx-theme`) จะ **ไม่ชนะ** CSS เดิมของเราที่ไม่ครอบ layer — ถ้าจะ adopt theme ต้องแก้ `globals.css` ให้อยู่ใน layer หรือตั้ง token ที่ `:root` ตรง ๆ
- ข้อสรุป: theme ไม่ใช่ตัวชี้ขาดของ "ความสวย" ในสถานะปัจจุบัน — ต้องย้าย layout/typography (sidebar, topbar, KPI card, ปุ่ม, badge, ระยะห่าง) ก่อน; ไม่แตะโค้ดแอปในการทดลองนี้
