"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Send, X, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Alert } from "@/components/ui/alert";
import { apiJson, getCsrfToken } from "@/lib/api";
import { cn } from "@/lib/cn";

interface Scope { key: string; allowed: boolean; }
interface Session { id: number; title: string; scope: string; created_at: string; updated_at: string; }
interface Msg { id: number; role: "user" | "assistant" | "system"; content: string; created_at?: string; }

export default function AiChatbotFab() {
  const [open, setOpen] = useState(false);
  const [scopes, setScopes] = useState<Scope[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [scope, setScope] = useState<string>("general");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const loadedRef = useRef(false);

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
    try {
      const data = await apiJson<{ sessions: Session[] }>("/api/v1/ai_assistant.php?action=sessions");
      setSessions(data.sessions || []);
    } catch (e: any) {
      setError(e?.message || "โหลดประวัติไม่สำเร็จ");
    }
  }, []);

  const loadMessages = useCallback(async (sid: number) => {
    if (streaming) return;
    try {
      const data = await apiJson<{ messages: Msg[] }>(`/api/v1/ai_assistant.php?action=messages&session_id=${sid}`);
      setMessages(data.messages || []);
      setCurrentId(sid);
      setError("");
      const s = sessions.find((x) => x.id === sid);
      if (s) setScope(s.scope);
    } catch (e: any) {
      setError(e?.message || "โหลดข้อความไม่สำเร็จ");
    }
  }, [sessions, streaming]);

  useEffect(() => {
    if (!open) return;
    if (!loadedRef.current) {
      loadedRef.current = true;
      loadScopes();
      loadSessions();
    }
    // focus input
    const t = window.setTimeout(() => {
      const el = document.querySelector<HTMLInputElement>(".cmms-ai-chat-input");
      el?.focus();
    }, 50);
    return () => window.clearTimeout(t);
  }, [open, loadScopes, loadSessions]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming, open]);

  const newChat = () => {
    setCurrentId(null);
    setMessages([]);
    setError("");
  };

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || streaming) return;
    setInput("");
    setError("");
    setStreaming(true);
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

  const handleKeyDown = (e: any) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  // close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Floating button */}
      <button
        type="button"
        className="cmms-global-ai-fab"
        aria-label="เปิด AI Chatbot"
        title="AI Chatbot"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X size={22} strokeWidth={2} aria-hidden="true" /> : <Bot size={22} strokeWidth={2} aria-hidden="true" />}
        <span className="cmms-global-scan-fab-label">{open ? "ปิด" : "AI"}</span>
      </button>

      {/* Chat panel */}
      {open && (
        <>
          <div
            className="cmms-ai-chat-backdrop"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            className="cmms-ai-chat-panel"
            role="dialog"
            aria-label="AI Chatbot"
          >
            <div className="cmms-ai-chat-header">
              <div className="flex items-center gap-2">
                <Bot size={18} aria-hidden="true" />
                <span className="font-semibold text-sm">AI Assistant</span>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={newChat} disabled={streaming} aria-label="แชทใหม่">
                  <Plus size={16} />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setOpen(false)} aria-label="ปิด">
                  <X size={16} />
                </Button>
              </div>
            </div>

            <div className="cmms-ai-chat-scope">
              <label className="text-xs text-muted-foreground">Scope</label>
              <Select value={scope} onValueChange={setScope}>
                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {scopes.map((s) => (
                    <SelectItem key={s.key} value={s.key}>{s.key}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {error && <Alert variant="danger" title="ข้อผิดพลาด" description={error} />}

            <div className="cmms-ai-chat-messages">
              {messages.length === 0 && (
                <p className="text-sm text-muted-foreground">เริ่มถามได้เลย เช่น “มอเตอร์ร้อนและเสียงดัง”</p>
              )}
              {messages.map((m, i) => (
                <div key={m.id ?? i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm",
                    m.role === "user" ? "bg-[var(--cmms-primary)] text-white" : "bg-background border border-border"
                  )}>
                    {m.content || (streaming && i === messages.length - 1 ? "…" : "")}
                  </div>
                </div>
              ))}
              <div ref={bottomRef} />
            </div>

            {/* history (collapsible quick list) */}
            {sessions.length > 0 && (
              <div className="cmms-ai-chat-history">
                <details>
                  <summary className="cursor-pointer text-xs text-muted-foreground">ประวัติแชท ({sessions.length})</summary>
                  <div className="mt-1 max-h-32 space-y-1 overflow-auto">
                    {sessions.slice(0, 8).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => loadMessages(s.id)}
                        disabled={streaming}
                        className={cn(
                          "w-full rounded-md border px-2 py-1 text-left text-xs transition-colors",
                          currentId === s.id ? "border-[var(--cmms-primary)] bg-[var(--cmms-primary)]/10" : "border-border hover:bg-accent"
                        )}
                      >
                        <div className="truncate font-medium">{s.title}</div>
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            )}

            <div className="cmms-ai-chat-input-row">
              <Input
                className="cmms-ai-chat-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="พิมพ์ข้อความ…"
                disabled={streaming}
              />
              <Button onClick={() => send()} disabled={streaming || !input.trim()} size="sm" aria-label="ส่ง">
                {streaming ? <Spinner size={16} /> : <Send size={16} />}
              </Button>
            </div>
          </div>
        </>
      )}
    </>
  );
}
