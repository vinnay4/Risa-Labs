import Link from "next/link";
import { PageIntro, Panel } from "@/components/ui";

export const dynamic = "force-dynamic";

const STEPS = [
  ["Open the command centre", "/", "Read the diagnosis. Qualification and confirmation are not the same problem."],
  ["Open Growth Radar", "/radar", "The stale negotiations are individual. The idle qualified brands are a group, and the impact is labelled as modelled."],
  ["Ask why the cash target is at risk", "/intelligence?ask=Why%20are%20we%20at%20risk%20of%20missing%20our%20sponsorship%20cash%20target%2C%20and%20what%20should%20we%20do%20about%20it%3F", "The answer uses the same snapshot as the page."],
  ["Ask which negotiating deals are blocking it", "/intelligence?ask=Which%20eight%20negotiating%20opportunities%20are%20blocking%20the%20cash%20target%2C%20and%20who%20owns%20the%20largest%3F", "If the count is no longer eight, the answer says the count it found."],
  ["Ask what a ₹20,000 shift does", "/intelligence?ask=What%20happens%20if%20we%20shift%20%E2%82%B920%2C000%20from%20the%20lowest-performing%20campaign%20to%20warm%20introductions%3F", "The open book is not counted a second time."],
  ["Ask for the follow-up tasks", "/intelligence?ask=Create%20follow-up%20tasks%20for%20the%20largest%20negotiating%20deal.", "A card appears. Nothing is created yet."],
  ["Approve the card", "/tasks", "The task shows up on the board. The dashboard reads the new row."],
  ["Ask what reached the bank", "/intelligence?ask=How%20much%20money%20has%20actually%20reached%20our%20bank%20account%20from%20the%20original%20dataset%3F", "The workbook has no receipts. The simulated total is labelled as simulated."],
];

export default function GuidePage() {
  return (
    <div>
      <PageIntro kicker="Demo" title="Eight steps, on the live book" lede="Do them in order. Change a deal in between and ask again. The answer should move, because it is not a saved paragraph. The cash path on the command centre and the five bets are the same book, not a separate story." />
      <ol className="space-y-3">
        {STEPS.map(([title, href, body], index) => (
          <Panel key={title} className="px-5 py-4">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted">Step {index + 1}</p>
            <h2 className="mt-1 text-base font-semibold"><Link href={href}>{title}</Link></h2>
            <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
          </Panel>
        ))}
      </ol>
    </div>
  );
}
