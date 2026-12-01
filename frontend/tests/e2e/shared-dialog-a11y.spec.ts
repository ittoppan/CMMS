import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * Shared Dialog (components/ui/dialog.tsx)
 *
 * Two contracts:
 * 1. When `description` is provided, aria-describedby must resolve to the
 *    visible description element (not a dangling Radix id).
 * 2. When it is omitted, the dialog must not trigger Radix's
 *    "Missing Description" console warning.
 *
 * The routes use real call sites rather than a test-only page, so the same
 * component code that ships is exercised.
 */

const FIXTURE = path.resolve(__dirname, "fixtures", "tpl-admin-fixture.php");
const USERNAME = "e2e_shared_dialog";
const PASSWORD = "E2eSharedDialog!2026";
const BASE_HOST = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3001").hostname;

test.use({ serviceWorkers: "block" });

test.beforeAll(() => {
  execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
});

test.afterAll(() => {
  execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
});

async function loginAsAdmin(page: Page) {
  const response = await page.request.post("/api/login", {
    data: { username: USERNAME, password: PASSWORD },
    headers: { "Content-Type": "application/json" },
  });
  const body = await response.json();
  expect(response.ok(), `login HTTP ${response.status()}: ${JSON.stringify(body)}`).toBe(true);
  expect(body.success, "admin login").toBe(true);

  const cookies = response.headers()["set-cookie"];
  if (!cookies) return;
  for (const cookie of Array.isArray(cookies) ? cookies : [cookies]) {
    const [pair] = cookie.split(";");
    const eq = pair.indexOf("=");
    if (eq < 0) continue;
    await page.context().addCookies([
      {
        name: pair.slice(0, eq).trim(),
        value: pair.slice(eq + 1).trim(),
        domain: BASE_HOST,
        path: "/",
      },
    ]);
  }
}

test("described Dialog: aria-describedby resolves to the visible description", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto("/assets");
  await expect(page.locator("main")).toBeVisible();

  await page.getByRole("button", { name: "บันทึกมุมมอง", exact: true }).first().click();
  const dialog = page.getByRole("dialog", { name: "บันทึกมุมมองใหม่" });
  await expect(dialog).toBeVisible();

  const describedBy = await dialog.getAttribute("aria-describedby");
  expect(describedBy, "described Dialog ต้องมี aria-describedby").toBeTruthy();

  const resolved = await page.evaluate((value) => {
    return value
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => {
        const el = document.getElementById(id);
        return el ? (el.textContent ?? "").trim() : null;
      });
  }, describedBy!);

  expect(resolved, "ทุก id ใน aria-describedby ต้องชี้ไปยัง element ที่มีอยู่").not.toContain(null);
  expect(resolved.join(" "), "description ต้องเป็นข้อความที่ผู้ใช้เห็น").toContain(
    "บันทึกตัวกรองและคำค้นหาปัจจุบัน"
  );
  await expect(dialog).toHaveAccessibleDescription(/บันทึกตัวกรองและคำค้นหาปัจจุบัน/);
});

test("undescribed Dialog: no missing-description warning and no dangling aria-describedby", async ({
  page,
}) => {
  const missingDescriptionWarnings: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "warning" && message.type() !== "error") return;
    const text = message.text();
    if (/missing\s+[`'"]?description/i.test(text) || /aria-describedby/i.test(text)) {
      missingDescriptionWarnings.push(`${message.type()}: ${text}`);
    }
  });

  await loginAsAdmin(page);
  await page.goto("/spare_parts/stock_take");
  await expect(page.locator("main")).toBeVisible();

  await page.getByRole("button", { name: "สร้างรอบนับใหม่", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "สร้างรอบนับสต็อกใหม่" });
  await expect(dialog).toBeVisible();

  expect(await dialog.getAttribute("aria-describedby")).toBeFalsy();
  expect(missingDescriptionWarnings, "undescribed Dialog ต้องไม่เตือน Missing Description").toEqual(
    []
  );
});
