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

test.describe("SignatureField typed name — a11y", () => {
  test("repair/edit: พิมพ์ชื่อได้ PNG data URL, สถานะ debounce, fieldset/aria-describedby", async ({ page }) => {
    await login(page);
    const id = await workOrderId(page);
    await page.goto(`/repair/edit?id=${id}`);
    await page.waitForLoadState("networkidle");

    const fieldset = page.locator("fieldset", { has: page.locator("legend", { hasText: "ลายเซ็นผู้แจ้ง" }) });
    await expect(fieldset).toBeVisible();
    await expect(fieldset).toHaveAttribute("aria-describedby", /hint|status/);

    const input = page.locator("#wo-edit-receiver-signature-typed-name");
    await input.scrollIntoViewIfNeeded();
    await input.fill("ทดสอบชื่อ");

    // debounce: รอให้สถานะอัปเดตหลังหยุดพิมพ์
    await page.waitForTimeout(600);
    const status = page.locator("#wo-edit-receiver-signature-status");
    await expect(status).toHaveText("พิมพ์ชื่อแล้ว: ทดสอบชื่อ");

    const canvas = page.locator("#wo-edit-receiver-signature-canvas");
    const dataUrl = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    expect(dataUrl.startsWith("data:image/png")).toBe(true);
  });
});