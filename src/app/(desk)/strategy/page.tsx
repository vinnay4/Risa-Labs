import Link from "next/link";
import { PageIntro, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function StrategyPage() {
  return (
    <div>
      <PageIntro kicker="The argument" title="One thesis, two surfaces" lede="The slides and this book make the same claim. The slides are the decision. The book is where a reviewer can change a row and watch the claim move." aside={<Link href="/slides" className="rounded-xl bg-navy px-4 py-2 text-sm text-white">Open the three slides</Link>} />
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel className="p-5"><h2 className="text-base font-semibold">The target is a choice</h2><p className="mt-2 text-sm leading-6 text-muted">₹25 lakh and ₹30 lakh are planning objectives for cash collected before the gate. The source targets are qualified brands and confirmed partnerships, and the March revision raised both. We are ahead on names and behind on signatures.</p></Panel>
        <Panel className="p-5"><h2 className="text-base font-semibold">Attention is not the constraint</h2><p className="mt-2 text-sm leading-6 text-muted">The three motions associated with confirmed cash are warm introductions, creator referrals and the partner form. Generic email and LinkedIn confirmed none. The next rupee leaves those two. A vertical test gets a small, labelled budget because it has no history yet.</p></Panel>
        <Panel className="p-5"><h2 className="text-base font-semibold">A bet has to earn the next rupee</h2><p className="mt-2 text-sm leading-6 text-muted">Wilson intervals, a minimum sample, and four outcomes: scale, iterate, stop, inconclusive. The open book is never added twice. Simulated cash is never described as a bank receipt.</p></Panel>
      </div>
    </div>
  );
}
