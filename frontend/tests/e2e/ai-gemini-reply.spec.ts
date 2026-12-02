import { expect, test } from "@playwright/test";
import { e2eCreds, hasCreds } from "./creds";

test.describe("ai_assistant live gemini reply", () => {
  test.skip(!hasCreds(), "ต้องมี credentials (global setup)");

  test("send with scope general returns an ai reply for open-work question", async ({ page }) => {
    const c = e2eCreds();
    const login = await page.request.post("/api/login", {
      data: { username: c.username, password: c.password },
      headers: { "Content-Type": "application/json" },
    });
    expect(login.ok()).toBeTruthy();
    const csrfRes = await page.request.get("/api/v1/csrf.php");
    const { csrf_token } = (await csrfRes.json()) as { csrf_token: string };
    const headers = { "Content-Type": "application/json", "X-CSRF-Token": csrf_token };

    const createRes = await page.request.post("/api/v1/ai_assistant.php?action=session_create", {
      headers,
      data: { title: "e2e gemini check", scope: "general" },
    });
    const created = (await createRes.json()) as { session: { id: number; scope: string } };
    const sid = created.session.id;

    const sendRes = await page.request.post("/api/v1/ai_assistant.php?action=send", {
      headers,
      data: { session_id: sid, scope: "general", message: "มีงานค้างทั้งหมด 5 รายการตอนนี้มีงานค้างไหม" },
    });
    expect(sendRes.ok()).toBeTruthy();

    const text = await sendRes.text();
    const deltas: string[] = [];
    const lines = text.split("\n");
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const raw = t.replace(/^data:\s*/, "");
      try {
        const j = JSON.parse(raw);
        if (j.delta) deltas.push(j.delta);
      } catch {
        /* noop */
      }
    }
    const reply = deltas.join("");
    console.log("AI REPLY: " + reply);
    expect(reply.length).toBeGreaterThan(0);

    await page.request.post("/api/v1/ai_assistant.php?action=session_delete", {
      headers,
      data: { session_id: sid },
    });
  });
});
