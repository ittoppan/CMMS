"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePageHero } from "@/lib/i18n";
import { PageHeader } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card } from "@astryxdesign/core/Card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { apiJson, getCsrfToken } from "@/lib/api";
import { cn } from "@/lib/cn";
import { swalConfirm } from "@/lib/swal";
import { Trash2 } from "lucide-react";

interface Scope { key: string; allowed: boolean; }
interface Session { id: number; title: string; scope: string; created_at: string; updated_at: string; }
interface Msg { id: number; role: "user" | "assistant" | "system"; content: string; created_at?: string; }

/** scope ของ API → ป้ายภาษาไทย + คำอธิบายสั้น (เดิมโชว์คีย์ดิบเช่น spare_parts) */
const SCOPE_META: Record<string, { label: string; hint: string }> = {
  general: { label: "ทั่วไป", hint: "ถาม-ตอบงานซ่อมบำรุงทั่วไป" },
  repair: { label: "งานซ่อม", hint: "สถานะ/รายละเอียดใบงานซ่อม" },
  workload: { label: "ภาระงานช่าง", hint: "คิวและปริมาณงานของช่าง" },
  knowledge: { label: "ฐานความรู้", hint: "คู่มือและขั้นตอนการซ่อม" },
  technician: { label: "ข้อมูลช่าง", hint: "ผลงานและสถิติรายช่าง" },
  spare_parts: { label: "อะไหล่", hint: "สต็อกและการเบิกอะไหล่" },
};

const scopeLabel = (key: string) => SCOPE_META[key]?.label || key;

/** คำถามตัวอย่าง — เปลี่ยนตาม scope ที่เลือก ให้กดแล้วถามได้ทันที */
const QUICK_PROMPTS: Record<string, string[]> = {
  general: [
    "สรุปงานซ่อมที่ยังไม่เสร็จวันนี้",
    "งานไหนเกินกำหนด SLA บ้าง",
    "เครื่องจักรไหนเสียบ่อยที่สุดเดือนนี้",
  ],
  repair: [
    "ใบงานที่ยังรออะไหล่อยู่มีอะไรบ้าง",
    "สรุปสาเหตุเสียที่พบบ่อย 5 อันดับ",
    "งานซ่อมวันนี้เสร็จไปกี่ใบ",
  ],
  workload: [
    "ช่างคนไหนรับงานมากที่สุดสัปดาห์นี้บ้าง",
    "ใครยังไม่มีงานในมือบ้าง",
    "งานคงค้างแยกตามแผนกมีเท่าไร",
  ],
  knowledge: [
    "ขั้นตอนการซ่อมปั๊มน้ำมีอะไรบ้าง",
    "มอเตอร์ร้อนผิดปกติต้องตรวจสอบอะไรบ้าง",
    "เช็กลิสต์งาน PM รายเดือนมีอะไรบ้าง",
  ],
  technician: [
    "สรุปผลงานของฉันเดือนนี้",
    "งานของฉันที่ใกล้ครบกำหนดมีอะไรบ้าง",
    "ค่าเฉลี่ยเวลาซ่อมของฉันเท่าไร",
  ],
  spare_parts: [
    "อะไหล่ตัวไหนใกล้หมดสต็อกบ้าง",
    "อะไหล่ที่ใช้บ่อยที่สุด 10 รายการ",
    "รายการเบิกอะไหล่ที่ยังรออนุมัติมีอะไรบ้าง",
  ],
};

export default function AiAssistantPage() {
  const hero = usePageHero("ai-assistant");
  const [scopes, setScopes] = useState<Scope[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [scope, setScope] = useState<string>("general");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [technicianId, setTechnicianId] = useState<number | null>(null);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const initialAskRef = useRef(false);

  const loadScopes = useCallback(async () => {
    try {
      const data = await apiJson<{ scopes: Scope[] }>("/api/v1/ai_assistant.php?action=scopes");
      const allowed = (data.scopes || []).filter((s) => s.allowed);
      const list = allowed.length ? allowed : [{ key: "general", allowed: true }];
      setScopes(list);
      setScope((prev) => (list.some((s) => s.key === prev) ? prev : list[0].key));
    } catch (e: any) {
      setError(e?.message || "โหลด scope ไม่สำเร็จ");
    }
  }, []);

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true);
    try {
      const data = await apiJson<{ sessions: Session[] }>("/api/v1/ai_assistant.php?action=sessions");
      setSessions(data.sessions || []);
    } catch (e: any) {
      setError(e?.message || "โหลดประวัติไม่สำเร็จ");
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  const loadMessages = useCallback(async (sid: number) => {
    if (streaming) return;
    try {
      const data = await apiJson<{ messages: Msg[] }>(`/api/v1/ai_assistant.php?action=messages&session_id=${sid}`);
      setMessages(data.messages || []);
      setCurrentId(sid);
      setSummary("");
      const s = sessions.find((x) => x.id === sid);
      if (s) setScope(s.scope);
    } catch (e: any) {
      setError(e?.message || "โหลดข้อความไม่สำเร็จ");
    }
  }, [sessions, streaming]);

  useEffect(() => { loadScopes(); loadSessions(); }, [loadScopes, loadSessions]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, streaming]);

  // textarea ยืดหยุ่นตามจำนวนบรรทัด (สูงสุด ~6 บรรทัด)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const newChat = () => {
    setCurrentId(null);
    setMessages([]);
    setSummary("");
    setTechnicianId(null);
  };

  const send = async (textOverride?: string, technicianIdOverride?: number | null) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;
    setInput("");
    setError("");
    setStreaming(true);
    setSummary("");
    const userMsg: Msg = { id: Date.now(), role: "user", content: text };
    const assistantMsg: Msg = { id: Date.now() + 1, role: "assistant", content: "" };
    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    try {
      const token = await getCsrfToken();
      const res = await fetch("/api/v1/ai_assistant.php?action=send", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify({
          session_id: currentId,
          scope,
          message: text,
          technician_id: technicianIdOverride ?? technicianId ?? undefined,
        }),
      });
      if (!res.ok || !res.body) {
        const t = await res.text();
        throw new Error(t || `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const raw = trimmed.replace(/^data:\s*/, "");
          if (!raw) continue;
          let json: any;
          try {
            json = JSON.parse(raw);
          } catch {
            // ignore non-JSON keepalive lines
            continue;
          }
          if (json.error) throw new Error(json.error);
          if (json.delta) {
            setMessages((prev) => {
              const next = [...prev];
              const last = next[next.length - 1];
              if (last && last.role === "assistant") {
                next[next.length - 1] = { ...last, content: last.content + json.delta };
              }
              return next;
            });
          }
          if (json.session_id) {
            const sid = Number(json.session_id);
            if (!currentId) setCurrentId(sid);
            loadSessions();
          }
        }
      }
    } catch (e: any) {
      setError(e?.message || "ส่งข้อความไม่สำเร็จ");
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === "assistant" && !last.content) {
          next[next.length - 1] = { ...last, content: "เกิดข้อผิดพลาด: " + (e?.message || "") };
        }
        return next;
      });
    } finally {
      setStreaming(false);
    }
  };

  useEffect(() => {
    if (initialAskRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const ask = (params.get("ask") || "").trim();
    if (!ask) return;
    initialAskRef.current = true;
    const tid = Number(params.get("technician_id") || 0);
    window.setTimeout(() => {
      const clean = new URL(window.location.href);
      clean.searchParams.delete("ask");
      clean.searchParams.delete("technician_id");
      window.history.replaceState(null, "", clean.pathname + clean.search);
    }, 0);
    setInput(ask);
    setTechnicianId(tid > 0 ? tid : null);
    void send(ask, tid > 0 ? tid : null);
  }, [send]);

  const deleteSession = async (s: Session) => {
    const ok = await swalConfirm({
      title: "ลบประวัติแชทนี้?",
      text: `“${s.title}” และข้อความทั้งหมดในแชทจะถูกลบถาวร`,
      destructive: true,
      confirmText: "ลบแชท",
    });
    if (!ok) return;
    try {
      const token = await getCsrfToken();
      const res = await fetch("/api/v1/ai_assistant.php?action=session_delete", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": token },
        body: JSON.stringify({ session_id: s.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) throw new Error(json.error || `HTTP ${res.status}`);
      if (currentId === s.id) newChat();
      await loadSessions();
    } catch (e: any) {
      setError(e?.message || "ลบประวัติแชทไม่สำเร็จ");
    }
  };

  const technicianSummary = async () => {
    setError("");
    setStreaming(true);
    try {
      const qs = technicianId ? `&technician_id=${technicianId}` : "";
      const data = await apiJson<{ summary: any }>(`/api/v1/ai_assistant.php?action=technician_summary${qs}`);
      const s = data.summary || {};
      const text = [
        "สรุปงานของช่าง #" + (s.technician_id ?? ""),
        "- งานที่ยังไม่เสร็จ: " + (s.open ?? 0),
        "- งานเกิน SLA: " + (s.overdue ?? 0),
        ...Object.entries(s.counts || {}).map(([k, v]) => "- " + k + ": " + v),
        "",
        "งานล่าสุด:",
        ...((s.recent || []).map((r: any) => "- #" + r.id + " " + (r.work_order_no || "") + " " + (r.title || "") + " [" + (r.status || "") + "]")),
      ].join("\n");
      setSummary(text);
    } catch (e: any) {
      setError(e?.message || "สรุปไม่สำเร็จ");
    } finally {
      setStreaming(false);
    }
  };

  const prompts = QUICK_PROMPTS[scope] || QUICK_PROMPTS.general;
  const scopeHint = SCOPE_META[scope]?.hint;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={<p className="cmms-eyebrow">AI ASSISTANT</p>}
        title={hero?.title || "AI Assistant"}
        description={hero?.desc || "ผู้ช่วยอัจฉริยะสำหรับงานซ่อมบำรุง"}
        actions={[
          <Button key="new" variant="secondary" onClick={newChat} disabled={currentId === null && messages.length === 0}>แชทใหม่</Button>,
          <Button key="sum" variant="secondary" onClick={technicianSummary} disabled={streaming}>AI สรุป</Button>,
        ]}
      />

      {error && <Alert variant="danger" title="ข้อผิดพลาด" description={error} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_1fr]">
        <Card padding={0}>
          <div className="border-b p-5">
            <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">ประวัติแชท</h2>
          </div>
          <div className="space-y-2">
            <div className="space-y-1">
              <label htmlFor="ai-scope" className="text-xs text-[var(--cmms-text-secondary)]">ขอบเขตคำตอบ</label>
              <Select value={scope} onValueChange={setScope}>
                <SelectTrigger id="ai-scope" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {scopes.map((s) => (
                    <SelectItem key={s.key} value={s.key}>{scopeLabel(s.key)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {scopeHint && <p className="text-xs text-[var(--cmms-text-muted)]">{scopeHint}</p>}
            </div>
            <div className="max-h-[420px] space-y-1 overflow-auto">
              {sessionsLoading && sessions.length === 0 && (
                <p className="flex items-center gap-2 text-xs text-[var(--cmms-text-muted)]">
                  <Spinner size={12} /> กำลังโหลดประวัติ…
                </p>
              )}
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className={cn(
                    "flex items-start gap-1 rounded-md border px-2 py-2 transition-colors",
                    currentId === s.id ? "border-[var(--cmms-primary)] bg-[var(--cmms-primary)]/10" : "border-border hover:bg-accent"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => loadMessages(s.id)}
                    disabled={streaming}
                    aria-label={`เปิดแชท ${s.title}`}
                    className="min-w-0 flex-1 rounded text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)]"
                  >
                    <div className="truncate text-sm font-medium">{s.title}</div>
                    <div className="truncate text-xs text-[var(--cmms-text-muted)]">{scopeLabel(s.scope)} · {s.updated_at}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSession(s)}
                    disabled={streaming}
                    aria-label={`ลบแชท ${s.title}`}
                    title="ลบประวัติแชท"
                    className="shrink-0 rounded p-1 text-[var(--cmms-text-muted)] transition-colors hover:text-[var(--cmms-danger)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)] disabled:opacity-40"
                  >
                    <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
              {!sessionsLoading && sessions.length === 0 && (
                <p className="text-xs text-[var(--cmms-text-muted)]">ยังไม่มีประวัติ — เริ่มถามในแชทได้เลย</p>
              )}
            </div>
          </div>
        </Card>

        <Card padding={0} className="flex min-h-[520px] flex-col">
          <div className="border-b p-5">
            <h2 className="text-base font-semibold text-[var(--cmms-text-primary)]">แชท</h2>
          </div>
          <div className="flex flex-1 flex-col gap-3">
            <div className="flex-1 space-y-3 overflow-auto rounded-[var(--cmms-radius-sm)] border border-[var(--cmms-border)] bg-[var(--cmms-bg-muted)]/20 p-3">
              {messages.length === 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-[var(--cmms-text-secondary)]">
                    เริ่มถามได้เลย หรือเลือกคำถามตัวอย่างด้านล่าง
                    {scopeHint ? ` (โหมด: ${scopeLabel(scope)} — ${scopeHint})` : ""}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {prompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => send(p)}
                        disabled={streaming}
                        className="rounded-full border border-[var(--cmms-border)] bg-[var(--cmms-bg-card)] px-3 py-1.5 text-left text-xs text-[var(--cmms-text-primary)] transition-colors hover:border-[var(--cmms-primary)] hover:text-[var(--cmms-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cmms-border-focus)] disabled:opacity-50"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => {
                const showTyping = m.role === "assistant" && !m.content && streaming && i === messages.length - 1;
                return (
                  <div key={m.id ?? i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    <div className={cn(
                      "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                      m.role === "user"
                        ? "bg-[var(--cmms-primary)] text-white"
                        : "border border-[var(--cmms-border)] bg-[var(--cmms-bg-card)]"
                    )}>
                      {showTyping ? (
                        <span className="flex items-center gap-2 text-[var(--cmms-text-secondary)]">
                          <Spinner size={12} /> กำลังคิด…
                        </span>
                      ) : (
                        m.content
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={bottomRef} />
            </div>

            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  // Enter = ส่ง, Shift+Enter = ขึ้นบรรทัดใหม่ (ไม่ส่งตอน IME กำลังประกอบตัวอักษร)
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={1}
                placeholder="พิมพ์คำถาม… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
                disabled={streaming}
                aria-label="พิมพ์คำถามถึงผู้ช่วย AI"
                className="max-h-[140px] min-h-10 w-full resize-none rounded-[var(--cmms-radius-sm)] border border-[var(--cmms-border)] bg-[var(--cmms-bg-card)] px-3 py-2 text-base text-[var(--cmms-text-primary)] placeholder:text-[var(--cmms-text-muted)] transition-[border-color,box-shadow] focus-visible:border-[var(--cmms-border-focus)] focus-visible:shadow-[var(--cmms-shadow-focus)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              />
              <Button onClick={() => send()} disabled={streaming || !input.trim()}>
                {streaming ? <Spinner size={16} /> : "ส่ง"}
              </Button>
            </div>

            {summary && (
              <div className="rounded-[var(--cmms-radius-sm)] border border-[var(--cmms-border)] bg-[var(--cmms-bg-muted)]/30 p-3">
                <p className="mb-1 text-xs font-semibold text-[var(--cmms-text-secondary)]">สรุปช่าง</p>
                <pre className="whitespace-pre-wrap text-xs">{summary}</pre>
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
