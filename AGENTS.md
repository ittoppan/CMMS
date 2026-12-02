# AGENTS Configuration

## Telegram Config
> ⚠️ เก็บค่าลับไว้ใน environment variables เท่านั้น — ห้าม commit token จริงลงใน repo
> (เคยมี bot token รั่วในประวัติ git ให้ revoke ที่ @BotFather แล้วลบจากประวัติ)
- BOT_TOKEN: `${TELEGRAM_BOT_TOKEN}` (ตั้งค่าใน .env หรือ environment ของเครื่อง)
- CHAT_ID: `${TELEGRAM_CHAT_ID}`

## Tech Stack
- PHP REST API (PDO, JSON Output)
- Node.js Frontend
- Astryx Design System

## Architecture Decision (2026-10-17)
- **Next.js (`frontend/app`) คือ UI หลัก (canonical) 100%** — พอร์ตครบทุกโมดูลแล้ว, หน้า PHP ทั้งหมดใน `public/pages/*` เป็น stub 302 ไปยังหน้า Next.js ที่เทียบเท่า (ผ่าน `src/includes/gone_next.php`, ทางผ่าน query string, ใช้ `NEXTJS_PORT` env)
- ไม่เพิ่มฟีเจอร์ใหม่ใน PHP pages — แก้ใน `frontend/app` ผ่าน `/api/v1/*.php` เสมอ (+ API ใหม่: `/api/v1/master_data.php` รวม CRUD master/config, `/api/v1/asset_stats.php` ข้อมูลรวม downtime/TCO/plant_map/energy)
- Logic ใหม่ต้องอยู่ใน `src/helpers/*` เดียว ห้ามก๊อปซ้ำข้ามไฟล์ (เช่น วันทำงานใช้ `src/helpers/calendar.php`, form helpers ใช้ `src/includes/layout.php`)
- API เดิมทุกตัวยังทำงานเหมือนเดิม — ห้าม retire `/api/v1/*`

## Automation Rules
- **Telegram Notifications:**
  - Send `curl` notification to Telegram when a task starts.
  - Send `curl` notification to Telegram when a task finishes.
  - Example `curl` command (replace with actual message and URL):
    ```bash
    curl -s -X POST https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage -d chat_id=${TELEGRAM_CHAT_ID} -d text="[CMMS] Task Started: <Task Description>"
    ```
- **Auto-Git Push:**
  - Automatically push changes to `origin main` when a task finishes.
  - Example command:
    ```bash
    git add .
    git commit -m "chore: <Task Description> completed"
    git push origin main
    ```

## UI Migration Rules (บังคับใช้เสมอ)
- งาน UI ทั้งหมดให้ทำตาม `docs/UI_MIGRATION.md` และอัปเดตตารางความคืบหน้าทุกครั้ง
- ห้ามแก้ logic/API/state/validation/permission/export/navigation, ห้ามเปลี่ยน route/URL, ห้ามลบหน้า
- หน้า redirect/re-export (12 หน้า) ข้าม; หน้านอก dashboard shell ข้ามไว้ทำท้ายสุด; หน้ารูปแบบพิเศษ (kanban, bom_tree, editor/builder, forms/designer, plant_map, andon-board, calendar) เปลี่ยนแค่หัวหน้าและระยะห่าง
- หัวหน้าทุกหน้าต้องมาจาก PageHeader/DetailHeader เท่านั้น (เลิก cmms-page-hero และ ui/page-header ในหน้าที่ย้าย)

## Security Rules (บังคับใช้เสมอ)
- **ห้าม commit secrets** (API token, password, .env) ลงใน repo
- ตัวแปรลับทั้งหมดอ่านจาก `.env` (อยู่ใน .gitignore) หรือ environment variables
- อย่าใส่ IP/URL ของเครื่อง dev ฝังตายตัวในโค้ด — ใช้ env `APP_URL` / `ALLOWED_ORIGINS` / settings table แทน
- ทุก endpoint ที่เปลี่ยนข้อมูล (POST/PUT/DELETE) ต้องผ่าน CSRF check (`src/csrf.php`)
## Agent skills

### Issue tracker

GitHub Issues via `gh` CLI (repo: ittoppan/CMMS). See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at repo root (GLOSSARY.md not yet created; created lazily by `/domain-modeling`). See `docs/agents/domain.md`.
