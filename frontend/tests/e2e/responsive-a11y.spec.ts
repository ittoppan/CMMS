import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = path.resolve(__dirname, "fixtures", "tpl-admin-fixture.php");
const USERNAME = "e2e_resp_a11y";
const PASSWORD = "E2eRespA11y!2026";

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

async function assertHiddenFromA11y(locator: ReturnType<Page["locator"]>, label: string) {
  const count = await locator.count();
  for (let i = 0; i < count; i++) {
    const el = locator.nth(i);
    await expect(el, `${label} #${i} ต้องซ่อน`).toBeHidden();

    const display = await el.evaluate((node) => getComputedStyle(node).display);
    expect(display, `${label} #${i} ต้อง display:none`).toBe("none");

    // display:none removes the subtree from the accessibility tree as well.
    await expect(el.getByRole("button"), `${label} #${i} ต้องไม่มีปุ่มใน accessibility tree`).toHaveCount(0);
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

test.describe("Responsive views — a11y", () => {
  test.beforeAll(() => {
    execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
  });

  test.afterAll(() => {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  });

  test("audit-log hides the opposite responsive side at 390 and 1440", async ({ page }) => {
    await loginAsAdmin(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/audit-log");
    await page.waitForLoadState("networkidle");
    const desktopOnly = page.locator('[class*="md:block"][class*="hidden"]');
    expect(await desktopOnly.count()).toBeGreaterThan(0);
    await assertHiddenFromA11y(desktopOnly, "audit-log desktop-only @390");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const mobileOnly = page.locator('[class*="md:hidden"]');
    expect(await mobileOnly.count()).toBeGreaterThan(0);
    await assertHiddenFromA11y(mobileOnly, "audit-log mobile-only @1440");
  });

  test("supervisor/queue hides the opposite responsive side at 390 and 1440", async ({ page }) => {
    await loginAsAdmin(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/supervisor/queue");
    await page.waitForLoadState("networkidle");
    const desktopOnly = page.locator('[class*="lg:block"][class*="hidden"]');
    expect(await desktopOnly.count()).toBeGreaterThan(0);
    await assertHiddenFromA11y(desktopOnly, "supervisor/queue desktop-only @390");

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const mobileOnly = page.locator('[class*="lg:hidden"]');
    expect(await mobileOnly.count()).toBeGreaterThan(0);
    await assertHiddenFromA11y(mobileOnly, "supervisor/queue mobile-only @1440");
  });

  test("repair/view hides the opposite responsive side at 390 and 1440", async ({ page }) => {
    await loginAsAdmin(page);
    const id = await workOrderId(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/repair/view?id=${id}`);
    await page.waitForLoadState("networkidle");
    const desktopOnly = page.locator('[class*="md:block"][class*="hidden"]');
    if (await desktopOnly.count() > 0) {
      await assertHiddenFromA11y(desktopOnly, "repair/view desktop-only @390");
    }

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await page.waitForLoadState("networkidle");
    const mobileOnly = page.locator('[class*="md:hidden"]');
    if (await mobileOnly.count() > 0) {
      await assertHiddenFromA11y(mobileOnly, "repair/view mobile-only @1440");
    }
  });
});