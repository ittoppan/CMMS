#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import sys
# บังคับ UTF-8 สำหรับ stdout/stderr — กัน UnicodeEncodeError (cp1252) ตอนรันผ่าน hook/CI บน Windows
for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:
        pass
"""
CMMS-TPT — Design Guideline Audit
=================================
ตรวจทุกหน้าใน `frontend/app/**/page.tsx` ว่าตรงกับ
`docs/EN/DESIGN-GUIDELINE.md` หรือไม่ (eyebrow / emoji / gradient / hex hardcode / Andon)
และตรวจข้อ 8 (Skeleton size) เพิ่มบน `frontend/components/**/*.tsx` ด้วย เพราะ widget
ที่ใช้ร่วมกัน (เช่น `components/ui/table.tsx`) หลุดได้โดยไม่มีหน้าไหนเป็นคนรับผิด

ระดับผลลัพธ์:
  FAIL  — ผิด guideline อย่างชัดเจน (exit code 1)
  WARN  — ควรแก้ (debt) ไม่ทำให้ CI พัง (ยกเว้น --strict)

Checks:
  1. Gradient  (FAIL)  — flat design: ห้าม gradient block/พื้นหลังในหน้า
                        (ยกเว้น: ลายตาราง `transparent 1px`, hero navy ของ login)
  2. Banned hex (FAIL) — #0057A8 / #1E88E5 / #42A5F5 / #6ee7b7 (hex สมัย Phase gradient)
  3. Emoji ตกแต่ง (WARN) — ยกเว้นตัวที่ใช้งานจริง (ผลการกระทำ ✅❌✓✕, อันดับ 🥇🥈🥉,
                        ไอคอนเทมเพลต LINE, title/altText LINE, comment)
  4. Eyebrow (WARN) — ทุกหน้าควรมี `.cmms-eyebrow` (ยกเว้นหน้า standalone/มือถือ)
  5. Hex hardcode (WARN) — สี hex 6 หลักในหน้า ควรใช้ token var(--cmms-*)
  6. Andon (WARN) — สถานะควรใช้ `.cmms-status`/`AndonLamp` แทน Badge error/warning/success
  7. KPI (WARN) — การ์ด `.cmms-kpi-card` ควรมี `.cmms-kpi-value` (Barlow)
  8. Skeleton size class (FAIL) — `<Skeleton className="h-* w-*">` ต้องกินขนาดจาก
                        width/height/radius props ของ Astryx (เคสนี้หลุดมาแล้วรอบหนึ่ง
                        เพราะ indent ต่างจาก tag อื่น ทำให้ replace ข้ามไป)
                        สแกนทั้ง page.tsx และ frontend/components/**/*.tsx|jsx

Usage:
  python scripts/design-audit.py                 # เต็มระบบ, FAIL เท่านั้นที่ทำให้ exit 1
  python scripts/design-audit.py --strict        # WARN ทุกตัวกลายเป็น FAIL
  python scripts/design-audit.py --diff <ref>    # ตรวจเฉพาะไฟล์ที่เปลี่ยนเทียบ ref (CI gate)
  python scripts/design-audit.py --json          # output เป็น JSON
"""

import argparse
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------------------
# กฎ & ข้อยกเว้น
# ---------------------------------------------------------------------------

# หน้า standalone/มือถือ/เครื่องมือ ที่ไม่ต้องมี eyebrow (ตาม guideline §6.1)
EYEBROW_EXEMPT = {
    "frontend/app/login/page.tsx",
    "frontend/app/change-password/page.tsx",
    "frontend/app/register/page.tsx",
    "frontend/app/scan/page.tsx",
    "frontend/app/editor/page.tsx",
    "frontend/app/repair-request/page.tsx",
    "frontend/app/repair/request/page.tsx",
    # หน้าติดตามงานของฉัน — หน้า mobile/LIFF แบบ standalone (หัวเรื่องอยู่ใน hero
    # ของ components/MyRepairs.tsx ไม่มีหัวหน้าเพจแยก เหมือน /repair/request)
    "frontend/app/my-repairs/page.tsx",
    # หน้า public สำหรับติดตั้ง PWA (ไม่ต้องล็อกอิน) — มี eyebrow ในหน้าเองแล้ว
    # แต่คงไว้ในรายการเพื่อกันหน้า standalone ถูกบังคับให้เพิ่มหัวหน้าเพจในอนาคต
    "frontend/app/install/page.tsx",
    "frontend/app/page.tsx",
    # route alias → approval/page.tsx (มี header จริง)
    "frontend/app/(dashboard)/approval/center/page.tsx",
    # route alias → dashboard/my/page.tsx (มี header จริง)
    "frontend/app/(dashboard)/home/page.tsx",
    # LINE Flex editor — หน้าเครื่องมือเต็มจอ (ไม่มีหัวหน้าเพจ)
    "frontend/app/(dashboard)/editor/page.tsx",
    # Report Center — หน้าแยก 12 หมวดแบบผอม: hero/eyebrow ถูก render ภายใน
    # components/reports/report-page.tsx (ReportPage) เหมือนกันทุกหน้า
    "frontend/app/(dashboard)/reports/assets/page.tsx",
    "frontend/app/(dashboard)/reports/cost/page.tsx",
    "frontend/app/(dashboard)/reports/downtime/page.tsx",
    "frontend/app/(dashboard)/reports/inspections/page.tsx",
    "frontend/app/(dashboard)/reports/mttr-mtbf/page.tsx",
    "frontend/app/(dashboard)/reports/pm/page.tsx",
    "frontend/app/(dashboard)/reports/requests/page.tsx",
    "frontend/app/(dashboard)/reports/sla/page.tsx",
    "frontend/app/(dashboard)/reports/spare-parts/page.tsx",
    "frontend/app/(dashboard)/reports/technicians/page.tsx",
    "frontend/app/(dashboard)/reports/work-orders/page.tsx",
    # Andon TV board — จอแสดงผลเต็มจอสำหรับ Smart TV (ธีมมืด/กราฟิก/3D เฉพาะหน้า)
    "frontend/app/(dashboard)/andon-board/page.tsx",
}

# hex จากยุค Phase gradient (ห้ามใช้เด็ดขาด — FAIL)
BANNED_HEX = {"#0057A8", "#1E88E5", "#42A5F5", "#6EE7B7"}

# emoji ที่ใช้งานได้จริง (ข้อมูล/ฟังก์ชัน) — ไม่ออก WARN
EMOJI_ALLOW = {
    0x2705,  # ✅ ผลสำเร็จ
    0x274C,  # ❌ ผลผิดพลาด
    0x2713,  # ✓ คัดลอก/บันทึกแล้ว
    0x2715,  # ✕ ปุ่มปิด
    0x1F947, 0x1F948, 0x1F949,  # 🥇🥈🥉 อันดับช่าง
    0x2708,  # ✈ ช่องทางส่ง Telegram
    0x1F535,  # 🔵 ช่องทางส่ง LINE
    0x2709,  # ✉ ช่องทางส่ง Email
}

# บริบทที่อนุญาตให้มี emoji ได้ (ข้อมูลที่ส่งจริงไป LINE / comment)
EMOJI_ALLOW_CONTEXT = re.compile(
    r'("icon":|icon:|title:|altText:|template|chatHistory|lines\.push\(|line_tpl_|sample:|{/\*|^\s*\*|^\s*//)'
)

# gradient ที่ได้รับอนุญาต (ลายตาราง engineering grid / hero navy ของ login)
GRADIENT_ALLOW = re.compile(r"(transparent 1px|#0B1F4B|--tp-navy-dark)")

# หน้า/บริบทที่ hex เป็นข้อมูลจริง (editor = ธีม, qr-sheet = print CSS)
HEX_ALLOW_FILE = {
    # หน้า theme/design editor — hex เป็นค่าข้อมูลที่ผู้ใช้ปรับแต่งจริง
    "frontend/app/(dashboard)/editor/page.tsx",
    "frontend/app/(dashboard)/settings/design/page.tsx",
    # LINE Flex JSON + header_color config — hex ต้องเป็นค่าจริงที่ส่งให้ LINE API
    "frontend/app/(dashboard)/settings/notifications/page.tsx",
    # Andon TV board — จอแสดงผล Smart TV ใช้ธีมมืด/กราฟิก/3D เฉพาะหน้า
    "frontend/app/(dashboard)/andon-board/page.tsx",
}

# หน้าที่อนุญาต gradient เฉพาะกิจ (จอแสดงผลพิเศษ/ธีมเฉพาะ)
GRADIENT_ALLOW_FILE = {
    "frontend/app/(dashboard)/andon-board/page.tsx",
}

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

GRADIENT_RE = re.compile(r"bg-gradient-|linear-gradient\(|radial-gradient\(|var\(--cmms-gradient")
HEX_RE = re.compile(r"#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b")
EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]")
ANDON_BADGE_RE = re.compile(r'variant="(error|warning|success)"')

# Skeleton: ขนาด/มุมต้องมาจาก props ของ Astryx ไม่ใช่ Tailwind h-/w-/rounded-
SKELETON_TAG_RE = re.compile(r"<Skeleton\b[^>]*?/>", re.S)
SKELETON_CLASS_RE = re.compile(r'className="([^"]*)"')
SKELETON_SIZE_CLASS_RE = re.compile(r"[hw]-(\d+|full|px|\d+/\d+)")


def skeleton_size_issues(text):
    """คืน [(line, detail)] ของ <Skeleton> ที่ยังใช้ Tailwind h-/w- แทน width/height props."""
    found = []
    for m in SKELETON_TAG_RE.finditer(text):
        cm = SKELETON_CLASS_RE.search(m.group(0))
        if not cm:
            continue
        bad = [c for c in cm.group(1).split() if SKELETON_SIZE_CLASS_RE.fullmatch(c)]
        if bad:
            found.append((text.count("\n", 0, m.start()) + 1,
                          "%s → ใช้ width/height props" % " ".join(bad)))
    return found


def list_components(diff_ref=None):
    """คืนรายการ .tsx/.jsx ใน `frontend/components` (หรือเฉพาะที่เปลี่ยนเทียบ diff_ref)."""
    base = os.path.join(ROOT, "frontend", "components")
    all_comp = []
    for dirpath, _dirs, files in os.walk(base):
        if "node_modules" in dirpath or ".next" in dirpath:
            continue
        for fn in files:
            if fn.endswith((".tsx", ".jsx")):
                rel = os.path.relpath(os.path.join(dirpath, fn), ROOT).replace("\\", "/")
                all_comp.append(rel)
    if not diff_ref:
        return sorted(all_comp)

    try:
        out = subprocess.run(
            ["git", "diff", "--name-only", diff_ref, "--", "frontend/components"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        if out.returncode != 0:
            raise subprocess.CalledProcessError(out.returncode, out.args)
        changed = {l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()}
    except Exception:
        out = subprocess.run(
            ["git", "diff", "--name-only", "HEAD~1", "--", "frontend/components"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        changed = {l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()}
    return sorted(p for p in all_comp if p in changed)

def list_pages(diff_ref=None):
    """คืนรายการไฟล์ page.tsx ทั้งหมด (หรือเฉพาะที่เปลี่ยนเทียบ diff_ref)."""
    base = os.path.join(ROOT, "frontend", "app")
    all_pages = []
    for dirpath, _dirs, files in os.walk(base):
        if "node_modules" in dirpath or ".next" in dirpath:
            continue
        for fn in files:
            if fn == "page.tsx":
                rel = os.path.relpath(os.path.join(dirpath, fn), ROOT).replace("\\", "/")
                all_pages.append(rel)
    if not diff_ref:
        return sorted(all_pages)

    # diff เทียบ ref → เฉพาะไฟล์ที่เปลี่ยน
    try:
        out = subprocess.run(
            ["git", "diff", "--name-only", diff_ref, "--", "frontend/app"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        if out.returncode != 0:
            raise subprocess.CalledProcessError(out.returncode, out.args)
        changed = {l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()}
    except Exception:
        # ref ไม่ valid (เช่น push แรก) → เทียบกับ HEAD~1
        out = subprocess.run(
            ["git", "diff", "--name-only", "HEAD~1", "--", "frontend/app"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        changed = {l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()}
    return sorted(p for p in all_pages if p in changed)


def audit_file(rel):
    """ตรวจไฟล์เดียว → (issues, file_summary)."""
    path = os.path.join(ROOT, rel)
    with open(path, encoding="utf-8") as f:
        lines = f.read().splitlines()

    issues = []
    text = "\n".join(lines)

    # 1) Gradient (FAIL)
    if rel not in GRADIENT_ALLOW_FILE:
        for i, ln in enumerate(lines, 1):
            if GRADIENT_RE.search(ln) and not GRADIENT_ALLOW.search(ln):
                issues.append(("gradient", "FAIL", i, ln.strip()[:110]))

    # 2) Banned hex (FAIL)
    for i, ln in enumerate(lines, 1):
        for m in re.finditer(HEX_RE, ln):
            h = m.group(0).upper()
            if h in BANNED_HEX:
                issues.append(("banned-hex", "FAIL", i, ln.strip()[:110]))
                break

    # 3) Emoji (WARN)
    for i, ln in enumerate(lines, 1):
        for m in EMOJI_RE.finditer(ln):
            cp = ord(m.group())
            if cp in EMOJI_ALLOW:
                continue
            if EMOJI_ALLOW_CONTEXT.search(ln):
                continue
            issues.append(("emoji", "WARN", i, "U+%04X %s" % (cp, ln.strip()[:100])))

    # 4) Eyebrow (WARN)
    has_eyebrow = "cmms-eyebrow" in text
    if not has_eyebrow and rel not in EYEBROW_EXEMPT:
        issues.append(("eyebrow", "WARN", 0, "missing .cmms-eyebrow (หัวหน้าเพจ)"))

    # 5) Hex hardcode (WARN)
    if rel not in HEX_ALLOW_FILE:
        for i, ln in enumerate(lines, 1):
            # ช่วง var(--token, #fallback) — hex fallback ใน token ไม่ถือเป็น hardcode
            var_spans = [(m.start(), m.end()) for m in re.finditer(r"var\([^)]*\)", ln)]
            for m in re.finditer(HEX_RE, ln):
                h = m.group(0)
                if h.upper() in ("#FFFFFF",) or h.upper() in BANNED_HEX:
                    continue
                if any(s <= m.start() < e for s, e in var_spans):
                    continue
                # ข้าม hex ภายใน block <style> (print CSS เช่น qr-sheet)
                if "<style" in "\n".join(lines[max(0, i - 40):i]):
                    continue
                # ข้าม hex ที่เป็นตัวอย่างข้อความบอกผู้ใช้ (hint: "เช่น #0068B5")
                if re.search(r'hint: [\"\u201C].*#', ln):
                    continue
                issues.append(("hex", "WARN", i, "%s %s" % (h, ln.strip()[:100])))
                break  # 1 ต่อบรรทัดพอ

    # 6) Andon heuristic (WARN) — เฉพาะ Badge; <Alert> เป็น inline notice ที่มี variant เชิงความหมายของตัวเอง ไม่ใช่ไฟสถานะ
    # Alert ที่เขียนหลายบรรทัด (<Alert\n  variant="success") ต้องไม่ถูกนับเป็น Badge
    # (ก่อนหน้านี้กรองเฉพาะกรณีที่ <Alert อยู่บรรทัดเดียวกับ variant จึงได้ false positive)
    text_wo_alert = re.sub(r"<Alert\b[^>]*>", "<Alert>", text, flags=re.S)
    n_badges = len(ANDON_BADGE_RE.findall(text_wo_alert))
    if n_badges > 0 and "cmms-status" not in text and "AndonLamp" not in text:
        issues.append(("andon", "WARN", 0, "%d Badge error/warning/success → ควรใช้ไฟ Andon" % n_badges))

    # 7) KPI (WARN)
    if "cmms-kpi-card" in text and "cmms-kpi-value" not in text:
        issues.append(("kpi", "WARN", 0, "cmms-kpi-card ไม่มี .cmms-kpi-value (ตัวเลข Barlow)"))

    # 8) Skeleton size class (FAIL) — ขนาดต้องมาจาก props เท่านั้น
    #    เดิมใช้ className="mt-1 h-7 w-16" แล้วมีเคสหนึ่งรอดการ replace เพราะ indent ต่าง
    for line_no, detail in skeleton_size_issues(text):
        issues.append(("skeleton-size", "FAIL", line_no, detail))

    summary = {
        "eyebrow": has_eyebrow,
        "lines": len(lines),
        "emoji": sum(1 for i in issues if i[0] == "emoji"),
        "hex": sum(1 for i in issues if i[0] == "hex"),
        "gradient": sum(1 for i in issues if i[0] == "gradient"),
        "banned_hex": sum(1 for i in issues if i[0] == "banned-hex"),
        "andon": sum(1 for i in issues if i[0] == "andon"),
        "kpi": sum(1 for i in issues if i[0] == "kpi"),
        "skeleton_size": sum(1 for i in issues if i[0] == "skeleton-size"),
    }
    return issues, summary


# ---------------------------------------------------------------------------
# Check 8: Thai UI string containing ASCII "..." (ellipsis typo) — FAIL
# ---------------------------------------------------------------------------
# จับ "..." (3 จุด ASCII) ที่หลุดเข้าไปในสตริงภาษาไทยของ UI
# (เช่น "กำลังโหลด...") — ควรใช้ "…" (U+2026) แทน
# ตรวจเฉพาะ string literal (single/double/backtick) ที่มีอักขระไทย + "..."
# จึงไม่แตะ spread operator (...obj) และโค้ดอื่น
THAI_RE = re.compile(r"[\u0e00-\u0e7f]")
STR_LITERAL_RE = re.compile(r'''"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\\n]|\\.)*`''')


def list_changed_frontend(diff_ref):
    """คืนรายการไฟล์ frontend ที่เปลี่ยน (ทุก .ts/.tsx/.js/.jsx) เทียบ diff_ref."""
    try:
        out = subprocess.run(
            ["git", "diff", "--name-only", diff_ref, "--", "frontend"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        if out.returncode != 0:
            raise subprocess.CalledProcessError(out.returncode, out.args)
        changed = [l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()]
    except Exception:
        out = subprocess.run(
            ["git", "diff", "--name-only", "HEAD~1", "--", "frontend"],
            cwd=ROOT, capture_output=True, text=True, timeout=20,
        )
        changed = [l.strip().replace("\\", "/") for l in out.stdout.splitlines() if l.strip()]
    return [p for p in changed if p.endswith((".ts", ".tsx", ".js", ".jsx"))]


def ellipsis_issues_for_file(rel):
    """ตรวจไฟล์เดียว → list ของ (line, detail)."""
    path = os.path.join(ROOT, rel)
    if not os.path.isfile(path):
        return []
    with open(path, encoding="utf-8") as f:
        text = f.read()
    lines = text.splitlines()
    found = []
    for m in STR_LITERAL_RE.finditer(text):
        lit = m.group(0)
        if "..." not in lit:
            continue
        if not THAI_RE.search(lit):
            continue
        # ข้ามกรณีที่ "..." ทั้งหมดเป็น spread/rest (ตามด้วยตัวอักษร/{/()
        # เช่น ${...items} ใน template literal — ไม่ใช่ ellipsis ของข้อความ UI
        ellipsis_like = False
        for mm in re.finditer(r"\.\.\.", lit):
            after = lit[mm.end():mm.end()+1]
            if after and (after.isascii() and (after.isalnum() or after in "_{($")):
                continue
            # ถ้าตามด้วย space/tab แล้วตัวอักษร → อาจเป็น spread ในข้อความ? ถือเป็น ellipsis
            ellipsis_like = True
            break
        if not ellipsis_like:
            continue
        lineno = text[:m.start()].count("\n") + 1
        snippet = lit if len(lit) <= 80 else lit[:77] + "..."
        found.append((lineno, snippet))
    # de-dupe by line (หลาย literal ต่อบรรทัด)
    seen = set()
    out = []
    for lineno, snippet in found:
        if lineno in seen:
            continue
        seen.add(lineno)
        out.append((lineno, snippet))
    return out


def resolve_diff_ref(ref):
    """Resolve --diff ref to a concrete, up-to-date base.

    - None / "auto" → fetch origin/main แล้วใช้ origin/main (ล่าสุด)
    - ref ที่ไม่ valid → fallback origin/main แล้ว HEAD~1
    """
    if not ref or ref == "auto":
        try:
            subprocess.run(["git", "fetch", "--quiet", "origin", "main"], cwd=ROOT, timeout=20)
        except Exception:
            pass
        if subprocess.run(["git", "rev-parse", "--verify", "origin/main"], cwd=ROOT, capture_output=True).returncode == 0:
            return "origin/main"
        return "HEAD~1"
    # validate given ref
    if subprocess.run(["git", "rev-parse", "--verify", ref], cwd=ROOT, capture_output=True).returncode != 0:
        try:
            subprocess.run(["git", "fetch", "--quiet", "origin", "main"], cwd=ROOT, timeout=20)
        except Exception:
            pass
        if subprocess.run(["git", "rev-parse", "--verify", "origin/main"], cwd=ROOT, capture_output=True).returncode == 0:
            return "origin/main"
        return "HEAD~1"
    return ref


def main():
    ap = argparse.ArgumentParser(description="CMMS-TPT design-guideline audit")
    ap.add_argument("--strict", action="store_true", help="WARN ทุกตัว = FAIL (ใช้ gate งานใหม่)")
    ap.add_argument("--diff", nargs="?", const="auto", metavar="REF", help="ตรวจเฉพาะไฟล์ที่เปลี่ยนเทียบ REF (เช่น origin/main); ถ้าไม่ระบุ = origin/main ล่าสุด")
    ap.add_argument("--json", action="store_true", help="output เป็น JSON")
    args = ap.parse_args()

    diff_ref = resolve_diff_ref(args.diff) if args.diff else None
    args.diff = diff_ref
    pages = list_pages(diff_ref)
    components = list_components(diff_ref)
    all_issues = {}
    summaries = {}

    for rel in pages:
        issues, summary = audit_file(rel)
        all_issues[rel] = issues
        summaries[rel] = summary

    # Check 8 ต่อ shared widgets (`frontend/components/**`) — กัน component ที่ใช้ร่วมกัน
    # เช่น components/ui/table.tsx ถอยกลับไปใช้ h-/w- บน Skeleton โดยไม่มีใครเห็น
    for rel in components:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            text = f.read()
        iss = [("skeleton-size", "FAIL", ln, detail)
               for (ln, detail) in skeleton_size_issues(text)]
        if not iss:
            continue
        all_issues[rel] = iss
        summaries[rel] = {"eyebrow": True, "lines": text.count("\n") + 1, "emoji": 0, "hex": 0,
                          "gradient": 0, "banned_hex": 0, "andon": 0, "kpi": 0,
                          "skeleton_size": len(iss)}

    # Check 8: Thai UI string containing ASCII "..." (regression gate, diff mode only)
    if diff_ref:
        for rel in list_changed_frontend(args.diff):
            res = ellipsis_issues_for_file(rel)
            if not res:
                continue
            iss = [("thai-ellipsis", "FAIL", ln,
                    "สตริงภาษาไทยมี \"...\" (3 จุด) — ใช้ \"…\" (U+2026) แทน: %s" % snip)
                   for (ln, snip) in res]
            all_issues.setdefault(rel, []).extend(iss)
            summaries.setdefault(rel, {"eyebrow": True, "lines": 0, "emoji": 0, "hex": 0,
                                      "gradient": 0, "banned_hex": 0, "andon": 0, "kpi": 0})

    n_fail = sum(1 for iss in all_issues.values() for (_k, lv, _i, _t) in iss if lv == "FAIL")
    n_warn = sum(1 for iss in all_issues.values() for (_k, lv, _i, _t) in iss if lv == "WARN")
    fail_also = n_fail + (n_warn if args.strict else 0)
    status = "FAIL" if fail_also else "PASS"

    if args.json:
        print(json.dumps({
            "status": status,
            "strict": args.strict,
            "diff": args.diff,
            "pages": len(pages),
            "components": len(components),
            "fail": n_fail,
            "warn": n_warn,
            "files": {k: [{"rule": r, "level": l, "line": i, "detail": t} for (r, l, i, t) in v]
                      for k, v in all_issues.items() if v},
        }, ensure_ascii=False, indent=2))
        sys.exit(0 if status == "PASS" else 1)

    print("=" * 78)
    print("CMMS-TPT Design Guideline Audit  (docs/EN/DESIGN-GUIDELINE.md)")
    print("=" * 78)
    print("pages scanned: %d    components scanned: %d%s" % (
        len(pages), len(components), "  (diff vs %s)" % args.diff if args.diff else ""))
    print("FAIL: %d   WARN: %d%s" % (n_fail, n_warn, "   [STRICT: WARN=fail]" if args.strict else ""))
    print("-" * 78)

    for rel in sorted(all_issues):
        iss = all_issues[rel]
        if not iss:
            continue
        s = summaries[rel]
        flag = "✗" if any(lv == "FAIL" for (_k, lv, _i, _t) in iss) else "·"
        print("\n%s %s  (eyebrow:%s emoji:%d hex:%d grad:%d andon:%d kpi:%d)" % (
            flag, rel, "✓" if s["eyebrow"] else "—",
            s["emoji"], s["hex"], s["gradient"], s["andon"], s["kpi"]))
        for rule, lv, i, detail in iss:
            print("   [%s] %-11s L%s  %s" % (lv, rule, i or "-", detail))

    print("-" * 78)
    print("RESULT: %s%s" % (status, "  (ลบ WARN ทั้งหมดให้เหลือ 0 เพื่อผ่าน --strict)" if status == "PASS" else ""))
    sys.exit(0 if status == "PASS" else 1)


if __name__ == "__main__":
    main()
