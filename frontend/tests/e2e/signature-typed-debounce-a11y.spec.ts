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

test.describe("SignatureField typed name — debounce a11y", () => {
  test("live region does not announce every keystroke; announces after typing stops", async ({ page }) => {
    await login(page);
    const id = await workOrderId(page);
    await page.goto(`/repair/edit?id=${id}`);
    await page.waitForLoadState("networkidle");

    const input = page.locator("#wo-edit-receiver-signature-typed-name");
    await input.scrollIntoViewIfNeeded();
    await expect(input).toBeVisible();

    const status = page.locator("#wo-edit-receiver-signature-status");

    // Initial status before typing
    await expect(status).toHaveText("ยังไม่ได้ลงนาม");

    // Type character-by-character with short delay (< 400ms debounce)
    // so the live region should NOT announce during rapid typing
    await input.type("A", { delay: 50 });
    await page.waitForTimeout(100);
    // Status should still be the initial value (debounce hasn't fired)
    await expect(status).toHaveText("ยังไม่ได้ลงนาม");

    await input.type("B", { delay: 50 });
    await page.waitForTimeout(100);
    // Still debouncing — no announcement yet
    await expect(status).toHaveText("ยังไม่ได้ลงนาม");

    // Stop typing and wait for debounce to fire (400ms + margin)
    await page.waitForTimeout(500);
    await expect(status).toHaveText("พิมพ์ชื่อแล้ว: AB");
  });
});
