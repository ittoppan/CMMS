import { expect, test, type Page } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

// service worker ของ PWA อาจ bypass page.route ทำให้ mock session ไม่ทำงาน
// (ทดสอบเฉพาะ UX ของ session จึงปิด SW เฉพาะไฟล์นี้)
test.use({ serviceWorkers: "block" });

const API_BASE = "http://localhost:8081";

const statusBody = (seconds: number) => ({
  success: true,
  user_id: 1,
  timeout_mins: 120,
  last_activity: Math.floor(Date.now() / 1000),
  server_time: Math.floor(Date.now() / 1000),
  expires_in_seconds: seconds,
});

async function loginViaApi(page: Page) {
  const creds = e2eCreds();
  const res = await page.request.post(`${API_BASE}/api/auth/login.php`, {
    data: { username: creds.username, password: creds.password },
  });
  expect(res.ok(), `login failed: ${res.status()} ${await res.text()}`).toBeTruthy();
}

test.describe("session expiry UX", () => {
  test("login page shows the expired-session reason", async ({ page }) => {
    await page.goto("/login?error=session_expired");
    await expect(page.getByText("เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้ง")).toBeVisible();
    await expect(page).toHaveURL(/\/login\?error=session_expired/);
  });

  test("near expiry shows a warning and renews the session", async ({ page }) => {
    test.skip(!hasCreds(), "set E2E_USERNAME/E2E_PASSWORD to run");
    await loginViaApi(page);

    // endpoint จริงต้องตอบสถานะ session ของผู้ใช้ที่ล็อกอินอยู่
    const realStatus = await page.request.get(`${API_BASE}/api/v1/session.php`);
    expect(realStatus.status()).toBe(200);
    const realJson = await realStatus.json();
    expect(realJson.success).toBe(true);
    expect(typeof realJson.timeout_mins).toBe("number");
    if (realJson.timeout_mins > 0) {
      expect(Number(realJson.expires_in_seconds)).toBeGreaterThan(0);
    }

    let calls = 0;
    await page.route("**/api/v1/session.php", async (route) => {
      calls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(statusBody(calls === 1 ? 240 : 7200)),
      });
    });

    await page.goto("/dashboard");
    await expect(page.getByText("เซสชันใกล้หมดอายุ")).toBeVisible({ timeout: 15_000 });

    const renewRequest = page.waitForRequest("**/api/v1/session.php");
    await page.getByRole("button", { name: "ต่ออายุเซสชัน" }).click();
    await renewRequest;
    await expect(page.getByText("เซสชันใกล้หมดอายุ")).toHaveCount(0, { timeout: 10_000 });
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  test("SESSION_EXPIRED returns to login with the expired message", async ({ page }) => {
    test.skip(!hasCreds(), "set E2E_USERNAME/E2E_PASSWORD to run");
    await loginViaApi(page);

    await page.route("**/api/v1/session.php", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({
          success: false,
          error: "เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้ง",
          code: "SESSION_EXPIRED",
        }),
      });
    });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?error=session_expired/, { timeout: 15_000 });
    await expect(page.getByText("เซสชันหมดอายุแล้ว กรุณาเข้าสู่ระบบอีกครั้ง")).toBeVisible();
  });
});
