import { expect, test, type Page } from "@playwright/test";
import { e2eCreds } from "./creds";

async function login(page: Page) {
  const { username, password } = e2eCreds();
  test.skip(!username || !password, "E2E credentials unavailable");

  const response = await page.request.post("/api/login", {
    data: { username, password },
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

async function workOrderId(page: Page): Promise<number> {
  const res = await page.request.get("/api/v1/repair.php?limit=10");
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const items = Array.isArray(body?.items) ? body.items : Array.isArray(body) ? body : [];
  const id = items.map((it: { id?: number }) => Number(it?.id)).find((n: number) => n > 0);
  expect(id, "ต้องมีใบงานใน seed").toBeTruthy();
  return id as number;
}

test.describe("SignatureField — no-op tap regression", () => {
  test("pointerdown/pointerup without movement does not sign; real stroke does", async ({ page }) => {
    await login(page);
    const id = await workOrderId(page);
    await page.goto(`/repair/edit?id=${id}`);
    await page.waitForLoadState("networkidle");

    const canvas = page.locator("#wo-edit-receiver-signature-canvas");
    await expect(canvas).toBeVisible();
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    const liveRegion = page.locator("#wo-edit-receiver-signature-status");

    // 1) Tap without movement — should NOT set signed status
    await page.mouse.move(box!.x + 40, box!.y + 30);
    await page.mouse.down();
    await page.mouse.up();
    // Give a brief moment for any async state update
    await page.waitForTimeout(100);
    // Status should remain "ยังไม่ได้ลงนาม" (not "ลงนามแล้ว")
    await expect(liveRegion).not.toHaveText("ลงนามแล้ว");

    // 2) Real stroke — should set signed status
    await page.mouse.move(box!.x + 20, box!.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + 80, box!.y + 40, { steps: 5 });
    await page.mouse.up();

    await expect(liveRegion).toHaveText("ลงนามแล้ว");
  });
});