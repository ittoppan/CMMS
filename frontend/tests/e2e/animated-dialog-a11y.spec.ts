import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * AnimatedDialog — accessible name
 *
 * ตรวจด้วยเบราว์เซอร์จริงว่า dialog ทุกตัวที่เปิดได้มีชื่อสำหรับ screen reader
 * ไม่ใช่ชื่อกวาด "dialog" และชื่อตรงกับหัวข้อที่ผู้ใช้เห็น:
 *   - dialog ปิดใบงานซ่อม (งาน in_progress ที่ fixture สร้างให้ผู้ใช้ชั่วคราว)
 *   - dialog อื่นที่ใช้ AnimatedDialog และเปิดได้โดยไม่ต้องบันทึกข้อมูล
 *
 * มี source-contract test เพิ่มอีกชั้น เพื่อกัน dialog ใหม่ที่ลืมใส่ AnimatedDialog.Title
 * (Radix ใช้ h2 ที่เห็นเป็น accessible name โดยตรง)
 */

const ROOT = path.resolve(__dirname, "..", "..");
const FIXTURE = path.join(__dirname, "fixtures", "animated-dialog-a11y-fixture.php");
const USERNAME = "e2e_dialog_a11y";
const PASSWORD = "E2eDialogA11y!2026";
const WO_NO = `E2E-DLG-${Date.now().toString().slice(-8)}`;
const BASE_HOST = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3001").hostname;

test.use({ serviceWorkers: "block" });
test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  const out = execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD, WO_NO], { encoding: "utf8" });
  console.log(`[setup] ${out.trim()}`);
});

test.afterAll(() => {
  try {
    const out = execFileSync("php", [FIXTURE, "down", USERNAME, WO_NO], { encoding: "utf8" });
    console.log(`[teardown] ${out.trim()}`);
  } catch (e) {
    console.log(`[teardown] failed: ${String(e)}`);
  }
});

async function login(page: Page) {
  const res = await page.request.post("/api/login", {
    data: { username: USERNAME, password: PASSWORD },
    headers: { "Content-Type": "application/json" },
  });
  const body = await res.json();
  expect(res.ok(), `login HTTP ${res.status()}: ${JSON.stringify(body)}`).toBe(true);
  expect(body.success, "temp admin login").toBe(true);

  const cookies = res.headers()["set-cookie"];
  if (cookies) {
    for (const cookie of Array.isArray(cookies) ? cookies : [cookies]) {
      const [pair] = cookie.split(";");
      const eq = pair.indexOf("=");
      if (eq < 0) continue;
      await page.context().addCookies([
        {
          name: pair.slice(0, eq).trim(),
          value: pair.slice(eq + 1).trim(),
          domain: BASE_HOST,
          path: "/",
        },
      ]);
    }
  }
}

/** เปิด dialog แล้วเทียบ accessible name กับหัวข้อที่เห็น (หรือชื่อที่คาดไว้) */
async function expectDialogName(page: Page, triggerName: string | RegExp, expectedName?: string) {
  await page.getByRole("button", { name: triggerName }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  if (expectedName !== undefined) {
    await expect(dialog).toHaveAccessibleName(expectedName);
  } else {
    const heading = (await dialog.locator("h2").first().innerText()).trim();
    expect(heading, "dialog ต้องมีหัวข้อให้ใช้เป็นชื่อ").not.toBe("");
    await expect(dialog).toHaveAccessibleName(heading);
  }
  // ไม่มีทางหลุดกลับไปเป็นชื่อกวาด
  await expect(dialog).not.toHaveAccessibleName("dialog");
}

test("dialog ปิดใบงานซ่อมมี accessible name ที่ระบุใบงาน", async ({ page }) => {
  await login(page);
  await page.goto("/repair/my_tasks?tab=in_progress");
  await expect(page.locator("main")).toBeVisible();

  const trigger = page.getByRole("button", { name: `ปิดใบงานซ่อม ${WO_NO}` });
  await expect(trigger, "ต้องเห็นปุ่มปิดใบงานของ WO ที่ fixture สร้าง").toBeVisible();
  await trigger.click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName(`ปิดใบงานซ่อม: ${WO_NO}`);
  await expect(dialog.locator("h2")).toHaveText(`ปิดใบงานซ่อม: ${WO_NO}`);
});

test.describe("dialog อื่นที่ใช้ AnimatedDialog", () => {
  test("ศูนย์แบบฟอร์ม: อัปโหลดแบบฟอร์มใหม่", async ({ page }) => {
    await login(page);
    await page.goto("/forms");
    await expect(page.locator("main")).toBeVisible();
    await expectDialogName(page, "อัปโหลดแบบฟอร์ม", "อัปโหลดแบบฟอร์มใหม่");
  });

  test("งบประมาณ: สร้างงบประมาณรายเดือน", async ({ page }) => {
    await login(page);
    await page.goto("/budget");
    await expect(page.locator("main")).toBeVisible();
    await expectDialogName(page, "สร้างงบประมาณ", "สร้างงบประมาณรายเดือน");
  });

  test("ตัวเลือกการซ่อม: เพิ่มตัวเลือก", async ({ page }) => {
    await login(page);
    await page.goto("/settings/repair-options");
    await expect(page.locator("main")).toBeVisible();
    await expectDialogName(page, "เพิ่มใหม่");
  });

  test("ข้อมูลหลัก: เพิ่มรายการ", async ({ page }) => {
    await login(page);
    await page.goto("/settings/master/failure_codes");
    await expect(page.locator("main")).toBeVisible();
    await expectDialogName(page, "เพิ่มรายการ");
  });

  test("ตั้งค่า: ประวัติการแก้ไข", async ({ page }) => {
    await login(page);
    await page.goto("/settings");
    await expect(page.locator("main")).toBeVisible();
    await expectDialogName(page, "ประวัติการแก้ไข");
  });
});

test("ทุกจุดที่ใช้ AnimatedDialog มี AnimatedDialog.Title และไม่มีชื่อกวาด 'dialog'", () => {
  const appDir = path.join(ROOT, "app");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".tsx")) files.push(full);
    }
  };
  walk(appDir);

  /** หา end ของ JSX opening tag โดยนับ {} และข้าม string quotes */
  const openingTag = (source: string, start: number): string => {
    let depth = 0;
    let quote: string | null = null;
    for (let i = start; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (ch === "\\") i++;
        else if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        quote = ch;
        continue;
      }
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0) return source.slice(start, i + 1);
    }
    return source.slice(start);
  };

  const missing: string[] = [];
  let count = 0;
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    let index = 0;
    while ((index = source.indexOf("<AnimatedDialog", index)) !== -1) {
      const afterName = source[index + "<AnimatedDialog".length];
      if (afterName === ".") {
        index += "<AnimatedDialog".length;
        continue;
      }
      count++;
      const tag = openingTag(source, index);
      const bodyStart = index + tag.length;
      const bodyEnd = source.indexOf("</AnimatedDialog>", bodyStart);
      const body = bodyEnd === -1 ? source.slice(bodyStart) : source.slice(bodyStart, bodyEnd);
      if (!body.includes("<AnimatedDialog.Title")) {
        const line = source.slice(0, index).split("\n").length;
        missing.push(`${path.relative(ROOT, file)}:${line}`);
      }
      index += "<AnimatedDialog".length;
    }
  }

  expect(count, "ต้องพบการใช้งาน AnimatedDialog อย่างน้อย 1 จุด").toBeGreaterThan(0);
  expect(missing, "ทุก AnimatedDialog ต้องมี AnimatedDialog.Title").toEqual([]);

  const component = fs.readFileSync(path.join(ROOT, "components", "AnimatedDialog.tsx"), "utf8");
  expect(component).toContain("<DialogPrimitive.Title");
  expect(component).not.toMatch(/>\s*dialog\s*</);
});
