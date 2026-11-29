"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Building2, FlaskConical, History, Kanban, LayoutDashboard, ListChecks, ListTodo, Megaphone, Radar, Search, Settings, SlidersHorizontal, Sparkles, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";
import type { SearchCatalog, SearchHit } from "@/lib/search-index";
import { Copilot } from "./copilot";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/radar", label: "Growth Radar", icon: Radar },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/brands", label: "Brands", icon: Building2 },
  { href: "/cash", label: "Cash Control", icon: Wallet },
  { href: "/experiments", label: "Experiments", icon: FlaskConical },
  { href: "/tasks", label: "Tasks", icon: ListTodo },
  { href: "/scenarios", label: "Scenarios", icon: SlidersHorizontal },
  { href: "/strategy", label: "Bets", icon: ListChecks },
  { href: "/time", label: "Time Machine", icon: History },
  { href: "/intelligence", label: "FESTRA Intelligence", icon: Sparkles },
];

interface Option { id: string; name: string }

export function Shell({ children, eventName, workspace, historyStart, historyEnd, trustPass, campaigns, owners, industries, catalog, notice }: {
  children: React.ReactNode;
  eventName: string;
  workspace: string;
  historyStart: string;
  historyEnd: string;
  trustPass: boolean;
  campaigns: Option[];
  owners: Option[];
  industries: string[];
  catalog: SearchCatalog;
  notice?: string | null;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const asOf = params.get("asOf") || workspace;
  const historical = asOf < workspace;
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const ask = params.get("ask") || "";

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (pathname.startsWith("/intelligence")) setOpen(false);
    else if (ask) setOpen(true);
  }, [ask, pathname]);

  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value || (key === "asOf" && value === workspace)) next.delete(key);
    else next.set(key, value);
    const queryString = next.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname);
  }

  const queryString = params.toString();
  const hrefFor = (href: string) => (queryString ? `${href}?${queryString}` : href);

  return (
    <div className="min-h-screen">
      <aside className={cn("fixed inset-y-0 left-0 z-30 w-[232px] flex-col overflow-hidden bg-navy text-[#d5dbe6]", menu ? "flex" : "hidden lg:flex")}>
        <div className="px-5 pb-4 pt-5">
          <div className="flex items-center gap-2.5">
            <Mark />
            <div>
              <p className="text-[15px] font-semibold tracking-[0.16em] text-white">FESTRA</p>
              <span className="mt-1 block h-px w-14 bg-brass" />
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-4 text-[#8ea0b8]">{eventName}</p>
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link key={item.href} href={hrefFor(item.href)} onClick={() => setMenu(false)} className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px]", active ? "bg-elevated text-white" : "text-[#b7c3d4] hover:bg-white/5 hover:text-white")}>
                <Icon size={15} strokeWidth={1.75} />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="space-y-2 border-t border-white/10 px-4 py-4 text-[11px] leading-4 text-[#8ea0b8]">
          <Link href={hrefFor("/settings")} className="flex items-center gap-2 text-[#d5dbe6] hover:text-white"><Settings size={13} /> Settings</Link>
          <p>Source checkpoints {trustPass ? "hold" : "have drifted"}.</p>
          <p>CampusFest 2025 operating book.</p>
          <a href="/FESTRA-slides.pdf" className="block text-brass hover:text-white">Strategy PDF</a>
          <Link href={hrefFor("/guide")} className="block hover:text-white">Reviewer walkthrough</Link>
        </div>
      </aside>
      {menu && <button aria-label="Close menu" className="fixed inset-0 z-20 bg-navy/40 lg:hidden" onClick={() => setMenu(false)} />}
      <div className="lg:pl-[232px]">
        <header className="no-print sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3 lg:px-6">
            <button className="h-9 rounded-lg border border-line bg-card px-3 text-[13px] lg:hidden" onClick={() => setMenu(true)}>Menu</button>
            <button onClick={() => setPalette(true)} className="flex h-9 min-w-0 flex-1 items-center gap-2 overflow-hidden whitespace-nowrap rounded-lg border border-line bg-card px-3 text-left text-[13px] text-muted">
              <Search size={14} /> Search the book <span className="ml-auto text-[11px]">Ctrl K</span>
            </button>
            <button onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-lg bg-navy px-3 text-[13px] text-white">
              <Sparkles size={14} /> Ask FESTRA
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pb-3 lg:flex-wrap lg:px-6">
            <label className="text-[11px] text-muted">As of
              <input type="date" min={historyStart} max={historyEnd} value={asOf} onChange={(event) => setFilter("asOf", event.target.value)} className="ml-2 h-8 rounded-md border border-line bg-card px-2 text-[12px] text-ink" />
            </label>
            <Select label="Campaign" value={params.get("campaign") || ""} onChange={(value) => setFilter("campaign", value)} options={campaigns.map((row) => ({ value: row.id, label: row.name }))} />
            <Select label="Industry" value={params.get("industry") || ""} onChange={(value) => setFilter("industry", value)} options={industries.map((row) => ({ value: row, label: row }))} />
            <Select label="Owner" value={params.get("owner") || ""} onChange={(value) => setFilter("owner", value)} options={owners.map((row) => ({ value: row.id, label: row.name }))} />
            <Select label="Stage" value={params.get("stage") || ""} onChange={(value) => setFilter("stage", value)} options={["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn"].map((row) => ({ value: row, label: row.replaceAll("_", " ") }))} />
            <Select label="Support" value={params.get("support") || ""} onChange={(value) => setFilter("support", value)} options={[{ value: "cash", label: "Cash" }, { value: "in_kind", label: "In-kind" }]} />
          </div>
        </header>
        <main className="px-4 py-6 lg:px-6">
          {notice && <div className="mb-5 rounded-xl border border-amber/40 bg-[#f8efd8] px-4 py-2.5 text-[13px] leading-5 text-amber">{notice}</div>}
          {historical && <div className="mb-5 rounded-xl border border-amber/40 bg-[#f8efd8] px-4 py-2.5 text-[12px] font-semibold tracking-[0.08em] text-amber">HISTORICAL SNAPSHOT - DATA AS OF {asOf}</div>}
          {children}
        </main>
      </div>
      <Copilot open={open} onClose={() => setOpen(false)} asOf={asOf} ask={pathname.startsWith("/intelligence") ? "" : ask} filters={Object.fromEntries(params.entries())} />
      {palette && <Palette catalog={catalog} onClose={() => setPalette(false)} query={query} setQuery={setQuery} go={(href) => { setPalette(false); router.push(hrefFor(href)); }} ask={(question) => { setPalette(false); setOpen(true); router.push(`${pathname}?${new URLSearchParams({ ...Object.fromEntries(params.entries()), ask: question }).toString()}`); }} />}
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="text-[11px] text-muted">{label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className="ml-2 h-8 max-w-[180px] rounded-md border border-line bg-card px-2 text-[12px] text-ink">
        <option value="">All</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      <rect x="2" y="2" width="28" height="28" rx="7" fill="#172235" stroke="#C4A574" strokeWidth="1.2" />
      <path d="M9 21V11h5.2a3.2 3.2 0 0 1 0 6.4H9" fill="none" stroke="#F5F6F2" strokeWidth="1.6" />
      <path d="M16 22.5 22.5 10" stroke="#18B58B" strokeWidth="1.6" />
    </svg>
  );
}

function Palette({ catalog, onClose, query, setQuery, go, ask }: { catalog: SearchCatalog; onClose: () => void; query: string; setQuery: (value: string) => void; go: (href: string) => void; ask: (question: string) => void }) {
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return { brands: [], opportunities: [], campaigns: [], tasks: [] };
    const take = (rows: SearchHit[]) => rows.filter((row) => `${row.name} ${row.id} ${row.detail}`.toLowerCase().includes(q)).slice(0, 6);
    return { brands: take(catalog.brands), opportunities: take(catalog.opportunities), campaigns: take(catalog.campaigns), tasks: take(catalog.tasks) };
  }, [catalog, query]);
  const pages = useMemo(() => NAV.filter((item) => item.label.toLowerCase().includes(query.toLowerCase())), [query]);
  return (
    <div className="fixed inset-0 z-50 bg-navy/40 p-6" onClick={onClose}>
      <div className="mx-auto mt-16 max-w-xl overflow-hidden rounded-2xl border border-line bg-card shadow-xl" onClick={(event) => event.stopPropagation()}>
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search brands, deals, campaigns, pages" className="w-full border-b border-line bg-transparent px-4 py-3 text-sm outline-none" />
        <div className="max-h-96 overflow-y-auto p-2 text-sm">
          {pages.map((page) => <button key={page.href} onClick={() => go(page.href)} className="block w-full rounded-lg px-3 py-2 text-left hover:bg-paper">{page.label}</button>)}
          <HitList title="Brands" rows={hits.brands} go={go} />
          <HitList title="Opportunities" rows={hits.opportunities} go={go} />
          <HitList title="Campaigns" rows={hits.campaigns} go={go} />
          <HitList title="Tasks" rows={hits.tasks} go={go} />
          <button onClick={() => ask(query || "Why are we at risk of missing our sponsorship cash target?")} className="mt-1 block w-full rounded-lg px-3 py-2 text-left text-muted hover:bg-paper">Ask FESTRA{query ? `: ${query}` : ""}</button>
        </div>
      </div>
    </div>
  );
}

function HitList({ title, rows, go }: { title: string; rows: SearchHit[]; go: (href: string) => void }) {
  if (!rows?.length) return null;
  return (
    <div className="mt-2">
      <p className="px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-muted">{title}</p>
      {rows.map((row) => <button key={row.id} onClick={() => go(row.href)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left hover:bg-paper"><span>{row.name}</span><span className="text-[11px] text-muted">{row.detail}</span></button>)}
    </div>
  );
}
