import { expect, test } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

/**
 * /repair/assign — คอลัมน์ "รูปปัญหา"
 *
 * ตรวจว่า:
 *  1) ตารางมีหัวคอลัมน์รูปปัญหา และทุกแถวมีช่องรูป (thumbnail หรือ placeholder)
 *  2) thumbnail ที่มีอยู่โหลดสำเร็จจริง (naturalWidth > 0)
 *  3) คลิก thumbnail แล้วเปิด dialog พรีวิวรูปได้
 *
 * รัน: npx playwright test tests/e2e/repair-assign-photo.spec.ts
 */

test.describe("repair/assign — problem photo column", () => {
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

  test("table renders a photo slot per row and opens the preview", async ({ page }) => {
    await page.goto("/repair/assign");
    await page.waitForLoadState("networkidle");

    const table = page.locator(".cmms-ui-table").first();
    await expect(table).toBeVisible({ timeout: 20_000 });

    // หัวคอลัมน์ (ไทย) — ตรงกับ PageHeader ก่อนหน้า
    await expect(table.getByRole("columnheader", { name: "รูปปัญหา" })).toBeVisible();

    const rows = table.locator("tbody tr");
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    const thumbs = table.getByRole("button", { name: /^ดูรูปปัญหา/ });
    const placeholders = table.getByRole("img", { name: /^ไม่มีรูปปัญหาของ/ });
    expect(await thumbs.count() + await placeholders.count()).toBeGreaterThanOrEqual(rowCount);

    const thumbCount = await thumbs.count();
    if (thumbCount > 0) {
      // รูปที่ API ส่งมาต้องโหลดได้จริง (ไฟล์มีอยู่บนดิสก์)
      const broken = await table.locator('button[aria-label^="ดูรูปปัญหา"] img').evaluateAll(
        (imgs) => imgs.filter((img) => (img as HTMLImageElement).naturalWidth === 0).length
      );
      expect(broken, "มี thumbnail ที่โหลดไม่ขึ้น").toBe(0);

      await thumbs.first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("img")).toBeVisible();
      await page.getByRole("dialog").getByRole("button", { name: "ปิด", exact: true }).last().click();
      await expect(dialog).toBeHidden();
    }
  });
});
