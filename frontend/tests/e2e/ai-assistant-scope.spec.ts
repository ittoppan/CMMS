import { expect, test } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

/**
 * API test: changing the Scope selector on an existing chat must be used for
 * that send and persisted back to the session.
 *
 * ก่อนแก้: send ใช้ scope เดิมของ session (row['scope']) ทับค่าที่ client ส่งมา
 * ทำให้เปลี่ยน Scope แล้วไม่มีผล. หลังแก้: ใช้ scope ที่ส่งมาและ UPDATE ลง session.
 */
test.describe("ai_assistant scope persistence", () => {
  test.skip(!hasCreds(), "ต้องมี credentials (global setup)");

  test("send uses the chosen scope and persists it on an existing session", async ({ page }) => {
    const c = e2eCreds();

    // login ผ่าน API (cookie จะถูกเก็บใน page.context())
    const login = await page.request.post("/api/login", {
      data: { username: c.username, password: c.password },
      headers: { "Content-Type": "application/json" },
    });
    expect(login.ok()).toBeTruthy();

    // CSRF token สำหรับ POST
    const csrfRes = await page.request.get("/api/v1/csrf.php");
    expect(csrfRes.ok()).toBeTruthy();
    const { csrf_token } = (await csrfRes.json()) as { csrf_token: string };
    expect(csrf_token).toBeTruthy();
    const headers = { "Content-Type": "application/json", "X-CSRF-Token": csrf_token };

    // เลือก scope ที่ผู้ใช้คนนี้มีสิทธิ์ และไม่ใช่ general
    const scopesRes = await page.request.get("/api/v1/ai_assistant.php?action=scopes");
    expect(scopesRes.ok()).toBeTruthy();
    const scopesBody = (await scopesRes.json()) as { scopes: { key: string; allowed: boolean }[] };
    const allowed = scopesBody.scopes.filter((s) => s.allowed).map((s) => s.key);
    const chosen = allowed.find((k) => k !== "general") || "general";

    // สร้าง session ด้วย scope เริ่มต้น general
    const createRes = await page.request.post("/api/v1/ai_assistant.php?action=session_create", {
      headers,
      data: { title: "e2e scope test", scope: "general" },
    });
    expect(createRes.ok()).toBeTruthy();
    const created = (await createRes.json()) as { session: { id: number; scope: string } };
    const sid = created.session.id;
    expect(created.session.scope).toBe("general");

    // ส่งข้อความพร้อม scope ใหม่บน session เดิม
    const sendRes = await page.request.post("/api/v1/ai_assistant.php?action=send", {
      headers,
      data: { session_id: sid, scope: chosen, message: "ทดสอบเปลี่ยน scope" },
    });
    expect(sendRes.ok()).toBeTruthy();

    // scope ของ session ต้องถูกบันทึกเป็นค่าที่เลือก
    const sessionsRes = await page.request.get("/api/v1/ai_assistant.php?action=sessions");
    expect(sessionsRes.ok()).toBeTruthy();
    const sessionsBody = (await sessionsRes.json()) as { sessions: { id: number; scope: string }[] };
    const saved = sessionsBody.sessions.find((s) => s.id === sid);
    expect(saved, "session ต้องยังอยู่").toBeTruthy();
    expect(saved!.scope).toBe(chosen);

    // cleanup
    await page.request.post("/api/v1/ai_assistant.php?action=session_delete", {
      headers,
      data: { session_id: sid },
    });
  });
});