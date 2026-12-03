"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Home,
  Wrench,
  CalendarDays,
  Building2,
  ClipboardCheck,
  Map,
  Search,
  BarChart3,
  Bell,
  Scan,
  FileDown,
  FileText,
  Settings,
  ShieldAlert,
  Undo2,
  UserCheck,
  LayoutGrid,
  History,
  Gauge,
  Package,
  CheckSquare,
  Users,
  User,
  LogOut,
  X,
} from "lucide-react";
import LiffBridge from "@/components/LiffBridge";
import { offlineQueueCount } from "@/lib/offline-store";
import { runQueueMigrationOnce } from "@/lib/queue-migration";
import ToastProvider from "@/components/ToastProvider";
import ThemeProvider from "@/components/ThemeProvider";
import CommandPalette, { type CommandPaletteItem } from "@/components/CommandPalette";
import { NotificationBell } from "@/components/NotificationBell";
import { SidebarNav, NAV_GROUPS, type NavItemDef } from "@/components/dashboard/sidebar-nav";
import { getMenuHrefs } from "@/lib/quick-links";
import { routeIsBlocked } from "@/lib/route-perms";
import { recordMenuUsage, getFrequentMenuItems } from "@/lib/frequent-menus";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbSeparator, BreadcrumbPage } from "@/components/ui/breadcrumb";
import { EmployeeAvatar } from "@/components/ui/employee-avatar";
import { useMenuPermission } from "@/lib/useMenuPermission";
import { useUnreadCount } from "@/lib/notifications";
import AiChatbotFab from "@/components/AiChatbotFab";
import { t, useLang, setUserLang, tPage, tSection, applyUserLang } from "@/lib/i18n";
import { ConnectivityProvider } from "@/lib/offline/connectivity";
import { ConnectivityStatus } from "@/components/ConnectivityStatus";
import SessionExpiryGuard from "@/components/SessionExpiryGuard";

// Page title mapping for breadcrumb

// รายการ href ทั้งหมดที่อยู่ใน SideNav — สำหรับกฎ "เมนูที่ตรงสุด" (deepest match)


function getSection(pathname: string): string | null {
  const s = tSection(pathname);
  return s || null;
}

function getPageTitle(pathname: string): string {
  return tPage(pathname);
}

// ═══════════ เมนู bottom nav มือถือ: role-based ═══════════
const BOTTOM_NAV_ITEMS: Record<string, { labelKey: string; href: string; icon: React.ComponentType<{ className?: string; size?: number | string; strokeWidth?: number }> }> = {
  dashboard:             { labelKey: "bottom.dashboard",       href: "/home",                 icon: Home },
  scan:                  { labelKey: "bottom.scan",            href: "/scan",                 icon: Scan },
  "repair/my_tasks":     { labelKey: "bottom.my_tasks",        href: "/repair/my_tasks",      icon: ClipboardCheck },
  field:                 { labelKey: "menu.field_work",        href: "/field",               icon: Scan },
  "repair/request":      { labelKey: "bottom.repair_request",  href: "/repair/request",       icon: Wrench },
  "repair/assign":       { labelKey: "page.repair/assign",    href: "/repair/assign",        icon: UserCheck },
  repair:                { labelKey: "page.repair",           href: "/repair",               icon: Wrench },
  "repair/tracking":     { labelKey: "bottom.tracking",        href: "/repair/tracking",      icon: Map },
  "repair/kanban":       { labelKey: "page.repair/kanban",    href: "/repair/kanban",        icon: LayoutGrid },
  "repair/history":      { labelKey: "page.repair/history",   href: "/repair/history",       icon: History },
  "pm_am/checksheet":    { labelKey: "bottom.checksheet",      href: "/pm_am/checksheet",     icon: ClipboardCheck },
  "pm_am/calendar":      { labelKey: "bottom.pm_calendar",     href: "/pm_am/calendar",       icon: CalendarDays },
  pm_am:                 { labelKey: "page.pm_am",            href: "/pm_am",                icon: CalendarDays },
  "planning/calendar":   { labelKey: "bottom.planning_calendar", href: "/planning/calendar",  icon: CalendarDays },
  asset_registry:        { labelKey: "bottom.asset_registry",  href: "/asset_registry",       icon: Building2 },
  "qr-sheet":            { labelKey: "bottom.qr_sheet",        href: "/qr-sheet",             icon: Search },
  analytics:             { labelKey: "bottom.analytics",       href: "/analytics",            icon: BarChart3 },
  "analytics/kpi":       { labelKey: "page.analytics/kpi",     href: "/analytics/kpi",        icon: Gauge },
  reports:               { labelKey: "page.reports",          href: "/reports",              icon: FileText },
  notifications:         { labelKey: "bottom.notifications",   href: "/notifications",        icon: Bell },
  "reports/export_excel":{ labelKey: "bottom.reports_excel",   href: "/reports/export_excel", icon: FileDown },
  "reports/monthly_pdf": { labelKey: "bottom.reports_pdf",     href: "/reports/monthly_pdf",  icon: FileText },
  spare_parts:           { labelKey: "page.spare_parts",      href: "/spare_parts",          icon: Package },
  approval:              { labelKey: "page.approval",         href: "/approval",             icon: CheckSquare },
  users:                 { labelKey: "page.users",            href: "/users",                icon: Users },
  profile:               { labelKey: "page.profile",          href: "/profile",              icon: User },
  settings:              { labelKey: "bottom.settings",        href: "/settings",             icon: Settings },
};

// ลำดับปุ่มล่างตามบทบาท (roleName มาจาก permission API) แล้ว filter ด้วย canShow
const BOTTOM_NAV_ROLE_ORDER: Record<string, string[]> = {
  Admin:      ["dashboard", "repair/request", "pm_am/calendar", "asset_registry", "settings"],
  Manager:    ["dashboard", "pm_am/checksheet", "pm_am/calendar", "repair/my_tasks", "asset_registry"],
  Technician: ["dashboard", "field", "repair/my_tasks", "pm_am/checksheet", "repair/request"],
  Operator:   ["dashboard", "repair/request", "repair/tracking", "qr-sheet", "notifications"],
  Viewer:     ["dashboard", "analytics", "notifications", "reports/export_excel", "reports/monthly_pdf"],
};
const DEFAULT_BOTTOM_NAV_ORDER = ["dashboard", "repair/request", "pm_am/calendar", "asset_registry", "settings"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const lang = useLang();
  // โหมดจอ TV/Kiosk: ซ่อน sidebar/topbar/เมนูมือถือ ให้เนื้อหาเต็มจอ (ใช้ ?kiosk=1 หรือ ?display=tv)
  // อ่านจาก window.location แทน useSearchParams เพราะ hook นั้นทำให้ static prerender ของทุกหน้า
  // ใน (dashboard) bail out (build error: missing-suspense-with-csr-bailout)
  const [kioskMode, setKioskMode] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const k = (q.get("kiosk") || "").toLowerCase();
    const d = (q.get("display") || "").toLowerCase();
    setKioskMode(k === "1" || k === "true" || k === "yes" || d === "tv" || d === "kiosk");
  }, [pathname]);
  const { canShow, permission, roleName, userFullName, avatar, simulated, bottomNavKeys, refresh } = useMenuPermission();
  const unreadCount = useUnreadCount(60000);

  // Bottom nav มือถือ: API order → fallback preset ตามบทบาท → filter สิทธิ์
  const bottomNav = (bottomNavKeys.length > 0 ? bottomNavKeys : (BOTTOM_NAV_ROLE_ORDER[roleName] || DEFAULT_BOTTOM_NAV_ORDER))
    .filter((key) => BOTTOM_NAV_ITEMS[key] && canShow(key))
    .map((key) => ({ key, ...BOTTOM_NAV_ITEMS[key], label: t(BOTTOM_NAV_ITEMS[key].labelKey) }));
  const [currentUser, setCurrentUser] = useState<{ name: string; initial: string; avatar?: string | null } | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // ปุ่มเปิดเมนู — ใช้คืน focus เมื่อลิ้นชักปิด (ไม่ให้ focus ตกไปที่ body)
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  // เนื้อหาหลัก — รับโฟกัสหลังเปลี่ยนหน้า (client-side navigation)
  const mainRef = useRef<HTMLElement | null>(null);
  const firstRouteFocusRef = useRef(true);

  // ปุ่ม "ย้อนกลับ" บน app bar มือถือ: แสดงเฉพาะเมื่อผู้ใช้เดินทางภายในแอปมาแล้ว
  // (หน้าแรกที่เปิด = ไม่มีอะไรให้ย้อนกลับ — กดไปจะหลุดออกจากแอป/PWA)
  const entryPathRef = useRef<string | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  useEffect(() => {
    if (entryPathRef.current === null) entryPathRef.current = pathname;
    setCanGoBack(pathname !== entryPathRef.current);
  }, [pathname]);

  // Auth guard: 401 → /login และ must_change_password → /change-password
  // โดยตรงใน useMenuPermission (รวม fetch โปรไฟล์เป็น request เดียว กับสิทธิ์เมนู)
  useEffect(() => {
    applyUserLang();
    const onProfileUpdated = () => refresh();
    window.addEventListener("cmms:profile-updated", onProfileUpdated);
    return () => window.removeEventListener("cmms:profile-updated", onProfileUpdated);
  }, [refresh]);

  // UX P5: นับการใช้งานเมนูจริง (localStorage) → ใช้เรียง "ใช้บ่อย" ทั้งบน /home, sidebar และ command palette
  // คำนวณใน effect เท่านั้น (localStorage ไม่มีฝั่ง server) — กัน hydration mismatch
  const [frequentItems, setFrequentItems] = useState<NavItemDef[]>([]);
  useEffect(() => {
    recordMenuUsage(pathname);
    setFrequentItems(getFrequentMenuItems(6, canShow));
    // canShow ถูกสร้างใหม่ทุก render — ใช้ค่าล่าสุดผ่าน closure; dep จริงคือ pathname/permission
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, permission]);

  // ดัชนีของ CommandPalette: เมนูใช้บ่อยก่อน แล้วตามด้วยเมนูทั้งหมดที่ role นี้มีสิทธิ์
  // (เดิม palette ได้แค่ bottom nav 5 ปุ่ม → ค้นไม่เจอเมนูอื่นเลย)
  const paletteItems = useMemo<CommandPaletteItem[]>(() => {
    const labelOf = (it: NavItemDef) => it.label ?? (it.labelKey ? t(it.labelKey) : it.href);
    const seen = new Set<string>();
    const out: CommandPaletteItem[] = [];

    for (const it of frequentItems) {
      if (seen.has(it.href)) continue;
      seen.add(it.href);
      // ไม่ใส่ section ให้เมนูใช้บ่อย — มีป้าย "ใช้บ่อย" อยู่แล้ว กันข้อความซ้ำ
      out.push({ label: labelOf(it), href: it.href, frequent: true });
    }
    for (const g of NAV_GROUPS) {
      for (const it of g.items) {
        if (seen.has(it.href) || !canShow(it.perm)) continue;
        seen.add(it.href);
        out.push({ label: labelOf(it), href: it.href, section: t(g.titleKey) });
      }
    }
    return out;
    // canShow อ่านจาก permission — ใส่ตัวแปรข้อมูลแทน identity ของฟังก์ชัน
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frequentItems, permission, lang]);

  // badge งานแจ้งซ่อมค้างส่ง (offline queue)
  useEffect(() => {
    const refreshPending = () => {
      offlineQueueCount().then(setPendingCount).catch(() => setPendingCount(0));
    };
    runQueueMigrationOnce().finally(refreshPending);
    window.addEventListener("online", refreshPending);
    window.addEventListener("cmms:offline-queued", refreshPending);
    return () => {
      window.removeEventListener("online", refreshPending);
      window.removeEventListener("cmms:offline-queued", refreshPending);
    };
  }, []);

  // ชื่อ + รูปโปรไฟล์จาก hook (fetch ครั้งเดียวเดียวกับ permission)
  useEffect(() => {
    if (userFullName && !simulated) {
      const full = userFullName.split("(")[0].trim();
      setCurrentUser((prev) => ({
        ...(prev || {}),
        name: full,
        initial: full.trim().charAt(0).toUpperCase() || "U",
        avatar: avatar ?? prev?.avatar ?? null,
      }));
    } else if (simulated) {
      setCurrentUser((prev) => ({
        ...(prev || {}),
        name: roleName || "จำลองบทบาท",
        initial: (roleName || "R").charAt(0).toUpperCase(),
      }));
    }
  }, [userFullName, simulated, roleName, avatar]);

  // "เมนูที่ตรงสุด" highlight rule
  const isSelected = (href: string) => {
    if (href === "/dashboard") return pathname === "/dashboard";
    if (pathname === href) return true;
    if (href === "/" || !pathname.startsWith(href + "/")) return false;
    const deeper = getMenuHrefs().some(
      (h) => h.length > href.length && (pathname === h || pathname.startsWith(h + "/"))
    );
    return !deeper;
  };

  // bottom nav: "หน้าแรก" ผูกกับ /home แต่หน้าที่ผู้ใช้เปิดจริงคือ /dashboard
  // — ไฮไลต์เฉพาะ /dashboard เป๊ะ ๆ เพื่อให้ aria-current ตรงกับหน้าจริง
  //   (หน้าศูนย์รวมย่อยใต้ /dashboard/* ไม่ถือว่าเป็น "หน้าแรก")
  const isBottomNavSelected = (href: string) => {
    if (href === "/home" && pathname === "/dashboard") return true;
    return isSelected(href);
  };

  const section = getSection(pathname);
  const pageTitle = getPageTitle(pathname);
  // Dashboard = Maintenance Control Tower (TV wallboard) — ต้องเต็มจอ ไม่มี scroll บนจอ TV
  const isTower = pathname === "/dashboard";

  // ออกจากระบบ: ต้องล้าง PHP session ก่อน (คุกกี้ session เป็น HttpOnly — ล้างฝั่ง client ไม่ได้)
  // เรียก endpoint เดิม /logout.php แล้วค่อยพาไปหน้า login แบบ client-side
  const handleLogout = async () => {
    setDrawerOpen(false);
    try {
      await fetch("/logout.php", { credentials: "same-origin", cache: "no-store" });
    } catch {
      // endpoint เรียกไม่ได้ ก็ยังพาไปหน้า login (ไม่ค้างอยู่ในแอป)
    }
    router.replace("/login");
  };

  // tab title ต่อ route — ตั้งทันทีเมื่อรู้ชื่อหน้า แล้วค่อย fallback จาก heading
  useEffect(() => {
    if (pageTitle) {
      document.title = `${pageTitle} · CMMS-TOPPAN`;
      return;
    }
    const timer = window.setTimeout(() => {
      const h = document.querySelector("h1:not(.cmms-mobile-app-bar-title), h2");
      const heading = h?.textContent?.trim();
      document.title =
        heading && heading !== "CMMS-TOPPAN"
          ? `${heading} · CMMS-TOPPAN`
          : "CMMS-TOPPAN";
    }, 200);
    return () => window.clearTimeout(timer);
  }, [pathname, pageTitle, lang]);

  // ย้ายโฟกัสไปที่เนื้อหาหลักหลังเปลี่ยนหน้า — ให้ screen reader อ่านบริบทใหม่
  // (ไม่แย่งโฟกัสตอนโหลดหน้าครั้งแรก)
  useEffect(() => {
    if (firstRouteFocusRef.current) {
      firstRouteFocusRef.current = false;
      return;
    }
    const el = mainRef.current;
    if (!el) return;
    const timer = window.setTimeout(() => el.focus({ preventScroll: false }), 0);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  // UX P4: route-level guard — path ที่ perm ถูกปิด "ครบทุกตัว" (fail-open: ไม่รู้จัก/ยังโหลด = ผ่าน)
  const routeBlocked = routeIsBlocked(pathname, permission);

  if (kioskMode) {
    return (
      <ToastProvider>
        <ThemeProvider />
        <ConnectivityProvider>
          <LiffBridge />
          <div className="min-h-dvh w-full bg-background">
            <main id="cmms-main-scroll" tabIndex={-1} aria-label="เนื้อหาหลัก" className="min-h-dvh w-full overflow-y-auto">
              <div className={isTower ? "h-full w-full p-3 lg:p-4" : "w-full p-3 lg:p-6"}>
                {children}
              </div>
            </main>
          </div>
        </ConnectivityProvider>
      </ToastProvider>
    );
  }

  return (
    <ToastProvider>
      <ThemeProvider />
      <ConnectivityProvider>
      <CommandPalette items={paletteItems} />
      <LiffBridge />
      <SessionExpiryGuard />

      {/* ═══════════ DESKTOP SHELL (≥1024px): sidebar + topbar ═══════════ */}
      {/* หมายเหตุ: ไม่ติด data-tower-shell ที่ /dashboard แล้ว — หน้า /dashboard
          เป็น hub ปกติ (ไม่ใช่จอ TV) การใช้ shell มืดทำให้หัวข้อใน Sidebar
          กลายเป็นตัวอักษรเข้มบนพื้นเข้มและอ่านไม่ออก */}
      <div className="min-h-dvh bg-background lg:flex lg:h-dvh lg:overflow-hidden">
        {/* Sidebar */}
        <aside aria-label="เมนูด้านข้าง" className="relative hidden w-64 shrink-0 flex-col overflow-hidden border-r border-border bg-[var(--cmms-bg-sidebar)] lg:flex">
          {/* Subtle scanline texture — Andon board aesthetic */}
          <div className="pointer-events-none absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "repeating-linear-gradient(0deg, transparent, transparent 2px, currentColor 2px, currentColor 3px)" }} aria-hidden="true" />
          {/* แบรนด์: โลโก้ TOPPAN กว้างตามสัดส่วนจริง (6.09:1) — ต้องจำกัดความกว้าง
              ไม่งั้นโลโก้กินพื้นที่จนชื่อระบบถูกตัดเหลือ "C..." */}
          <Link href="/home" className="flex items-center gap-2.5 border-b border-border px-4 py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="TOPPAN" width={104} height={28} className="h-7 w-auto max-w-[104px] shrink-0 object-contain" />
            <span className="min-w-0 truncate text-sm font-bold tracking-tight text-[var(--cmms-sidebar-text-strong)]" translate="no">CMMS-TOPPAN</span>
            {/* จุดสถานะเป็นเพียงลวดลาย (decoration) — ไม่ผูกกับสถานะจริง จึงไม่ประกาศให้ screen reader
                (ใช้ ConnectivityStatus ใน topbar สำหรับสถานะเชื่อมต่อจริง) */}
            <span className="ml-auto inline-flex items-center gap-1.5 shrink-0" aria-hidden="true">
              <span className="h-2 w-2 rounded-full bg-[var(--cmms-success)] shadow-[0_0_0_3px_var(--cmms-success-light)]" />
            </span>
          </Link>
          <SidebarNav canShow={canShow} isSelected={isSelected} frequentItems={frequentItems} />
          <div className="border-t border-border p-3">
            <Link
              href="/profile"
              className="flex w-full items-center gap-2.5 rounded-[var(--cmms-radius)] border border-border bg-card px-2.5 py-2 text-left shadow-sm transition-colors hover:border-[var(--cmms-border-hover)]"
            >
              <EmployeeAvatar
                name={currentUser?.name || "ผู้ใช้งาน"}
                photoUrl={currentUser?.avatar}
                size={32}
                status="online"
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">
                {currentUser?.name || roleName || "ผู้ใช้งาน"}
                {simulated && (
                  <span className="ml-1 text-xs font-normal text-muted-foreground">(จำลอง)</span>
                )}
              </span>
            </Link>
          </div>
        </aside>

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="hidden h-16 shrink-0 items-center justify-between gap-4 border-b border-border bg-card/90 px-8 backdrop-blur lg:flex 2xl:px-10 shadow-[0_1px_3px_rgba(15,35,75,0.04)]">
            <Breadcrumb className="min-w-0" label="Breadcrumb">
              <BreadcrumbList className="text-xs text-muted-foreground">
                <BreadcrumbItem>
                  <BreadcrumbLink href="/dashboard" className="transition-colors hover:text-foreground">CMMS</BreadcrumbLink>
                </BreadcrumbItem>
                {section && (
                  <>
                    <BreadcrumbSeparator>›</BreadcrumbSeparator>
                    <BreadcrumbItem><span>{section}</span></BreadcrumbItem>
                  </>
                )}
                {pageTitle && (
                  <>
                    <BreadcrumbSeparator>›</BreadcrumbSeparator>
                    <BreadcrumbItem>
                      <BreadcrumbPage className="truncate">{pageTitle}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
              </BreadcrumbList>
            </Breadcrumb>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                aria-label={t("action.edit_page")}
                title={t("action.edit_page")}
                onClick={() => { router.push(`/editor?page=${encodeURIComponent(pathname)}`); }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <FileText size={17} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <NotificationBell variant="popover" unreadCount={unreadCount} />
              <ConnectivityStatus variant="chip" />
              <button
                type="button"
                onClick={() => setUserLang(lang === "th" ? "en" : "th")}
                title={lang === "th" ? "Switch to English" : "สลับเป็นภาษาไทย"}
                aria-label={lang === "th" ? "EN — Switch to English" : "TH — สลับเป็นภาษาไทย"}
                className="inline-flex h-9 min-w-[34px] select-none items-center justify-center rounded-full border border-border bg-secondary px-2 text-xs font-extrabold tracking-wider text-muted-foreground transition-colors cursor-pointer hover:bg-accent"
              >
                {lang === "th" ? "EN" : "TH"}
              </button>
              <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                onClick={handleLogout}
                aria-label={t("menu.logout")}
                title={t("menu.logout")}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
              >
                {t("menu.logout")}
              </button>
            </div>
          </header>

          {/* Content */}
          <main
            id="cmms-main-scroll"
            ref={mainRef}
            tabIndex={-1}
            aria-label="เนื้อหาหลัก"
            className={`min-h-0 flex-1 focus:outline-none ${isTower ? "overflow-y-auto lg:overflow-hidden" : "overflow-y-auto"}`}
          >
            <div
              className={
                isTower
                  ? "w-full px-4 pb-24 pt-[calc(64px+env(safe-area-inset-top)+16px)] lg:h-full lg:px-4 lg:pb-4 lg:pt-[calc(64px+env(safe-area-inset-top)+12px)]"
                  : "w-full px-5 pb-24 pt-[calc(64px+env(safe-area-inset-top)+20px)] sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 2xl:px-10"
              }
            >
              {routeBlocked ? (
                /* UX P4: หน้า 403 inline — ไม่ redirect เพื่อให้ผู้ใช้ยังเห็นเมนู/topbar ปกติ */
                <section
                  aria-label="ไม่มีสิทธิ์เข้าถึงหน้านี้"
                  className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--cmms-danger-light)] text-[var(--cmms-danger)]" aria-hidden="true">
                    <ShieldAlert className="h-7 w-7" />
                  </span>
                  <h1 className="text-xl font-bold text-foreground">403 — ไม่มีสิทธิ์เข้าใช้หน้านี้</h1>
                  <p className="text-sm text-muted-foreground">
                    หน้า <span className="font-mono text-xs" translate="no">{pathname}</span> ยังไม่เปิดสิทธิ์สำหรับบทบาท
                    {roleName ? <span className="font-semibold text-foreground">“{roleName}”</span> : "ของคุณ"}
                    {simulated ? " (โหมดจำลอง)" : ""}
                    หากคิดว่าควรได้ใช้ กรุณาติดต่อผู้ดูแลระบบเพื่อขอเปิดสิทธิ์เมนูนี้
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Link
                      href="/dashboard"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--cmms-primary)] px-4 text-sm font-semibold text-white shadow-[var(--cmms-shadow-sm)] transition-[background-color] hover:bg-[var(--cmms-primary-hover)]"
                      aria-label="กลับหน้าแรก"
                    >
                      <Home className="h-4 w-4" aria-hidden="true" />
                      <span>กลับหน้าแรก</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => router.back()}
                      aria-label="ย้อนกลับหน้าก่อนหน้า"
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      <Undo2 className="h-4 w-4" aria-hidden="true" />
                      <span>ย้อนกลับ</span>
                    </button>
                  </div>
                </section>
              ) : (
                children
              )}
            </div>
          </main>
        </div>
      </div>

      {!kioskMode && (
        <>
          {/* ═══════════ MOBILE NATIVE APP BAR (<1024px) ═══════════ */}
          <nav className="cmms-mobile-app-bar lg:!hidden" aria-label="เมนู">
            <button
              ref={menuButtonRef}
              type="button"
              className="cmms-mobile-app-bar-btn"
              aria-label="เปิดเมนู"
              onClick={() => setDrawerOpen(true)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></svg>
            </button>
            {canGoBack && (
              <button
                type="button"
                className="cmms-mobile-app-bar-btn"
                aria-label="ย้อนกลับ"
                onClick={() => router.back()}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
              </button>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="TOPPAN" width={112} height={28} className="cmms-mobile-app-bar-logo" />
            <div className="cmms-mobile-app-bar-title">{pageTitle || "CMMS-TOPPAN"}</div>
            <Link
              href="/profile"
              className="cmms-mobile-app-bar-btn"
              aria-label={`${(() => { const p=(currentUser?.name||"USER").split(/\s+/).filter(Boolean); return ((p[0]?.[0]||"") + (p[p.length-1]?.[0]||"")).toUpperCase(); })()} โปรไฟล์`}
            >
              <EmployeeAvatar name={currentUser?.name || "USER"} photoUrl={currentUser?.avatar} size={24} />
            </Link>
            <Link
              href="/repair/request"
              className="cmms-mobile-app-bar-btn"
              aria-label={`แจ้งซ่อม${pendingCount > 0 ? ` — มีงานค้างส่ง ${pendingCount} รายการ` : ""}`}
              title="แจ้งซ่อมด่วน"
              style={{ textDecoration: "none" }}
            >
              <span className="cmms-mobile-nav-icon-wrap">
                <Wrench size={20} strokeWidth={1.75} aria-hidden="true" />
                {pendingCount > 0 && (
                  <span className="cmms-mobile-nav-badge" title={`งานแจ้งซ่อมค้างส่ง ${pendingCount} รายการ`}>
                    {pendingCount > 99 ? "99+" : pendingCount}
                  </span>
                )}
              </span>
            </Link>
            <ConnectivityStatus variant="icon" />
            <NotificationBell variant="link" className="cmms-mobile-app-bar-btn cmms-mobile-nav-icon-wrap" unreadCount={unreadCount} />
            <button
              type="button"
              onClick={handleLogout}
              className="cmms-mobile-app-bar-btn"
              aria-label={t("menu.logout")}
              title={t("menu.logout")}
            >
              <LogOut size={20} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </nav>

          {/* ═══════════ MOBILE DRAWER — same nav tree as desktop sidebar ═══════════ */}
          <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
            <SheetContent
              side="left"
              showCloseButton={false}
              className="bg-[var(--cmms-bg-sidebar)] p-0"
              onCloseAutoFocus={(e) => {
                // Radix คืน focus ให้ element ก่อนเปิด แต่ปุ่มเปิดเมนูอยู่ใน header ที่ re-render
                // → บังคับกลับไปที่ปุ่มเดิมเสมอ (ปุ่มปิด/Esc/แตะ overlay ใช้ทางเดียวกันหมด)
                e.preventDefault();
                menuButtonRef.current?.focus();
              }}
            >
              <SheetTitle className="sr-only">เมนูหลัก</SheetTitle>
              <div className="flex items-center gap-2.5 px-4 pb-2 pt-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/logo.png" alt="TOPPAN" width={88} height={28} className="h-7 w-auto max-w-[88px] shrink-0 object-contain" />
                <span className="min-w-0 truncate text-sm font-semibold tracking-tight text-[var(--cmms-sidebar-text-strong)]" translate="no">
                  CMMS-TOPPAN
                </span>
                {/* ปุ่มปิดที่มองเห็นได้ — กดง่าย 44px; SheetClose ของ Radix จัดการ focus return ให้เอง */}
                <SheetClose
                  aria-label="ปิดเมนู"
                  className="ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--cmms-sidebar-text)] transition-colors hover:bg-muted/70 hover:text-[var(--cmms-sidebar-text-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-primary)]"
                >
                  <X size={18} strokeWidth={2} aria-hidden="true" />
                </SheetClose>
              </div>
              <SidebarNav
                canShow={canShow}
                isSelected={isSelected}
                frequentItems={frequentItems}
                onNavigate={() => setDrawerOpen(false)}
              />
              {/* ท้ายลิ้นชัก: ออกจากระบบ — แถบ header เดสก์ท็อป (ที่มีปุ่มนี้) ถูกซ่อนที่ < lg
                  เดิมจอเล็กจึงไม่มีทางออกจากระบบเลย */}
              <div className="mt-auto border-t border-border px-3 py-2">
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={t("menu.logout")}
                  className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-[var(--cmms-radius)] px-2 text-left text-sm font-semibold text-[var(--cmms-sidebar-text)] transition-colors hover:bg-muted/70 hover:text-[var(--cmms-sidebar-text-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-primary)]"
                >
                  <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
                  {t("menu.logout")}
                </button>
              </div>
            </SheetContent>
          </Sheet>

          {/* Global AI Chatbot FAB (ทุกหน้าใน dashboard) — ผู้ช่วย AI */}
          <AiChatbotFab />

          {/* ═══════════ MOBILE BOTTOM NAVIGATION BAR (<1024px) ═══════════ */}
          {/* label ต่างจาก sidebar ("เมนูหลัก") — ไม่งั้นมี landmark ชื่อซ้ำกันสองอันให้ screen reader เลือก */}
          <nav className="cmms-mobile-bottom-nav cmms-mobile-bottom-nav-centered lg:!hidden" aria-label="เมนูล่าง">
            {(() => {
              const items = bottomNav.slice();
              const scanIndex = items.findIndex((item) => item.key === "scan" || item.href === "/scan");
              let scanItem = null as typeof items[0] | null;
              if (scanIndex >= 0) {
                scanItem = items.splice(scanIndex, 1)[0];
              } else {
                const scanDef = (BOTTOM_NAV_ITEMS as any)["scan"];
                if (scanDef) {
                  scanItem = { key: "scan", href: scanDef.href, icon: scanDef.icon, label: t(scanDef.labelKey) } as typeof items[0];
                }
              }
              const left = items.slice(0, Math.ceil(items.length / 2));
              const right = items.slice(Math.ceil(items.length / 2));
              const renderItem = (item: (typeof bottomNav)[0], forcedScan = false) => {
                const ItemIcon = item.icon;
                const isScan = forcedScan || item.key === "scan" || item.href === "/scan";
                return (
                  <Link
                    key={`${item.key}-${item.href}`}
                    href={item.href}
                    className={`cmms-mobile-nav-item ${isScan ? "cmms-mobile-nav-item-scan" : ""} ${isBottomNavSelected(item.href) ? "active" : ""}`}
                    aria-current={isBottomNavSelected(item.href) ? "page" : undefined}
                    aria-label={isScan ? "สแกนบาร์โค้ดเพื่อทำ PM หรือแจ้งซ่อม" : undefined}
                    title={isScan ? "สแกนบาร์โค้ดเพื่อทำ PM หรือแจ้งซ่อม" : undefined}
                  >
                    <span className={`cmms-mobile-nav-icon-wrap ${isScan ? "cmms-mobile-nav-icon-wrap-scan" : ""}`}>
                      <ItemIcon size={isScan ? 24 : 22} strokeWidth={1.75} aria-hidden="true" />
                      {item.href === "/repair/request" && pendingCount > 0 && (
                        <span className="cmms-mobile-nav-badge" title={`งานแจ้งซ่อมค้างส่ง ${pendingCount} รายการ`}>
                          {pendingCount > 99 ? "99+" : pendingCount}
                        </span>
                      )}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                );
              };
              return (
                <>
                  {left.map((item) => renderItem(item))}
                  {scanItem ? renderItem(scanItem, true) : null}
                  {right.map((item) => renderItem(item))}
                </>
              );
            })()}
          </nav>
        </>
      )}
      </ConnectivityProvider>
    </ToastProvider>
  );
}
