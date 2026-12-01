import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const FIXTURE = path.join(__dirname, "fixtures", "animated-dialog-a11y-fixture.php");
const USERNAME = "e2e_sig_a11y";
const PASSWORD = "E2eSigA11y!2026";
const WO_NO = `E2E-SIG-${Date.now().toString().slice(-8)}`;
const BASE_HOST = new URL(process.env.E2E_BASE_URL ?? "http://localhost:3001").hostname;

test.use({ serviceWorkers: "block" });
test.describe.configure({ mode: "serial" });

test.beforeAll(() => {
  const out = execFileSync("php", [FIXTURE, "up", USERNAME, PASSWORD, WO_NO], { encoding: "utf8" });
  console.log(`[setup] ${out.trim()}`);
});

test.afterAll(() => {
  try {
    const out = execFileSync("php", [FIXTURE, "down", USERNAME, WO_NO], { encoding: "utf8" });
    console.log(`[teardown] ${out.trim()}`);
  } catch (e) {
    console.log(`[teardown] failed: ${String(e)}`);
  }
});

async function login(page: Page) {
  const res = await page.request.post("/api/login", {
    data: { username: USERNAME, password: PASSWORD },
    headers: { "Content-Type": "application/json" },
  });
  const body = await res.json();
  expect(res.ok(), `login HTTP ${res.status()}: ${JSON.stringify(body)}`).toBe(true);
  expect(body.success, "temp admin login").toBe(true);

  const cookies = res.headers()["set-cookie"];
  if (cookies) {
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
}

test.describe("SignatureField — a11y (close-task modal on my_tasks)", () => {
  test("fieldset/legend group, live region, keyboard clear, dataURL payload", async ({ page }) => {
    await login(page);
    await page.goto("/repair/my_tasks?tab=in_progress");
    await page.waitForLoadState("networkidle");

    const trigger = page.getByRole("button", { name: `ปิดใบงานซ่อม ${WO_NO}` });
    await expect(trigger, "ต้องเห็นปุ่มปิดใบงานของ WO ที่ fixture สร้าง").toBeVisible();
    await trigger.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const canvas = dialog.locator("#mytasks-signature-canvas");
    await expect(canvas).toBeAttached({ timeout: 10_000 });
    await canvas.scrollIntoViewIfNeeded();
    await expect(canvas).toBeVisible();

    const fieldset = dialog.locator("#mytasks-signature");
    await expect(fieldset).toBeAttached();
    await expect(fieldset.locator("legend")).toHaveText(/ลายเซ็นผู้รับมอบงาน/);

    const liveRegion = dialog.locator("#mytasks-signature-status");
    await expect(liveRegion).toHaveAttribute("aria-live", "polite");
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + 20, box!.y + 20);
    await page.mouse.down();
    await page.mouse.move(box!.x + 80, box!.y + 40, { steps: 5 });
    await page.mouse.up();

    await expect(liveRegion).toHaveText("ลงนามแล้ว");

    const dataUrl = await canvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL("image/png"));
    expect(dataUrl.startsWith("data:image/png")).toBe(true);

    const clearButton = dialog.getByRole("button", { name: "ล้างลายเซ็น" });
    await clearButton.focus();
    await expect(clearButton).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(liveRegion).toHaveText("ล้างลายเซ็นแล้ว");
  });
});
