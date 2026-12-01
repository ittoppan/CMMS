import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = path.resolve(__dirname, "fixtures", "tpl-admin-fixture.php");
const USERNAME = "e2e_rca_new_a11y";
const PASSWORD = "E2eRcaNewA11y!2026";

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

  await page.goto("/rca/new");
  await page.waitForLoadState("networkidle");
}

test.describe("rca/new — required fields a11y", () => {
  test.beforeAll(() => {
    execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD], { encoding: "utf8" });
  });

  test.afterAll(() => {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  });

  test("required textarea and select expose required state in accessibility tree", async ({ page }) => {
    await loginAsAdmin(page);

    // Required textarea: accessible name must be the label without the visual "*"
    const textarea = page.getByRole("textbox", { name: "รายละเอียดเหตุการณ์", required: true } as any);
    await expect(textarea, "required textarea must be exposed as required in a11y tree").toBeVisible();
    await expect(textarea).toHaveAccessibleName("รายละเอียดเหตุการณ์");

    // Required selects: exposed as required in the a11y tree
    for (const name of ["เครื่องจักร", "ความรุนแรง"]) {
      const select = page.getByRole("combobox", { name, required: true } as any);
      await expect(select, `${name} required select must be exposed as required in a11y tree`).toBeVisible();
    }
  });
});
