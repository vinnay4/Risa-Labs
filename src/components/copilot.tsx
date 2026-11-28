"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { resolveProposal } from "@/lib/actions";
import { Prose } from "./prose";

const PROMPTS = [
  "Why are we at risk of missing our sponsorship cash target, and what should we do about it?",
  "Which eight negotiating opportunities are blocking the cash target, and who owns the largest?",
  "What happens if we shift ₹20,000 from the lowest-performing campaign to warm introductions?",
  "Create follow-up tasks for the largest negotiating deal.",
  "How much money has actually reached our bank account from the original dataset?",
  "What did the pipeline look like on 15 March 2025?",
  "Which campaign generated the most confirmed cash?",
];

interface Proposal { id: string; title: string; rationale: string; preview: { label: string; value: string }[] }
interface Message { role: "user" | "assistant"; content: string; engine?: string; model?: string; note?: string; proposals?: Proposal[] }

export function Copilot({ open, onClose, asOf, ask, filters, page = false }: { open: boolean; onClose?: () => void; asOf: string; ask?: string; filters: Record<string, string>; page?: boolean }) {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState<string>();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const sent = useRef("");
  const scroller = useRef<HTMLDivElement>(null);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy) return;
    setDraft("");
    setBusy(true);
    setStatus("Reading the books.");
    setMessages((current) => [...current, { role: "user", content: message }, { role: "assistant", content: "" }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, conversationId, filters: { ...filters, asOf } }),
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
        for (const frame of frames) {
          const line = frame.replace(/^data: /, "");
          if (!line) continue;
          const event = JSON.parse(line) as { type: string; text?: string; conversationId?: string; proposals?: Proposal[]; engine?: string; model?: string; note?: string };
          if (event.type === "status" && event.text) setStatus(event.text);
          if (event.type === "error") finish(event.text || "The analyst failed.");
          if (event.type === "text" && event.text) replaceLast(event.text);
          if (event.type === "done") {
            setConversationId(event.conversationId);
            setMessages((current) => current.map((item, index) => index === current.length - 1 ? { ...item, engine: event.engine, model: event.model, note: event.note, proposals: event.proposals } : item));
          }
        }
      }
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

  async function decide(id: string, decision: "approve" | "reject") {
    const result = await resolveProposal(id, decision, asOf);
    const rationale = !result.ok ? (result.error || "Could not apply it.") : decision === "approve" ? "Applied to the books." : "Declined. Nothing was written.";
    setMessages((current) => current.map((message) => ({
      ...message,
      proposals: message.proposals?.map((proposal) => proposal.id === id ? { ...proposal, rationale } : proposal),
    })));
    if (result.ok && decision === "approve") router.refresh();
  }

  const body = (
    <div className={page ? "flex h-[calc(100vh-180px)] flex-col" : "flex h-full flex-col"}>
      <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <div>
            <p className="text-sm leading-6 text-muted">Ask about the book you are looking at. A number in the answer comes from the same calculation as the page. A change is a proposal until you approve it.</p>
            <div className="mt-3 flex flex-col gap-2">
              {PROMPTS.map((prompt) => <button key={prompt} onClick={() => send(prompt)} className="rounded-xl border border-line bg-paper px-3 py-2 text-left text-[12.5px] leading-5 hover:border-ink">{prompt}</button>)}
            </div>
          </div>
        )}
        {messages.map((message, index) => (
          <article key={index} className={message.role === "user" ? "ml-8 rounded-2xl bg-navy px-4 py-3 text-sm text-white" : "rounded-2xl border border-line bg-card px-4 py-3"}>
            {message.role === "assistant" && message.engine && <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">{message.engine === "gemini" ? `Live model · ${message.model}` : "Workspace calculation · not a live model"}</p>}
            {message.role === "user" ? message.content : message.content ? <Prose text={message.content} /> : <p className="text-sm text-muted">{status || "Working."}</p>}
            {message.note && <p className="mt-3 text-[12px] leading-5 text-amber">{message.note}</p>}
            {message.proposals?.map((proposal) => (
              <div key={proposal.id} className="mt-3 rounded-xl border border-line bg-paper p-3">
                <p className="text-sm font-semibold">{proposal.title}</p>
                <p className="mt-1 text-[12px] leading-5 text-muted">{proposal.rationale}</p>
                <dl className="mt-2 space-y-1 text-[12px]">
                  {proposal.preview.map((row) => <div key={row.label} className="flex justify-between gap-3"><dt className="text-muted">{row.label}</dt><dd className="num">{row.value}</dd></div>)}
                </dl>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => decide(proposal.id, "approve")} className="rounded-lg bg-navy px-3 py-1.5 text-[12px] text-white">Approve</button>
                  <button onClick={() => decide(proposal.id, "reject")} className="rounded-lg border border-line px-3 py-1.5 text-[12px]">Decline</button>
                </div>
              </div>
            ))}
          </article>
        ))}
        {busy && status && <p className="text-[12px] text-muted">{status}</p>}
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void send(draft); }}>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about this snapshot" className="h-11 flex-1 rounded-xl border border-line bg-card px-3 text-sm outline-none" />
        <button className="h-11 rounded-xl bg-navy px-4 text-sm text-white" disabled={busy}>Send</button>
      </form>
    </div>
  );

  if (page) return body;
  if (!open) return null;
  return (
    <div className="no-print fixed inset-y-0 right-0 z-40 flex w-full max-w-[420px] flex-col border-l border-line bg-card shadow-2xl">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted">FESTRA Intelligence</p>
          <p className="text-sm">Books as of {asOf}</p>
        </div>
        <button onClick={onClose} className="text-sm text-muted">Close</button>
      </div>
      <div className="min-h-0 flex-1 p-4">{body}</div>
    </div>
  );
}
