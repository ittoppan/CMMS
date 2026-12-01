import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * /repair/edit — Contaminate Checking combobox regression
 *
 * For a completed work order the field must not be disabled. It must also
 * expose the visible label as its accessible name and actually update the
 * displayed value when an option is chosen.
 */

const FIXTURE = path.resolve(__dirname, "fixtures", "repair-edit-contaminate-fixture.php");
const USERNAME = "e2e_contam_combo";
const PASSWORD = "E2eContamCombo!2026";
const WO_NO = `E2E-CONTAM-${Date.now().toString().slice(-8)}`;
const BASE_HOST = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3001").hostname;

let woId = 0;

test.use({ serviceWorkers: "block" });

test.beforeAll(() => {
  const out = execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD, WO_NO], {
    encoding: "utf8",
  });
  const match = /(?:^|\s)id=(\d+)/.exec(out);
  if (!match) throw new Error(`fixture did not return a repair id: ${out}`);
  woId = Number(match[1]);
});

test.afterAll(() => {
  try {
    execFileSync("php", [FIXTURE, "down", USERNAME], { encoding: "utf8" });
  } catch (error) {
    console.log(`[teardown] failed: ${String(error)}`);
  }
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

test("combobox การปนเปื้อนของงานที่ซ่อมเสร็จแล้วใช้งานได้และเลือกค่าได้", async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto(`/repair/edit?id=${woId}`);

  const statusCombo = page.locator("#wo-edit-status");
  await expect(statusCombo, "ต้องโหลดใบงานสถานะซ่อมเสร็จแล้ว").toContainText("ซ่อมเสร็จแล้ว", {
    timeout: 15_000,
  });

  const contamCombo = page.locator("#wo-edit-contam");
  await expect(contamCombo).toBeVisible();
  await expect(contamCombo, "combobox ต้องไม่ถูก disable เมื่อปิดงาน").toBeEnabled();

  const label = page.locator('label[for="wo-edit-contam"]');
  await expect(label).toHaveCount(1);
  const labelName = (await label.innerText()).replace(/\s+/g, " ").replace(/\*/g, "").trim();
  expect(labelName).toContain("Contaminate Checking");
  await expect(contamCombo, "accessible name ต้องมาจาก label").toHaveAccessibleName(labelName);

  await expect(contamCombo).toContainText("ยังไม่ตรวจ");
  await contamCombo.click();
  await page.getByRole("option", { name: "ไม่พบการปนเปื้อน (ผ่าน)" }).click();

  await expect(contamCombo, "ค่าที่แสดงต้องเปลี่ยนตามตัวเลือก").toContainText(
    "ไม่พบการปนเปื้อน (ผ่าน)"
  );
  await expect(contamCombo).not.toContainText("ยังไม่ตรวจ");
});
