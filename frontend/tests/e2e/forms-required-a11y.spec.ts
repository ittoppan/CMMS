import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * ฟอร์มตัวแทน: users/create
 *
 * ตรวจเฉพาะสัญญา a11y ของช่องบังคับ:
 * - control ต้องมี aria-required="true"
 * - accessible name ต้องมาจาก <label htmlFor> จริง
 * - ดาว * ต้องไม่หลุดเข้า accessible name (เป็น aria-hidden)
 *
 * ใช้ admin ชั่วคราวที่ fixture สร้าง/ลบให้ เพราะหน้า users/create อยู่ใต้สิทธิ์ผู้ดูแลระบบ
 */

const FIXTURE = path.resolve(__dirname, "fixtures", "tpl-admin-fixture.php");
const USERNAME = "e2e_forms_a11y";
const PASSWORD = "E2eFormsA11y!2026";

const REQUIRED_FIELDS = [
  "create-username",
  "create-full-name",
  "create-employee-code",
  "create-password",
] as const;

const normalize = (value: string) => value.replace(/\s+/g, " ").trim();

async function loginAsAdmin(page: Page) {
  const response = await page.request.post("/api/login", {
    data: { username: USERNAME, password: PASSWORD },
    headers: { "Content-Type": "application/json" },
  });
  const body = await response.json();
  expect(response.ok(), `login HTTP ${response.status()}: ${JSON.stringify(body)}`).toBe(true);
  expect(body.success, "e2e_admin login").toBe(true);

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

  await page.goto("/users/create");
  await page.waitForLoadState("networkidle");
}

test.describe("users/create — required fields a11y", () => {
  test.beforeAll(() => {
    execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
  });

  test.afterAll(() => {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  });

  test("ช่องบังคับทุกช่องมี accessible name และ aria-required", async ({ page }) => {
    await loginAsAdmin(page);

    for (const id of REQUIRED_FIELDS) {
      const control = page.locator(`#${id}`);
      const label = page.locator(`label[for="${id}"]`);

      await expect(control, `${id} ต้องแสดงอยู่`).toBeVisible();
      await expect(label, `${id} ต้องมี label ที่ผูกด้วย htmlFor`).toHaveCount(1);
      await expect(control, `${id} ต้องประกาศ aria-required`).toHaveAttribute(
        "aria-required",
        "true"
      );

      const visibleLabel = normalize(await label.innerText());
      const expectedName = normalize(visibleLabel.replace("*", ""));

      expect(expectedName, `${id} ต้องมีชื่อจาก label`).not.toBe("");
      await expect(control, `${id} accessible name ต้องตรงกับ label`).toHaveAccessibleName(
        expectedName
      );
      await expect(control, `${id} ต้องไม่นำ * เข้า accessible name`).not.toHaveAccessibleName(
        /\*/
      );
    }

    // ตัวควบคุมที่ไม่บังคับต้องไม่ถูกประกาศ required
    await expect(page.locator("#create-email")).not.toHaveAttribute("aria-required", "true");
  });
});
