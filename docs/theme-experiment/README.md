# Theme experiment — Astryx token set บนหน้าจริง 3 หน้า (2026-12-04)

คำถามที่ต้องการคำตอบ: **"ความสวยที่หายไปมาจาก theme หรือจาก layout?"**

วิธีทดสอบ: เอา token set จริงของ theme จาก Astryx (`@astryxdesign/theme-stone@0.7.17`,
`@astryxdesign/theme-neutral` ที่เรา extend อยู่) มา resolve ด้วย
`resolveThemeTokens(theme, {mode:'light'})` แล้วฉีดทับ `[data-astryx-theme]` **ทั้งชุด**
(unlayered เพื่อให้ชนะ layer ของ `astryx.css` และ bridge ใน `globals.css`)
บนหน้าจริงที่ล็อกอินแล้ว → วัดว่า **กี่ % ของพิกเซลบนจอเปลี่ยน**

- ไม่มีการแก้โค้ดแอปเลย (ฉีด `<style>` ตอน runtime ผ่าน Playwright เท่านั้น) — ค่า theme
  ที่วัดได้จึงเป็น "เพดาน" ของสิ่งที่ theme เปลี่ยนได้ ถ้าถอด `--cmms-*`/CSS เดิมออก
- หน้า: `/workforce` (list+ตาราง), `/analytics/kpi` (dashboard/KPI), `/spare_parts`
  (การ์ด+ลิสต์+ตัวกรอง) · viewport 1440×900 · วัดด้วย `sharp` เทียบทุกพิกเซล (threshold 6/255)
- บัญชีที่ใช้: user ชั่วคราว `e2e_theme` สร้าง/ลบด้วย PHP CLI ตามแบบ `tests/e2e-fixture.ts`
  (ไม่มีอะไรค้างใน DB)

## ผล

| หน้า | theme | พิกเซลที่เปลี่ยน | % ของจอ |
|---|---|---|---|
| `/workforce` | Stone | 3,618 / 1,296,000 | **0.28%** |
| `/workforce` | Neutral | 2,645 / 1,296,000 | **0.20%** |
| `/analytics/kpi` | Stone | 4,175 / 1,296,000 | **0.32%** |
| `/analytics/kpi` | Neutral | 11,459 / 1,296,000 | **0.88%** |
| `/spare_parts` | Stone | 5,632 / 1,296,000 | **0.43%** |
| `/spare_parts` | Neutral | 19,997 / 1,296,000 | **1.54%** |

token เปลี่ยนจริง (ยืนยันว่า injection ทำงาน):

| token | ปัจจุบัน (toppan) | Stone | Neutral |
|---|---|---|---|
| `--color-accent` | `#0068b5` | `#25252a` | `#1b1b1b` |
| `--color-background-card` | `#fff` | `#ffffff` | `#ffffff` |
| `--radius-container` | `12px` | `0.75rem` (12px) | `0.75rem` (12px) |
| `--font-family-body` | `"Sarabun", sans-serif` | `Figtree, …` | `Figtree, …` |
| body background | `rgb(245,247,250)` | ไม่เปลี่ยน | ไม่เปลี่ยน |

## สิ่งที่เปลี่ยนจริงบนจอ

`spare-parts--diff.png` (พิกเซลที่ต่างเป็นสีแดง) → ที่เปลี่ยนมีแค่:
ตัวเลข/ตัวอักษรที่ใช้สี accent, chip ตัวกรองที่ active, ลิงก์ และ toast มุมขวาล่าง (เป็น animation)
ส่วน sidebar, topbar, การ์ด KPI, ระยะห่าง, ฟอนต์เนื้อหา, ตาราง — **ไม่ขยับเลย**

เหตุผลเชิงโครงสร้าง (นับจาก DOM ของหน้าเดียวกัน):

| หน้า | elements | ใช้คลาส `cmms-*` | เป็น Astryx component | ใช้ Tailwind utility |
|---|---|---|---|---|
| `/workforce` | 545 | 63 | 9 | 214 |
| `/analytics/kpi` | 935 | 71 | 10 | 255 |
| `/spare_parts` | 730 | 46 | 6 | 318 |

และทั้งแอปใช้ Astryx อยู่แค่ `Card` (219 ไฟล์), `Skeleton` (69), `Table` (44), `Button` (3)
— ที่เหลือคือ `@/components/ui/*` ของ CMMS (262 ไฟล์) + `.cmms-*` 688 กฎใน `globals.css`
ที่ยังเป็นตัวกำหนดหน้าตาจริง (sidebar, topbar, KPI card, ปุ่ม, badge, ระยะห่าง)

## ข้อสรุป

1. **theme ไม่ใช่สาเหตุของ "ไม่สวย"** — เปลี่ยน theme ทั้งชุดแล้วภาพเปลี่ยนไม่ถึง 1.5% ของจอ
   และเปลี่ยนเฉพาะสี accent; ตัวที่กำหนดความสวยคือ layout/density/typography ของ CSS เดิม
2. `--font-family-body` ของ theme ไม่มีผล เพราะ `globals.css` ตั้ง `font-family` ที่ `body`
   ตรง ๆ (ไม่ได้อ่าน token) — ต้องแก้ที่ CSS ก่อน theme จะคุมฟอนต์ได้
3. เปลี่ยน theme อย่างเดียวจึง "ไม่คุ้ม" ในสถานะปัจจุบัน; แต่ถ้าย้าย component ไป Astryx มากขึ้น
   น้ำหนักของ theme จะโตตาม (0% → 100% ของพื้นที่ที่ Astryx คุม)

## วิธีทำซ้ำ

```bash
cd frontend
npm install --no-save @astryxdesign/theme-stone
# สคริปต์เก็บภาพ/วัด (ไม่ได้ commit): Playwright login + addStyleTag ด้วย
# resolveThemeTokens(stoneTheme|neutralTheme) แล้ว screenshot + sharp pixel diff
```

หมายเหตุ: รอบแรกของ experiment ฉีด `theme.css` ของแพ็กเกจตามที่มี layer
(`@layer reset, astryx-base, astryx-theme`) → **ไม่เกิดผลเลย** เพราะ CSS ที่ไม่ครอบ layer
ใน `globals.css` ชนะทุก layer; ตัวเลขทั้งหมดข้างบนจึงมาจากการฉีด token แบบ unlayered
ซึ่งเป็นเพดานสูงสุดที่ theme หนึ่งจะทำได้
