"use client";

import { ModuleGuide } from "@/components/dashboard/module-guide";
import { usePageHero } from "@/lib/i18n";
import { useState, useEffect, useMemo, type ComponentType } from "react";
import { VStack, HStack, PageHeader } from "@/components/layout";
import { Card } from "@astryxdesign/core/Card";
import { Spinner } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2 as CheckCircleIcon,
  ShieldCheck as ShieldCheckIcon,
  House as HomeIcon,
  ClipboardCheck as ClipboardDocumentCheckIcon,
  Wrench as WrenchScrewdriverIcon,
  Map as MapIcon,
  ClipboardList as ClipboardDocumentListIcon,
  CalendarDays as CalendarDaysIcon,
  Building2 as BuildingOffice2Icon,
  Search as MagnifyingGlassIcon,
  ChartNoAxesColumn as ChartBarIcon,
  BellRing as BellAlertIcon,
  Table as TableCellsIcon,
  FileDown as DocumentArrowDownIcon,
  Settings as Cog6ToothIcon,
  Scan,
  UserCheck,
  LayoutGrid,
  History,
  Gauge,
  Package,
  CheckSquare,
  Users,
  User,
  FileText,
} from "lucide-react";

interface MenuItem {
  key: string;
  href: string;
  label: string;
  section: string;
}

interface RoleItem {
  id: number;
  name: string;
  description: string;
}

interface BnKeyItem {
  key: string;
  label: string;
}

// สีแถวบทบาท (ตามสี badge sidebar เดิม)
const ROLE_COLOR: Record<string, { bg: string; fg: string }> = {
  Admin: { bg: "var(--cmms-danger-light)", fg: "var(--cmms-danger)" },
  Manager: { bg: "var(--cmms-warning-light)", fg: "var(--cmms-warning)" },
  Technician: { bg: "var(--cmms-primary-light)", fg: "var(--cmms-primary)" },
  Operator: { bg: "var(--cmms-success-light)", fg: "var(--cmms-success)" },
  Viewer: { bg: "var(--cmms-bg-muted)", fg: "var(--cmms-text-secondary)" },
};

// ไอคอนพรีวิวปุ่มล่าง (ตัวเดียวกับ layout.tsx — สำหรับวาดภาพบนหน้าจอมือถือจำลอง)
const BN_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  dashboard: HomeIcon,
  scan: Scan,
  "repair/my_tasks": ClipboardDocumentCheckIcon,
  "repair/request": WrenchScrewdriverIcon,
  "repair/assign": UserCheck,
  repair: WrenchScrewdriverIcon,
  "repair/tracking": MapIcon,
  "repair/kanban": LayoutGrid,
  "repair/history": History,
  "pm_am/checksheet": ClipboardDocumentListIcon,
  "pm_am/calendar": CalendarDaysIcon,
  pm_am: CalendarDaysIcon,
  asset_registry: BuildingOffice2Icon,
  "qr-sheet": MagnifyingGlassIcon,
  notifications: BellAlertIcon,
  analytics: ChartBarIcon,
  "analytics/kpi": Gauge,
  reports: FileText,
  "reports/export_excel": TableCellsIcon,
  "reports/monthly_pdf": DocumentArrowDownIcon,
  spare_parts: Package,
  approval: CheckSquare,
  users: Users,
  profile: User,
  settings: Cog6ToothIcon,
};

const MAX_BN = 5; // ปุ่มล่างสูงสุดที่แนะนำ (flex:1 ต่อปุ่ม เหมือนแอปจริง)

export default function MenuPermissionsPage() {
  const hero = usePageHero("settings/menus");

  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [perms, setPerms] = useState<Record<number, Record<string, number>>>({});
  const [bottomNav, setBottomNav] = useState<Record<number, string[]>>({}); // role_id => [menu_key]
  const [bnKeys, setBnKeys] = useState<BnKeyItem[]>([]); // pool ปุ่มที่เลือกได้
  const [previewRoleId, setPreviewRoleId] = useState<number | null>(null); // บทบาทที่พรีวิวบนมือถือ
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/menu_permissions.php");
      const json = await res.json();
      setMenus(json.menus || []);
      setRoles(json.roles || []);
      setPerms(json.permissions || {});
      setBottomNav(json.bottom_nav || {});
      setBnKeys(json.bottom_nav_keys || []);
      setPreviewRoleId((prev) => prev ?? json.roles?.[0]?.id ?? null);
    } catch (e) {
      console.error(e);
      setError("ไม่สามารถโหลดข้อมูลสิทธิ์เมนูได้");
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const sections = useMemo(() => {
    const order = [
      "1 ภาพรวม",
      "2 งานซ่อม",
      "3 PM & ตรวจเช็ค",
      "4 เครื่องจักร",
      "5 คลังอะไหล่",
      "6 ความปลอดภัย",
      "7 รายงาน & วิเคราะห์",
      "8 ความน่าเชื่อถือ & RCA",
      "9 สอบเทียบ",
      "10 กำลังคน & ผู้รับเหมา",
      "11 เอกสาร & ความรู้",
      "12 ระบบ & ตั้งค่า",
    ];
    const present = Array.from(new Set(menus.map((m) => m.section)));
    const ordered = order.filter((s) => present.includes(s));
    const extra = present.filter((s) => !ordered.includes(s));
    return [...ordered, ...extra];
  }, [menus]);

  const toggle = (roleId: number, menuKey: string) => {
    setPerms((prev) => {
      const nextRole = { ...(prev[roleId] || {}) };
      nextRole[menuKey] = nextRole[menuKey] === 1 ? 0 : 1;
      return { ...prev, [roleId]: nextRole };
    });
  };

  const toggleRoleAll = (roleId: number, granted: boolean) => {
    setPerms((prev) => {
      const nextRole: Record<string, number> = {};
      menus.forEach((m) => { nextRole[m.key] = granted ? 1 : 0; });
      return { ...prev, [roleId]: nextRole };
    });
  };

  const toggleSectionAll = (roleId: number, section: string, granted: boolean) => {
    setPerms((prev) => {
      const nextRole = { ...(prev[roleId] || {}) };
      menus.filter((m) => m.section === section).forEach((m) => { nextRole[m.key] = granted ? 1 : 0; });
      return { ...prev, [roleId]: nextRole };
    });
  };

  const sectionChangeCount = (roleId: number, section: string, granted: boolean): number => {
    const target = granted ? 1 : 0;
    return menus
      .filter((m) => m.section === section)
      .filter((m) => (perms[roleId]?.[m.key] ?? 0) !== target)
      .length;
  };

  // ═══════════ ปุ่มล่าง: เพิ่ม / ลบ / เลื่อน ═══════════
  const bnLabelOf = (key: string): string => bnKeys.find((b) => b.key === key)?.label || key;

  const bnAdd = (roleId: number, key: string) => {
    setBottomNav((prev) => ({ ...prev, [roleId]: [...(prev[roleId] || []), key] }));
  };
  const bnRemove = (roleId: number, idx: number) => {
    setBottomNav((prev) => ({ ...prev, [roleId]: (prev[roleId] || []).filter((_, i) => i !== idx) }));
  };
  const bnMove = (roleId: number, idx: number, dir: number) => {
    setBottomNav((prev) => {
      const arr = [...(prev[roleId] || [])];
      const j = idx + dir;
      if (j < 0 || j >= arr.length) return prev;
      [arr[idx], arr[j]] = [arr[j], arr[idx]];
      return { ...prev, [roleId]: arr };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveMsg("");
    try {
      for (const role of roles) {
        if (!perms[role.id]) continue;
        const res = await fetch("/api/v1/menu_permissions.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role_id: role.id,
            grants: perms[role.id],
            bottom_nav: bottomNav[role.id] || [],
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || `บันทึกบทบาท ${role.name} ไม่สำเร็จ`);
        }
      }
      setSaveMsg("บันทึกสิทธิ์เมนูและปุ่มล่างทั้งหมดสำเร็จ — ผู้ใช้ที่เปิดแอปใหม่จะเห็นผลทันที");
      setTimeout(() => setSaveMsg(""), 6000);
    } catch (e: any) {
      console.error(e);
      setError(e.message || "บันทึกไม่สำเร็จ");
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-3" style={{ padding: 60 }}>
        <Spinner size={20} />
        <p className="text-sm text-muted-foreground">กำลังโหลดสิทธิ์เมนู…</p>
      </div>
    );
  }

  // ═══════════ ข้อมูลสำหรับพรีวิวโทรศัพท์ฝั่งขวา ═══════════
  const previewRole = roles.find((r) => r.id === previewRoleId) || roles[0];
  const previewKeys = previewRole ? bottomNav[previewRole.id] || [] : [];
  const previewItems = previewKeys.map((k, i) => ({
    key: k,
    label: bnLabelOf(k),
    icon: BN_ICONS[k],
    hidden: (previewRole ? perms[previewRole.id]?.[k] ?? 1 : 1) === 0,
    active: i === 0,
  }));
  const previewColor = previewRole
    ? (ROLE_COLOR[previewRole.name] || { fg: "var(--cmms-text-secondary)", bg: "var(--cmms-bg-muted)" })
    : { fg: "var(--cmms-text-secondary)", bg: "var(--cmms-bg-muted)" };

  return (
    <>
      <PageHeader eyebrow={<p className="cmms-eyebrow">MENU SETTINGS · CMMS-TOPPAN</p>}
      breadcrumbs={[{ label: "หน้าแรก", href: "/dashboard" }, { label: "ตั้งค่า", href: "/settings" }, { label: "สิทธิ์เมนูตามบทบาท" }]}
      title="สิทธิ์เมนูและปุ่มล่างตามบทบาท (PWA)"
      description="เลือกว่าแต่ละบทบาทเห็นเมนูใดในแอป และปุ่มล่างมือถือแบบไหน — พรีวิวทางขวาจะอัปเดตสดทุกครั้งที่แก้"
      actions={[
        <>
          <span className="cmms-andon-chip" style={{ background: "var(--cmms-primary-light)", color: "var(--cmms-primary-hover)" }}>
            {menus.length} เมนู × {roles.length} บทบาท
          </span>
          <Button variant="secondary" onClick={() => (window.location.href = "/settings/permission-diff")}>
            ตรวจ drift สิทธิ์
          </Button>
          <Button disabled={saving} onClick={handleSave}>
            {saving ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
          </Button>
        </>
      ]} />
      <div className="space-y-6">

      <ModuleGuide
        name="จัดการเมนู (Menu Settings)"
        summary="ปรับโครงสร้าง/การแสดงผลเมนูตามการตั้งค่าที่ระบบรองรับ (เช่น เรียงลำดับ/ซ่อนแสดงตามกลุ่ม) เพื่อให้สอดคล้องกับบทบาทการใช้งาน"
        steps={["ตรวจสอบโครงสร้างเมนูปัจจุบัน","แก้ไขการตั้งค่าเมนูตามความเหมาะสม และบันทึก","ทดสอบด้วยบัญชีผู้ใช้ที่มีสิทธิ์ต่างกันเพื่อยืนยันผลการแสดงเมนู"]}
        source="อ่าน/บันทึกผ่าน API/การตั้งค่าที่หน้านี้เรียกใช้"
        note="การซ่อนเมนูไม่เท่ากับการปิดสิทธิ์ API — สิทธิ์จริงยังควรควบคุมที่ฝั่งเซิร์ฟเวอร์/บทบาท"
        related={[{"href":"/roles","label":"บทบาทและสิทธิ์"},{"href":"/settings","label":"ตั้งค่าระบบ"}]}
      />
      <VStack gap={6}>
      <style>{`
        /* minmax(0, …) สำคัญ: 1fr เปล่าใช้ min-content เป็นพื้น ทำให้ตารางสิทธิ์
           (กว้างขั้นต่ำ 200px + 64px × จำนวนบทบาท) ดันคอลัมน์ให้กว้างเกินจอ */
        .bn-config-grid { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 24px; align-items: start; }
        .bn-preview-sticky { position: sticky; top: 16px; }
        @media (max-width: 1200px) {
          .bn-config-grid { grid-template-columns: minmax(0, 1fr); }
          .bn-preview-sticky { position: static; }
        }
        /* ปุ่ม ▲▼✕ ใช้ได้จริงบนจอสัมผัส: พื้นที่กดอย่างน้อย 28×28 (เดิม 15×12) */
        .bn-chip-btn {
          border: none; background: transparent; cursor: pointer;
          min-width: 40px; min-height: 40px; padding: 0 6px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 0.875rem; line-height: 1; color: var(--cmms-text-muted); border-radius: 6px;
        }
        .bn-chip-btn:disabled { opacity: 0.35; cursor: not-allowed; }
        .bn-chip-btn:hover { color: var(--cmms-primary); background: var(--cmms-primary-light); }
        .bn-chip-btn.danger:hover { color: #dc2626; background: #fee2e2; }
      `}</style>

      {error && <Alert variant="danger" title="Error" description={error} />}

      {saveMsg && (
        <Alert variant="success" title="สำเร็จ" description={saveMsg} />
      )}

      <div className="bn-config-grid">
        {/* ═══════════ คอลัมน์ซ้าย: ตารางสิทธิ์ + ตั้งค่าปุ่มล่าง ═══════════ */}
        <VStack gap={6}>
          <Card padding={0}>
            <div className="space-y-5 p-4">
              {/* หัวตารางบทบาท */}
              <div style={{ overflowX: "auto" }}>
                <div style={{
                  display: "grid",
                  gridTemplateColumns: `minmax(200px, 2fr) repeat(${roles.length}, minmax(64px, 1fr))`,
                  gap: 4,
                  alignItems: "center",
                  padding: "4px 0",
                  borderBottom: "2px solid var(--cmms-border)",
                }}>
                  <div style={{ fontWeight: 700, fontSize: "0.85rem", color: "var(--cmms-text-muted)", padding: "6px 4px" }}>
                    หมวดเมนู
                  </div>
                  {roles.map((r) => (
                    <div key={r.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: 4 }} title={r.description || ""}>
                      <span
                        style={{
                          fontSize: "0.75rem",
                          fontWeight: 700,
                          padding: "3px 10px",
                          borderRadius: 999,
                          whiteSpace: "nowrap",
                          background: (ROLE_COLOR[r.name] || { bg: "var(--cmms-bg-muted)", fg: "var(--cmms-text-secondary)" }).bg,
                          color: (ROLE_COLOR[r.name] || { fg: "var(--cmms-text-secondary)" }).fg,
                        }}
                      >
                        {r.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleRoleAll(r.id, true)}
                        title="เปิดทุกเมนู"
                        style={{
                          border: "none", background: "transparent", cursor: "pointer",
                          fontSize: "0.75rem", color: "var(--cmms-primary)", textDecoration: "underline",
                          padding: "6px 4px", minHeight: 28, lineHeight: 1.2,
                        }}
                      >
                        เลือกทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleRoleAll(r.id, false)}
                        title="ปิดทุกเมนู"
                        style={{
                          border: "none", background: "transparent", cursor: "pointer",
                          fontSize: "0.75rem", color: "var(--cmms-text-muted)", textDecoration: "underline",
                          padding: "6px 4px", minHeight: 28, lineHeight: 1.2,
                        }}
                      >
                        ปิดทั้งหมด
                      </button>
                    </div>
                  ))}
                </div>

                {/* แถวเมนูเรียงตามหมวด */}
                {sections.map((section) => (
                  <div key={section}>
                    <div style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      fontWeight: 700, fontSize: "0.8rem",
                      color: "var(--cmms-primary)", margin: "14px 0 4px", padding: "6px 8px",
                      background: "var(--cmms-primary-light)", borderRadius: "var(--cmms-radius)",
                    }}>
                      <span style={{ display: "flex", alignItems: "center" }}>
                        <ShieldCheckIcon width={14} height={14} style={{ marginRight: 6 }} />
                        {section}
                      </span>
                      <span style={{ display: "flex", gap: 4 }}>
                        {roles.map((r) => {
                          const cnt = sectionChangeCount(r.id, section, true);
                          const clearCnt = sectionChangeCount(r.id, section, false);
                          return (
                            <span key={r.id} style={{ display: "inline-flex", gap: 2 }}>
                              <button
                                type="button"
                                disabled={cnt === 0}
                                onClick={() => toggleSectionAll(r.id, section, true)}
                                title={`${r.name}: ติ๊กทั้งกลุ่ม ${section} (${cnt} รายการที่จะเปลี่ยน)`}
                                style={{
                                  border: "1px solid var(--cmms-border)", background: "var(--cmms-bg-card)",
                                  borderRadius: 4, cursor: cnt === 0 ? "default" : "pointer",
                                  fontSize: "0.68rem", padding: "2px 6px", opacity: cnt === 0 ? 0.5 : 1,
                                }}
                              >
                                {r.name} ✓{cnt > 0 ? `(${cnt})` : ""}
                              </button>
                              <button
                                type="button"
                                disabled={clearCnt === 0}
                                onClick={() => toggleSectionAll(r.id, section, false)}
                                title={`${r.name}: ล้างทั้งกลุ่ม ${section} (${clearCnt} รายการที่จะเปลี่ยน)`}
                                style={{
                                  border: "1px solid var(--cmms-border)", background: "var(--cmms-bg-card)",
                                  borderRadius: 4, cursor: clearCnt === 0 ? "default" : "pointer",
                                  fontSize: "0.68rem", padding: "2px 6px", opacity: clearCnt === 0 ? 0.5 : 1,
                                }}
                              >
                                {r.name} ✕{clearCnt > 0 ? `(${clearCnt})` : ""}
                              </button>
                            </span>
                          );
                        })}
                      </span>
                    </div>
                    {menus
                      .filter((m) => m.section === section)
                      .map((m) => (
                        <div key={m.key} style={{
                          display: "grid",
                          gridTemplateColumns: `minmax(200px, 2fr) repeat(${roles.length}, minmax(64px, 1fr))`,
                          gap: 4,
                          alignItems: "center",
                          padding: "2px 0",
                          borderBottom: "1px solid var(--cmms-border)",
                        }}>
                          {/* ชื่อเมนูติดซ้าย (sticky) — เลื่อนแนวนอนดูบทบาทอื่นแล้วยังรู้ว่ากำลังตั้งสิทธิ์เมนูไหน */}
                          <div title={m.href} style={{
                            display: "flex", flexDirection: "column", gap: 1, padding: "2px 4px", minWidth: 0,
                            position: "sticky", left: 0, zIndex: 1, background: "var(--cmms-bg-card, #fff)",
                          }}>
                            <span style={{
                              fontSize: "0.84rem", fontWeight: 600, color: "var(--cmms-text-primary)",
                              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                            }}>{m.label}</span>
                            <span style={{ fontSize: "0.75rem", color: "var(--cmms-text-muted)", fontFamily: "'Sarabun', sans-serif" }}>{m.href}</span>
                          </div>
                          {roles.map((r) => (
                            <label
                              key={r.id}
                              style={{
                                display: "flex", justifyContent: "center", alignItems: "center",
                                minHeight: 44, minWidth: 44, padding: 4, margin: 0, cursor: "pointer",
                              }}
                              title={`${r.name} · ${m.label}`}
                            >
                              <input
                                type="checkbox"
                                style={{ width: 20, height: 20, cursor: "pointer", accentColor: "var(--cmms-primary, #4F46E5)", borderRadius: 4 }}
                                checked={(perms[r.id]?.[m.key] ?? 1) === 1}
                                onChange={() => toggle(r.id, m.key)}
                                aria-label={`${r.name}: ${m.label}`}
                              />
                            </label>
                          ))}
                        </div>
                      ))}
                  </div>
                ))}
              </div>

              <HStack hAlign="end">
                <Button
                  disabled={saving}
                  onClick={handleSave}
                >
                  {saving ? "กำลังบันทึก…" : "บันทึกสิทธิ์เมนูทั้งหมด"}
                </Button>
              </HStack>
            </div>
          </Card>

          {/* ═══════════ ตั้งค่าปุ่มล่างมือถือต่อบทบาท ═══════════ */}
          <Card padding={0}>
            <div className="space-y-4 p-4">
              <VStack gap={1}>
                <h3 className="text-base font-semibold">ปุ่มล่างมือถือ (Bottom Nav)</h3>
                <p className="text-sm text-muted-foreground">
                  เลือกปุ่มที่ผู้ใช้ของบทบาทนั้นเห็นที่แถบด้านล่างสุดของแอปมือถือ — กดการ์ดบทบาทเพื่อดูพรีวิวฝั่งขวา (สามารถเพิ่มปุ่ม “สแกน” เป็นปุ่มลัดตรงกลางสำหรับสแกนบาร์โค้ดเพื่อทำ PM หรือแจ้งซ่อม)
                  {" "}ปุ่มที่เมนูถูกปิดสิทธิ์ (ติ๊กออกด้านบน) จะขึ้นเป็นปุ่มจางในพรีวิว และไม่แสดงบนมือถือจริง
                </p>
              </VStack>

              {roles.map((r) => {
                const rc = ROLE_COLOR[r.name] || { bg: "var(--cmms-bg-muted)", fg: "var(--cmms-text-secondary)" };
                const list = bottomNav[r.id] || [];
                const isPreview = previewRoleId === r.id;
                const available = bnKeys.filter((b) => !list.includes(b.key));
                const hiddenCount = list.filter((k) => (perms[r.id]?.[k] ?? 1) === 0).length;
                return (
                  <div
                    key={r.id}
                    onClick={(e) => {
                      // ชิป/ปุ่มย่อยที่ทำเครื่องหมาย data-card-ignore จัดการคลิกเอง ไม่เปลี่ยนพรีวิว
                      if ((e.target as HTMLElement).closest("[data-card-ignore]")) return;
                      setPreviewRoleId(r.id);
                    }}
                    style={{
                      border: isPreview ? `2px solid ${rc.fg}` : "1px solid var(--cmms-border)",
                      borderRadius: 12,
                      padding: "12px 14px",
                      cursor: "pointer",
                      background: isPreview ? rc.bg : "var(--cmms-bg-wash, #f8fafc)",
                      transition: "border-color .15s ease, background-color .15s ease",
                    }}
                  >
                    <HStack hAlign="between" vAlign="center">
                      <HStack gap={3} vAlign="center">
                        {/* ตัวรับ focus จริงสำหรับคีย์บอร์ด (การ์ดทั้งใบคลิกได้เฉพาะเมาส์ เพราะมีปุ่ม chips ซ้อนอยู่) */}
                        <button
                          type="button"
                          aria-pressed={isPreview}
                          title={isPreview ? "กำลังพรีวิวบทบาทนี้" : `พรีวิวบทบาท ${r.name}`}
                          onClick={(e) => { e.stopPropagation(); setPreviewRoleId(r.id); }}
                          className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
                          style={{
                            fontSize: "0.75rem", fontWeight: 700, padding: "3px 10px", borderRadius: 999,
                            background: rc.bg, color: rc.fg, border: "none", fontFamily: "inherit",
                          }}
                        >
                          {r.name}
                        </button>
                        <span
                          className="cmms-andon-chip"
                          style={list.length > MAX_BN
                            ? { background: "var(--cmms-warning-light)", color: "var(--cmms-warning-dark)" }
                            : { background: "var(--cmms-bg-muted)", color: "var(--cmms-text-secondary)" }}
                        >
                          {list.length} ปุ่ม
                        </span>
                        {hiddenCount > 0 && (
                          <span className="cmms-status warn"><span className="cmms-status-dot" />{hiddenCount} ปุ่มถูกปิดสิทธิ์</span>
                        )}
                      </HStack>
                      <p className="text-sm text-muted-foreground">
                        {isPreview ? "กำลังพรีวิว" : "กดเพื่อพรีวิว"}
                      </p>
                    </HStack>

                    {/* แถวปุ่มที่เลือกไว้ */}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                      {list.map((k, i) => {
                        const hidden = (perms[r.id]?.[k] ?? 1) === 0;
                        return (
                          <div
                            key={k}
                            title={hidden ? "เมนูนี้ถูกปิดสิทธิ์ → จะไม่แสดงบนมือถือจริง" : bnLabelOf(k)}
                            style={{
                              display: "flex", alignItems: "center", gap: 6,
                              border: hidden ? "1px dashed var(--cmms-warning)" : "1px solid var(--cmms-border)",
                              background: "#fff", borderRadius: 999,
                              padding: "5px 8px 5px 10px",
                              opacity: hidden ? 0.75 : 1,
                            }}
                          >
                            <span style={{ fontSize: "0.75rem", fontWeight: 700, color: rc.fg, minWidth: 14 }}>
                              {i + 1}
                            </span>
                            <span style={{ fontSize: "0.78rem", fontWeight: 600, whiteSpace: "nowrap", color: "var(--cmms-text-primary)" }}>
                              {bnLabelOf(k)}
                            </span>
                            {hidden && <span style={{ fontSize: "0.75rem", color: "var(--cmms-warning-dark)", fontWeight: 700 }}>ปิดสิทธิ์</span>}
                            <div data-card-ignore style={{ display: "flex", gap: 1, marginLeft: 2 }}>
                              <button type="button" className="bn-chip-btn" disabled={i === 0} onClick={() => bnMove(r.id, i, -1)} title="เลื่อนซ้าย (ก่อนหน้า)" aria-label={`เลื่อนซ้าย (ก่อนหน้า): ${bnLabelOf(k)} — บทบาท ${r.name}`}>▲</button>
                              <button type="button" className="bn-chip-btn" disabled={i === list.length - 1} onClick={() => bnMove(r.id, i, 1)} title="เลื่อนขวา (ถัดไป)" aria-label={`เลื่อนขวา (ถัดไป): ${bnLabelOf(k)} — บทบาท ${r.name}`}>▼</button>
                              <button type="button" className="bn-chip-btn danger" onClick={() => bnRemove(r.id, i)} title="ลบปุ่ม" aria-label={`ลบปุ่ม: ${bnLabelOf(k)} — บทบาท ${r.name}`}>✕</button>
                            </div>
                          </div>
                        );
                      })}
                      {list.length === 0 && (
                        <p className="px-0 py-1 text-sm text-muted-foreground">
                          ยังไม่มีปุ่มที่ตั้งเอง — จะใช้ค่าเริ่มต้นของบทบาท
                        </p>
                      )}
                    </div>

                    {/* เพิ่มปุ่ม */}
                    {available.length > 0 ? (
                      <div data-card-ignore style={{ marginTop: 10 }}>
                        <select
                          value=""
                          onChange={(e) => { if (e.target.value) bnAdd(r.id, e.target.value); }}
                          style={{
                            fontSize: "0.78rem", padding: "5px 10px", borderRadius: 8,
                            border: "1px solid var(--cmms-border)", background: "#fff",
                            color: "var(--cmms-text-primary)", cursor: "pointer", maxWidth: "100%",
                          }}
                          aria-label={`เพิ่มปุ่มให้บทบาท ${r.name}`}
                        >
                          <option value="">＋ เพิ่มปุ่ม…</option>
                          {available.map((b) => (
                            <option key={b.key} value={b.key}>{b.label} ({b.key})</option>
                          ))}
                        </select>
                        {list.length >= MAX_BN && (
                          <p className="mt-1.5 text-sm text-muted-foreground">
                            แนะนำไม่เกิน {MAX_BN} ปุ่ม — ถ้าเกิน ปุ่มจะเล็กลง (flex:1)
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2.5 text-sm text-muted-foreground">
                        เลือกครบทุกปุ่มแล้ว
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </VStack>

        {/* ═══════════ คอลัมน์ขวา: พรีวิวโทรศัพท์ (สดทุกครั้งที่แก้) ═══════════ */}
        <div className="bn-preview-sticky">
          <Card padding={0}>
            <div className="space-y-4 p-4">
              <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
                <VStack gap={0}>
                  <h3 className="text-sm font-semibold">พรีวิวมือถือ</h3>
                  <p className="text-sm text-muted-foreground">เห็นผลสดขณะแก้ไข</p>
                </VStack>
                <select
                  value={previewRole?.id ?? ""}
                  onChange={(e) => setPreviewRoleId(Number(e.target.value))}
                  style={{
                    fontSize: "0.78rem", padding: "5px 10px", borderRadius: 8,
                    border: "1px solid var(--cmms-border)", background: "#fff", cursor: "pointer",
                  }}
                  aria-label="เลือกบทบาทสำหรับพรีวิว"
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </HStack>

              {/* กรอบโทรศัพท์ */}
              <div style={{ background: "var(--cmms-text-primary)", borderRadius: 34, padding: 10, boxShadow: "0 20px 40px -12px rgba(15,23,42,.35)", width: 264, margin: "0 auto" }}>
                <div style={{
                  background: "#fff", borderRadius: 24, overflow: "hidden",
                  display: "flex", flexDirection: "column", minHeight: 480,
                }}>
                  {/* status bar */}
                  <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 16px 4px", fontSize: 12, fontWeight: 700, color: "var(--cmms-text-secondary)" }}>
                    <span>9:41</span>
                  </div>
                  {/* app header */}
                  <div style={{ background: previewColor.fg, padding: "9px 12px", display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{
                      width: 16, height: 16, borderRadius: 6, background: "#fff", display: "inline-flex",
                      alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: previewColor.fg,
                    }}>C</span>
                    <span style={{ color: "#fff", fontWeight: 800, fontSize: 12 }}>CMMS-TOPPAN</span>
                    <span style={{ marginLeft: "auto", background: "rgba(255,255,255,.25)", borderRadius: 999, padding: "2px 8px", fontSize: 12, fontWeight: 700, color: "#fff" }}>
                      {previewRole?.name || "-"}
                    </span>
                  </div>
                  {/* เนื้อหาจำลอง */}
                  <div style={{ flex: 1, padding: 14, background: "var(--cmms-bg-muted)", display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ height: 12, width: "55%", background: "var(--cmms-border)", borderRadius: 6 }} />
                    <div style={{ height: 8, width: "85%", background: "var(--cmms-border)", borderRadius: 4 }} />
                    <div style={{ height: 8, width: "70%", background: "var(--cmms-border)", borderRadius: 4 }} />
                    <div style={{ height: 56, background: "#fff", borderRadius: 10, marginTop: 4, border: "1px solid var(--cmms-border)" }} />
                    <div style={{ height: 56, background: "#fff", borderRadius: 10, border: "1px solid var(--cmms-border)" }} />
                    <div style={{ height: 56, background: "#fff", borderRadius: 10, border: "1px solid var(--cmms-border)" }} />
                  </div>
                  {/* ปุ่มล่างจำลอง (เดียวกับ cmms-mobile-bottom-nav) — สแกนอยู่กลางเสมอ */}
                  <div style={{ display: "flex", alignItems: "flex-end", borderTop: "1px solid var(--cmms-border)", background: "#fff", padding: "7px 2px 9px" }}>
                    {(() => {
                      const items = previewItems.slice();
                      const sIdx = items.findIndex((x) => x.key === "scan");
                      let scanIt = null as typeof items[0] | null;
                      if (sIdx >= 0) {
                        scanIt = items.splice(sIdx, 1)[0];
                      } else {
                        const scanDef = bnKeys.find((b) => b.key === "scan");
                        scanIt = {
                          key: "scan",
                          label: scanDef?.label || "สแกน",
                          icon: BN_ICONS["scan"],
                          hidden: (previewRole ? (perms[previewRole.id]?.["scan"] ?? 1) : 1) === 0,
                          active: false,
                        } as typeof items[0];
                      }
                      const left = items.slice(0, Math.ceil(items.length / 2));
                      const right = items.slice(Math.ceil(items.length / 2));
                      const render = (it: (typeof previewItems)[0], forcedScan = false) => {
                        const ItemIcon = it.icon;
                        const isScan = forcedScan || it.key === "scan";
                        return (
                          <div
                            key={it.key}
                            title={`${it.label}${it.hidden ? " (เมนูถูกปิดสิทธิ์ → ไม่แสดงจริง)" : ""}${isScan ? " · ปุ่มลัดสแกนบาร์โค้ด (PM/แจ้งซ่อม) อยู่ตรงกลางเสมอ" : ""}`}
                            style={{
                              flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                              color: it.hidden ? "var(--cmms-border)" : it.active ? previewColor.fg : "var(--cmms-text-secondary)",
                              opacity: it.hidden ? 0.4 : 1,
                              minWidth: 0, padding: "0 2px",
                            }}
                          >
                            {isScan ? (
                              <span style={{ width: 30, height: 30, borderRadius: 999, background: it.hidden ? "var(--cmms-border)" : previewColor.fg, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", marginTop: -10, boxShadow: "0 4px 10px rgba(0,0,0,0.15)" }}>
                                {ItemIcon ? <ItemIcon className="w-4 h-4" /> : null}
                              </span>
                            ) : (
                              ItemIcon ? <ItemIcon className="w-5 h-5" /> : <span style={{ width: 20, height: 20, borderRadius: 4, background: "var(--cmms-border)" }} />
                            )}
                            <span style={{
                              fontSize: 11, fontWeight: 700, whiteSpace: "nowrap",
                              overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%",
                            }}>
                              {it.label}
                            </span>
                          </div>
                        );
                      };
                      return (
                        <>
                          {left.map((it) => render(it))}
                          {scanIt ? render(scanIt, true) : null}
                          {right.map((it) => render(it))}
                        </>
                      );
                    })()}
                  </div>
                </div>
              </div>

              <VStack gap={1}>
                {previewKeys.length > MAX_BN && (
                  <p className="text-sm font-semibold" style={{ color: "var(--cmms-warning-dark)" }}>
                    {previewKeys.length} ปุ่ม — เกินที่แนะนำ ({MAX_BN}) ปุ่มจะเล็กลงบนมือถือจริง
                  </p>
                )}
                {previewItems.some((it) => it.hidden) && (
                  <p className="text-sm font-semibold" style={{ color: "var(--cmms-warning-dark)" }}>
                    ปุ่มจาง = เมนูถูกปิดสิทธิ์ จะไม่แสดงบนมือถือจริง
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  แถบนี้ตรงกับแถบล่างสุดของแอปบนมือถือ — ปุ่ม "สแกน" จะแสดงตรงกลางเสมอโดยไม่ขึ้นกับลำดับที่เลือก
                </p>
              </VStack>
            </div>
          </Card>
        </div>
      </div>

      <Card padding={0} className="border-dashed" style={{ background: "var(--cmms-bg-muted)" }}>
        <div className="space-y-1 p-3">
          <p className="text-sm font-bold">หมายเหตุ</p>
          <p className="text-sm text-muted-foreground">
            • ติ๊ก = เมนูนี้แสดงกับบทบาทนั้น ・ ว่าง = ซ่อนเมนู (ปุ่มล่างที่เมนูถูกปิดจะไม่แสดงบนมือถือ)
            {" "}• ปุ่มล่างถ้ายังไม่ตั้งค่า (การ์ดว่าง) จะใช้ค่าเริ่มต้นของบทบาท
            {" "}• การเปลี่ยนแปลงมีผลกับผู้ใช้ที่เปิดแอปใหม่ (รีเฟรช/เข้าสู่ระบบใหม่)
          </p>
        </div>
      </Card>
      </VStack>
          </div>
    </>
  );
}
