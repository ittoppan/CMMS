import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * AndonLamp a11y — ตัวแทน 3 หน้า: andon-board, repair/view, workforce/conflicts
 *
 * สัญญาของ component (components/AndonLamp.tsx):
 *  - decorative  -> aria-hidden="true", ไม่มี role / aria-label (ซ่อนจาก screen reader)
 *  - ไม่ decorative -> role="img" + aria-label="สถานะ: <ข้อความ>" (accessible name ต้องไม่ว่าง)
 */

const FIXTURE = path.resolve(__dirname, "fixtures", "andon-a11y-fixture.php");
const USERNAME = "e2e_andon_a11y";
const PASSWORD = "E2eAndonA11y!2026";

async function loginAsAdmin(page: Page) {
  const response = await page.request.post("/api/login", {
    data: { username: USERNAME, password: PASSWORD },
    headers: { "Content-Type": "application/json" },
  });
  const body = await response.json();
  expect(response.ok(), `login HTTP ${response.status()}: ${JSON.stringify(body)}`).toBe(true);
  expect(body.success, "admin login").toBe(true);

  const cookies = response.headers()["set-cookie"];
  if (cookies) {
    const list = Array.isArray(cookies) ? cookies : [cookies];
    for (const cookie of list) {
      const [pair] = cookie.split(";");
      const [name, value] = pair.split("=");
      await page.context().addCookies([
        { name: name.trim(), value: value.trim(), domain: "localhost", path: "/" },
      ]);
    }
  }
}

async function workOrderIds(page: Page): Promise<number[]> {
  const res = await page.request.get("/api/v1/repair.php?limit=10");
  expect(res.ok(), "โหลดรายการใบงาน").toBeTruthy();
  const body = await res.json();
  const items = Array.isArray(body?.items) ? body.items : Array.isArray(body) ? body : [];
  return items.map((it: { id?: number }) => Number(it?.id)).filter((n: number) => n > 0);
}

/** ทุก .cmms-andon ต้องอยู่ในสัญญา: decorative ซ่อน หรือ role=img มีชื่อ */
async function assertLampContract(page: Page, context: string) {
  const lamps = page.locator(".cmms-andon");
  const count = await lamps.count();
  expect(count, `${context}: ต้องมี AndonLamp อย่างน้อย 1 ตัว`).toBeGreaterThan(0);

  for (let i = 0; i < count; i++) {
    const el = lamps.nth(i);
    const role = await el.getAttribute("role");
    const hidden = await el.getAttribute("aria-hidden");
    const label = await el.getAttribute("aria-label");

    if (role === "img") {
      expect(hidden, `${context} lamp#${i}: role=img ต้องไม่ถูกซ่อน`).not.toBe("true");
      expect((label ?? "").trim(), `${context} lamp#${i}: role=img ต้องมี accessible name`).not.toBe("");
      await expect(el, `${context} lamp#${i}: ต้องมี accessible name`).toHaveAccessibleName(/สถานะ:/);
    } else {
      expect(hidden, `${context} lamp#${i}: decorative ต้อง aria-hidden="true"`).toBe("true");
      expect(label, `${context} lamp#${i}: decorative ต้องไม่มี aria-label`).toBeNull();
      expect(role, `${context} lamp#${i}: decorative ต้องไม่มี role`).toBeNull();
    }
  }
}

test.describe("AndonLamp — a11y", () => {
  test.beforeAll(() => {
    execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
  });

  test.afterAll(() => {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  });

  test("andon-board: decorative ถูกซ่อน และ lamp ที่ role=img มีชื่อ", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/andon-board");
    await page.waitForLoadState("networkidle");

    await expect(page.locator(".cmms-andon").first()).toBeVisible({ timeout: 15_000 });

    const decorative = page.locator('.cmms-andon[aria-hidden="true"]');
    expect(await decorative.count(), "andon-board ต้องมี decorative lamp").toBeGreaterThan(0);

    // decorative ต้องไม่ถูก expose เป็น img ใน accessibility tree
    expect(
      await decorative.evaluateAll((els) => els.every((e) => !e.getAttribute("role") && !e.getAttribute("aria-label")))
    ).toBe(true);
    expect(await page.getByRole("img", { name: /สถานะ:/ }).count(), "decorative ต้องไม่ถูกนับเป็น role=img").toBe(
      await page.locator('.cmms-andon[role="img"]').count()
    );

    await assertLampContract(page, "andon-board");
  });

  test("repair/view: lamp สถานะใบงานยังมี accessible name", async ({ page }) => {
    await loginAsAdmin(page);
    const ids = await workOrderIds(page);
    expect(ids.length, "ต้องมีใบงานใน seed").toBeGreaterThan(0);

    await page.goto(`/repair/view?id=${ids[0]}`);
    await expect(page.locator(".cmms-andon").first()).toBeVisible({ timeout: 15_000 });

    // หน้านี้สถานะถูกแสดงเป็นข้อความ StatusChip อยู่แล้ว — lamp จึงอาจเป็น decorative
    // (ซ่อน) หรือ role=img (มีชื่อ) ก็ได้; assertLampContract บังคับสัญญาทั้งสองทาง
    await assertLampContract(page, "repair/view");
  });

  test("workforce/conflicts: lamp ที่แสดงผลมีชื่อ/ซ่อนถูกต้อง", async ({ page }) => {
    await loginAsAdmin(page);
    const ids = await workOrderIds(page);
    expect(ids.length, "ต้องมีใบงานใน seed").toBeGreaterThan(0);

    await page.goto("/workforce/conflicts");
    await page.waitForLoadState("networkidle");

    // หน้านี้แสดง lamp หลังตรวจความพร้อมของใบงาน — ลองไล่ id จนกว่าจะมีผล
    let lampsVisible = false;
    for (const id of ids.slice(0, 5)) {
      await page.locator("#cf-wo").fill(String(id));
      await page.getByRole("button", { name: "ตรวจสอบ", exact: true }).click();
      try {
        await expect(page.locator(".cmms-andon").first()).toBeVisible({ timeout: 8_000 });
        lampsVisible = true;
        break;
      } catch {
        // ใบงานนี้อาจไม่มีข้อมูล readiness — ลองใบถัดไป
      }
    }
    expect(lampsVisible, "workforce/conflicts ต้องแสดง AndonLamp หลังตรวจใบงาน").toBe(true);

    await assertLampContract(page, "workforce/conflicts");
  });
});
