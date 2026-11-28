import Link from "next/link";
import { cn } from "@/lib/cn";

export function Chip({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "good" | "bad" | "amber" | "source" | "simulated" | "user" | "assumption" }) {
  const tones = {
    neutral: "bg-paper text-muted",
    good: "bg-emerald-50 text-good",
    bad: "bg-red-50 text-bad",
    amber: "bg-amber-50 text-amber",
    source: "bg-slate-100 text-ink",
    simulated: "bg-amber-50 text-amber",
    user: "bg-emerald-50 text-good",
    assumption: "bg-paper text-muted",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]", tones[tone])}>{children}</span>;
}

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-2xl border border-line bg-card shadow-[0_1px_0_rgba(23,32,51,0.04)]", className)}>{children}</section>;
}

export function PanelHead({ kicker, title, action }: { kicker?: string; title: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-line px-5 py-4">
      <div>
        {kicker && <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">{kicker}</p>}
        <h2 className="mt-1 text-[15px] font-semibold tracking-tight">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function PageIntro({ kicker, title, lede, aside }: { kicker: string; title: string; lede: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-6">
      <div className="max-w-3xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">{kicker}</p>
        <h1 className="mt-1 text-[28px] font-semibold tracking-[-0.03em] text-ink">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{lede}</p>
      </div>
      {aside}
    </div>
  );
}

export function Kpi({ label, value, note, tag, delta, tone = "neutral" }: { label: string; value: string; note: string; tag: string; delta?: string | null; tone?: "neutral" | "good" | "bad" | "amber" }) {
  return (
    <Panel className="px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted">{label}</p>
        <Chip tone={tag === "SOURCE" ? "source" : tag === "SIMULATED" ? "simulated" : tag === "USER" ? "user" : tag === "ASSUMPTION" ? "assumption" : "neutral"}>{tag}</Chip>
      </div>
      <p className={cn("num mt-2 text-[22px] leading-none", tone === "good" && "text-good", tone === "bad" && "text-bad", tone === "amber" && "text-amber")}>{value}</p>
      <p className="mt-2 text-[12px] leading-5 text-muted">{note}</p>
      {delta && <p className="num mt-1 text-[11px] text-ink">{delta}</p>}
    </Panel>
  );
}

export function Banner({ children }: { children: React.ReactNode }) {
  return <div className="mb-5 rounded-xl border border-amber/40 bg-[#f8efd8] px-4 py-2.5 text-[12px] font-semibold tracking-[0.08em] text-amber">{children}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-sm text-muted">{children}</p>;
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="text-ink underline decoration-line underline-offset-4 hover:decoration-ink">{children}</Link>;
}
