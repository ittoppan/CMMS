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

test.describe("Navigation — a11y", () => {
  test("skip link moves focus to #cmms-main-scroll", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");

    const skipLink = page.locator('a[href="#cmms-main-scroll"]');
    await expect(skipLink).toBeAttached();
    await skipLink.focus();
    await expect(skipLink).toBeFocused();

    await page.keyboard.press("Enter");

    await expect(page.locator("#cmms-main-scroll")).toBeFocused();
  });

  test("document.title updates per route", async ({ page }) => {
    await login(page);

    await page.goto("/dashboard");
    await expect(page).toHaveTitle(/Dashboard.*CMMS-TOPPAN/);

    await page.goto("/repair");
    await expect(page).toHaveTitle(/ซ่อม.*CMMS-TOPPAN/);
  });

  test("focus lands on main after a client-side navigation", async ({ page }) => {
    await login(page);
    await page.goto("/dashboard");

    const repairLink = page.locator('a[href="/repair"]').first();
    await expect(repairLink).toBeVisible();
    await repairLink.click();

    await page.waitForURL("**/repair");
    await expect(page.locator("#cmms-main-scroll")).toBeFocused({ timeout: 10_000 });
    await expect(page).toHaveTitle(/ซ่อม.*CMMS-TOPPAN/);
  });
});
