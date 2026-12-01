import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

/**
 * วิธีตรวจ accessibility ของตารางแบบอัตโนมัติ
 *
 * 1) ใช้ @axe-core/playwright รันกฎ WCAG บนหน้าที่มี DataTable
 *    - ตรวจ aria-sort บน th ที่เรียงได้
 *    - ตรวจ accessible name ของ checkbox / action buttons
 *    - ตรวจ caption, scope, contrast ฯลฯ
 *
 * 2) เพิ่ม assertion เฉพาะจุดที่ axe ไม่ครอบ (เช่น aria-sort ต้องเป็น
 *    ascending/descending/none ไม่ใช่ค่าว่าง, accessible name ต้องไม่ใช่ row.id ภายใน)
 *
 * รัน: npx playwright test tests/e2e/table-a11y.spec.ts
 * (ต้องมี server บน :3001 และ .e2e-auth.json จาก global setup)
 */

test.describe("DataTable — automated a11y", () => {
  test.skip(!hasCreds(), "ต้องมี credentials (global setup)");

  test.beforeEach(async ({ page }) => {
    const c = e2eCreds();
    const res = await page.request.post("/api/login", {
      data: { username: c.username, password: c.password },
      headers: { "Content-Type": "application/json" },
    });
    expect(res.ok()).toBeTruthy();
    const cookies = res.headers()["set-cookie"];
    if (cookies) {
      const list = Array.isArray(cookies) ? cookies : [cookies];
      for (const cookie of list) {
        const [pair] = cookie.split(";");
        const [name, value] = pair.split("=");
        await page.context().addCookies([{ name: name.trim(), value: value.trim(), domain: "localhost", path: "/" }]);
      }
    }
  });

  test("/repair table has no axe violations and valid sort a11y", async ({ page }) => {
    await page.goto("/repair");
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

    // aria-sort บน th ที่เรียงได้ต้องเป็นค่าที่ถูกต้อง
    const sortableHeaders = page.locator("th[aria-sort]");
    const count = await sortableHeaders.count();
    if (count > 0) {
      for (let i = 0; i < count; i++) {
        const v = await sortableHeaders.nth(i).getAttribute("aria-sort");
        expect(["ascending", "descending", "none"]).toContain(v);
      }
    }

    // checkbox เลือกแถวต้องมี accessible name ที่ไม่ว่าง
    const checkboxes = page.getByRole("checkbox", { name: /เลือกแถว/ });
    const cbCount = await checkboxes.count();
    for (let i = 0; i < cbCount; i++) {
      const name = await checkboxes.nth(i).getAttribute("aria-label");
      expect(name, "checkbox ต้องมี aria-label").toBeTruthy();
      expect(name).not.toMatch(/เลือกแถว\s*$/);
    }

    // action buttons ในแถวต้องมี accessible name ที่ไม่ว่าง
    const rowButtons = page.locator("tbody button, tbody [role='button']");
    const btnCount = await rowButtons.count();
    for (let i = 0; i < btnCount; i++) {
      const el = rowButtons.nth(i);
      const name = (await el.getAttribute("aria-label")) ?? (await el.textContent())?.trim() ?? "";
      expect(name, `button แถวที่ ${i} ต้องมีชื่อ`).not.toBe("");
    }
  });

  test("/repair/view table has no axe violations and valid header scope", async ({ page }) => {
    const res = await page.request.get("/api/v1/repair.php?limit=10");
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    const items = Array.isArray(body?.items) ? body.items : Array.isArray(body) ? body : [];
    const id = items.map((it: { id?: number }) => Number(it?.id)).find((n: number) => n > 0);
    expect(id, "ต้องมีใบงานใน seed").toBeTruthy();

    await page.goto(`/repair/view?id=${id}`);
    await page.waitForLoadState("networkidle");

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);

    // ทุก th ในตารางต้องมี scope="col"
    const headers = page.locator("table th");
    const hCount = await headers.count();
    for (let i = 0; i < hCount; i++) {
      const scope = await headers.nth(i).getAttribute("scope");
      expect(scope, `th ที่ ${i} ต้องมี scope=col`).toBe("col");
    }
  });
});