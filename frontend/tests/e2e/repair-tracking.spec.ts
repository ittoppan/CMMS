import { expect, test } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

/**
 * /repair/tracking — คอลัมน์รูปปัญหา + รูปช่างผู้รับผิดชอบ
 *
 * ตรวจว่า:
 *  1) ตารางมีหัวคอลัมน์ "รูปปัญหา" และทุกแถวมีช่องรูป (thumbnail หรือ placeholder)
 *  2) thumbnail ที่มีอยู่โหลดสำเร็จ (naturalWidth > 0)
 *  3) คอลัมน์ "ช่างผู้รับผิดชอบ" มี avatar (รูปจริงหรือ initial) ต่อแถวที่มอบหมายแล้ว
 *
 * รัน: npx playwright test tests/e2e/repair-tracking.spec.ts
 */

test.describe("repair/tracking — problem photo + technician avatar", () => {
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

  test("table shows a photo slot per row and technician avatars", async ({ page }) => {
    await page.goto("/repair/tracking");
    await page.waitForLoadState("networkidle");

    const table = page.locator(".cmms-card-table").first();
    await expect(table).toBeVisible({ timeout: 20_000 });

    await expect(table.getByRole("columnheader", { name: "รูปปัญหา" })).toBeVisible();
    await expect(table.getByRole("columnheader", { name: "ช่างผู้รับผิดชอบ" })).toBeVisible();

    const rows = table.locator("tbody tr");
    const rowCount = await rows.count();
    expect(rowCount).toBeGreaterThan(0);

    const thumbs = table.getByRole("button", { name: /^ดูรูปปัญหา/ });
    const placeholders = table.getByRole("img", { name: /^ไม่มีรูปปัญหาของ/ });
    expect((await thumbs.count()) + (await placeholders.count())).toBeGreaterThanOrEqual(rowCount);

    if ((await thumbs.count()) > 0) {
      const broken = await table.locator('button[aria-label^="ดูรูปปัญหา"] img').evaluateAll(
        (imgs) => imgs.filter((img) => (img as HTMLImageElement).naturalWidth === 0).length
      );
      expect(broken, "มี thumbnail ที่โหลดไม่ขึ้น").toBe(0);

      await thumbs.first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.locator("img")).toBeVisible();
      await dialog.getByRole("button", { name: "ปิด", exact: true }).last().click();
      await expect(dialog).toBeHidden();
    }

    // ช่างผู้รับผิดชอบ: avatar (รูปจริงหรือ initial) หรือ "-" เมื่อยังไม่มอบหมาย
    const techCells = table.locator('td[data-label="ช่างผู้รับผิดชอบ"]');
    expect(await techCells.count()).toBe(rowCount);
    const assignedCells = await techCells.evaluateAll(
      (cells) => cells.filter((td) => (td.textContent ?? "").trim() !== "-").length
    );
    expect(assignedCells).toBeGreaterThan(0);
    const avatarCells = await techCells.evaluateAll(
      (cells) => cells.filter((td) => td.querySelector("span.rounded-full")).length
    );
    expect(avatarCells).toBe(assignedCells);
  });
});
