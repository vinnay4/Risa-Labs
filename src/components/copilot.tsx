"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, PenLine, X } from "lucide-react";
import { chooseModel, resolveProposal } from "@/lib/actions";
import { CHAT_MODELS, DEFAULT_MODEL, isChatModel, modelLabel, type ChatModelId } from "@/lib/ai/models";
import { cn } from "@/lib/cn";
import { Prose } from "./prose";

const PROMPTS = [
  "Why are we at risk of missing our sponsorship cash target, and what should we do about it?",
  "Which negotiating opportunities are blocking the cash target, and who owns the largest?",
  "What happens if we shift ₹20,000 from the lowest-performing campaign to warm introductions?",
  "Create follow-up tasks for the largest negotiating deal.",
  "How much money has actually reached our bank account from the original dataset?",
  "What did the pipeline look like on 15 March 2025?",
  "Which campaign generated the most confirmed cash?",
];

interface Proposal { id: string; title: string; rationale: string; preview: { label: string; value: string }[]; status?: string }
interface Message { role: "user" | "assistant"; content: string; engine?: string; model?: string; note?: string; proposals?: Proposal[] }
interface ChatSummary { id: string; title: string; updatedAt: string }
interface StreamEvent { type: string; text?: string; conversationId?: string; proposals?: Proposal[]; engine?: string; model?: string; note?: string }

export function Copilot({ open, onClose, asOf, ask, filters, page = false, model }: { open: boolean; onClose?: () => void; asOf: string; ask?: string; filters: Record<string, string>; page?: boolean; model?: string }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [modelId, setModelId] = useState<ChatModelId>(model && isChatModel(model) ? model : DEFAULT_MODEL);
  const [modelError, setModelError] = useState("");
  const [chatsOpen, setChatsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const sent = useRef("");
  const scroller = useRef<HTMLDivElement>(null);
  const picked = useRef(false);
  const modelRef = useRef(modelId);
  modelRef.current = modelId;

  useEffect(() => {
    let cancel = false;
    fetch("/api/conversations")
      .then((response) => response.json())
      .then((data: { model?: string; conversations?: ChatSummary[] }) => {
        if (cancel) return;
        setChats(data.conversations ?? []);
        if (!picked.current && data.model && isChatModel(data.model)) setModelId(data.model);
      })
      .catch(() => undefined);
    return () => { cancel = true; };
  }, []);

  async function refreshChats() {
    const response = await fetch("/api/conversations");
    if (!response.ok) return;
    const data = (await response.json()) as { conversations?: ChatSummary[] };
    setChats(data.conversations ?? []);
  }

  function applyFrame(event: StreamEvent) {
    if (event.type === "status" && event.text) setStatus(event.text);
    if (event.type === "error") finish(event.text || "The analyst failed.");
    if (event.type === "note" && event.note) {
      setMessages((current) => current.map((item, index) => index === current.length - 1 ? { ...item, note: event.note } : item));
    }
    if (event.type === "text" && event.text) replaceLast(event.text);
    if (event.type === "done") {
      setConversationId(event.conversationId);
      setMessages((current) => current.map((item, index) => index === current.length - 1 ? { ...item, engine: event.engine, model: event.model, note: event.note || item.note, proposals: event.proposals } : item));
      void refreshChats();
    }
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setBusy(true);
    setMenuOpen(false);
    setStatus(modelRef.current === "deterministic" ? "Computing from the operating book." : `Asking ${modelLabel(modelRef.current)}.`);
    setMessages((current) => [...current, { role: "user", content: message }, { role: "assistant", content: "" }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, conversationId, model: modelRef.current, filters: { ...filters, asOf } }),
      });
      if (!response.ok || !response.body) {
        const failed = await response.json().catch(() => ({ error: "The analyst could not answer." }));
        finish(failed.error || "The analyst could not answer.");
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";
        for (const frame of frames) applyFrame(parseFrame(frame));
      }
      if (buffer.trim()) applyFrame(parseFrame(buffer));
    } catch (error) {
      finish(error instanceof Error ? error.message : "The analyst failed.");
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  function replaceLast(content: string) {
    setMessages((current) => current.map((item, index) => index === current.length - 1 ? { ...item, content } : item));
  }
  function finish(content: string) {
    replaceLast(content);
    setBusy(false);
  }

  useEffect(() => {
    if (!ask || sent.current === ask) return;
    sent.current = ask;
    void send(ask);
    // The prompt is a one-shot from the URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  useEffect(() => { scroller.current?.scrollTo({ top: scroller.current.scrollHeight }); }, [messages, status]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, [menuOpen]);

  async function decide(id: string, decision: "approve" | "reject") {
    const result = await resolveProposal(id, decision, asOf);
    const rationale = !result.ok ? (result.error || "Could not apply it.") : decision === "approve" ? "Applied to the operating book." : "Declined. No change was written.";
    const statusName = result.ok ? (decision === "approve" ? "applied" : "rejected") : undefined;
    setMessages((current) => current.map((message) => ({
      ...message,
      proposals: message.proposals?.map((proposal) => proposal.id === id ? { ...proposal, rationale, status: statusName ?? proposal.status } : proposal),
    })));
    if (result.ok && decision === "approve") router.refresh();
  }

  function pickModel(id: ChatModelId) {
    picked.current = true;
    setModelId(id);
    setMenuOpen(false);
    setModelError("");
    void chooseModel(id).then((result) => {
      if (!result.ok) setModelError(result.error || "The model could not be saved.");
    });
  }

  function startNew() {
    if (busy) return;
    setConversationId(undefined);
    setMessages([]);
    setDraft("");
    setStatus("");
    setChatsOpen(false);
  }

  async function openChat(id: string) {
    if (busy) return;
    setChatsOpen(false);
    if (id === conversationId) return;
    setStatus("Opening the conversation.");
    try {
      const response = await fetch(`/api/conversations/${id}`);
      const data = (await response.json()) as { error?: string; messages?: Message[] };
      if (!response.ok) {
        setStatus("");
        setMessages([{ role: "assistant", content: data.error || "That conversation could not be opened." }]);
        return;
      }
      setConversationId(id);
      setMessages(data.messages ?? []);
      setStatus("");
    } catch {
      setStatus("");
      setMessages([{ role: "assistant", content: "That conversation could not be opened." }]);
    }
  }

  const lastUser = [...messages].reverse().find((message) => message.role === "user")?.content;
  const latestNote = [...messages].reverse().find((message) => message.role === "assistant" && message.note)?.note;
  const showAgain = !busy && Boolean(messages.at(-1)?.note) && Boolean(lastUser);

  const thread = (
    <div className={cn("relative flex min-h-0 min-w-0 flex-1 flex-row bg-card", page && "h-[calc(100vh-16rem)] min-h-[520px] overflow-hidden rounded-2xl border border-line")}>
      {chatsOpen && <button aria-label="Close conversations" className={cn("absolute inset-0 z-10 bg-navy/20", page && "lg:hidden")} onClick={() => setChatsOpen(false)} />}
      <aside className={cn(
        "z-40 h-full w-64 shrink-0 flex-col border-r border-line bg-[#f6f4ee]",
        page ? "absolute inset-y-0 left-0 lg:static" : "absolute inset-y-0 left-0",
        chatsOpen || page ? "" : "hidden",
        page ? (chatsOpen ? "flex" : "hidden lg:flex") : (chatsOpen ? "flex" : "hidden"),
      )}>
        <div className="p-3">
          <button onClick={startNew} className="flex h-10 w-full items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium hover:border-ink">
            <PenLine size={15} /> New conversation
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">History</p>
          {chats.length === 0 && <p className="px-2 py-2 text-[12px] leading-5 text-muted">No stored conversations.</p>}
          {chats.map((chat) => (
            <button key={chat.id} onClick={() => openChat(chat.id)} className={cn("mb-1 block w-full rounded-lg px-2 py-2 text-left hover:bg-card", chat.id === conversationId && "bg-card")}>
              <span className="line-clamp-2 text-[13px] leading-5">{chat.title}</span>
              <span className="mt-0.5 block text-[11px] text-muted">{shortDate(chat.updatedAt)}</span>
            </button>
          ))}
        </div>
      </aside>
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="relative z-30 flex items-center gap-2 border-b border-line px-3 py-2.5">
          <button onClick={() => setChatsOpen((value) => !value)} className={cn("h-9 rounded-lg border border-line px-3 text-[13px]", page && "lg:hidden")}>History</button>
          <div className="relative">
            <button onClick={(event) => { event.stopPropagation(); setMenuOpen((value) => !value); }} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:bg-paper" aria-haspopup="listbox" aria-expanded={menuOpen}>
              {modelLabel(modelId)} <ChevronDown size={14} className="text-muted" />
            </button>
            {menuOpen && (
              <div onClick={(event) => event.stopPropagation()} className="absolute left-0 top-10 z-30 w-56 rounded-xl border border-line bg-card p-1 shadow-xl" role="listbox">
                {CHAT_MODELS.map((item) => (
                  <button key={item.id} role="option" aria-selected={item.id === modelId} onClick={() => pickModel(item.id)} className={cn("block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-paper", item.id === modelId && "bg-paper font-medium")}>
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="ml-auto hidden text-[12px] text-muted sm:block">As of {asOf}</p>
          {onClose && <button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-paper"><X size={16} /></button>}
        </header>
        {modelError && <p className="border-b border-line px-4 py-2 text-[12px] text-amber">{modelError}</p>}
        {latestNote && (
          <div className="relative z-10 shrink-0 border-b border-amber/40 bg-[#f8efd8] px-4 py-2 text-[12.5px] leading-5 text-amber">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em]">API response</p>
            <p className="mt-1 whitespace-pre-wrap">{latestNote}</p>
          </div>
        )}
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-6">
          {messages.length === 0 && (
            <div className="mx-auto flex max-w-xl flex-col items-center pt-8 text-center">
              <p className="text-2xl font-semibold tracking-[-0.03em]">Questions on this snapshot</p>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted">Figures are taken from the same engine as the pages. Recommended writes wait for approval.</p>
              <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                {PROMPTS.map((prompt) => (
                  <button key={prompt} onClick={() => send(prompt)} className="rounded-2xl border border-line bg-paper px-3 py-3 text-left text-[13px] leading-5 hover:border-ink">{prompt}</button>
                ))}
              </div>
            </div>
          )}
          <div className="mx-auto flex max-w-2xl flex-col gap-5">
            {messages.map((message, index) => (
              <article key={index} className={message.role === "user" ? "ml-auto max-w-[85%] rounded-3xl bg-navy px-4 py-3 text-sm leading-6 text-white" : "max-w-full"}>
                {message.role === "assistant" && message.note && (
                  <div className="mb-3 rounded-xl border border-amber/40 bg-[#f8efd8] px-3 py-2 text-[12.5px] leading-5 text-amber">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em]">API response</p>
                    <p className="mt-1 whitespace-pre-wrap">{message.note}</p>
                  </div>
                )}
                {message.role === "assistant" && message.engine && (
                  <p className="mb-1.5 text-[11px] text-muted">{message.engine === "gemini" ? modelLabel(message.model || "") : "Workspace calculation"}</p>
                )}
                {message.role === "user" ? message.content : message.content ? <Prose text={message.content} /> : <p className="text-sm text-muted">{status || "Working."}</p>}
                {message.proposals?.map((proposal) => (
                  <div key={proposal.id} className="mt-3 rounded-2xl border border-line bg-paper p-3">
                    <p className="text-sm font-semibold">{proposal.title}</p>
                    <p className="mt-1 text-[12.5px] leading-5 text-muted">{proposalLabel(proposal)}</p>
                    <dl className="mt-2 space-y-1 text-[12px]">
                      {proposal.preview.map((row) => <div key={row.label} className="flex justify-between gap-3"><dt className="text-muted">{row.label}</dt><dd className="num">{row.value}</dd></div>)}
                    </dl>
                    {(!proposal.status || proposal.status === "pending") && (
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => decide(proposal.id, "approve")} className="rounded-lg bg-navy px-3 py-1.5 text-[12px] text-white">Approve</button>
                        <button onClick={() => decide(proposal.id, "reject")} className="rounded-lg border border-line bg-card px-3 py-1.5 text-[12px]">Decline</button>
                      </div>
                    )}
                  </div>
                ))}
              </article>
            ))}
            {showAgain && lastUser && (
              <button onClick={() => send(lastUser)} className="self-start rounded-full border border-line px-3 py-1.5 text-[12px] text-muted hover:border-ink hover:text-ink">Retry with {modelLabel(modelId)}</button>
            )}
            {busy && status && <p className="text-[12px] text-muted">{status}</p>}
          </div>
        </div>
        <form className="px-3 pb-3" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
          <div className="mx-auto flex max-w-2xl items-end gap-2 rounded-3xl border border-line bg-paper px-3 py-2">
            <textarea
              value={draft}
              rows={1}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send(draft);
                }
              }}
              placeholder="Ask FESTRA"
              className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-sm leading-6 outline-none"
            />
            <button className="h-9 rounded-full bg-navy px-4 text-sm text-white disabled:opacity-40" disabled={busy || !draft.trim()}>Send</button>
          </div>
          <p className="mx-auto mt-1.5 max-w-2xl text-center text-[11px] text-muted">The selected model is called first. If it does not complete, the API response is shown and the workspace calculation follows.</p>
        </form>
      </section>
    </div>
  );

  if (page) return thread;
  if (!open) return null;
  return <div className="no-print fixed inset-y-0 right-0 z-40 flex w-full max-w-[460px] flex-col border-l border-line bg-card shadow-2xl">{thread}</div>;
}

function parseFrame(frame: string): StreamEvent {
  const line = frame.replace(/^data: /, "").trim();
  if (!line) return { type: "noop" };
  try {
    return JSON.parse(line) as StreamEvent;
  } catch {
    return { type: "noop" };
  }
}

function proposalLabel(proposal: Proposal): string {
  if (proposal.status === "applied") return "Applied to the operating book.";
  if (proposal.status === "rejected") return "Declined. No change was written.";
  if (proposal.status === "failed") return proposal.rationale || "The change could not be applied.";
  return proposal.rationale;
}

function shortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
