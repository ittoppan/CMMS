import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = path.resolve(__dirname, "fixtures", "tpl-admin-fixture.php");
const USERNAME = "e2e_docs_a11y";
const PASSWORD = "E2eDocsA11y!2026";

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

  await page.goto("/documents/create");
  await page.waitForLoadState("networkidle");
}

test.describe("documents/create — required SelectTrigger a11y", () => {
  test.beforeAll(() => {
    execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
  });

  test.afterAll(() => {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  });

  test("required SelectTrigger มี accessible name และ aria-required", async ({ page }) => {
    await loginAsAdmin(page);

    const trigger = page.locator('button[aria-required="true"]');
    await expect(trigger, "ต้องมี SelectTrigger ที่ required").toHaveCount(1);
    await expect(trigger, "aria-required ต้องเป็น true").toHaveAttribute("aria-required", "true");
    await expect(trigger, "accessible name ต้องตรงกับ label").toHaveAccessibleName("ประเภทเอกสาร");
  });
});