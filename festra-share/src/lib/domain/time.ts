const parts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function toMs(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Date.parse(String(value));
  if (Number.isNaN(parsed)) throw new Error(`Unreadable timestamp: ${String(value)}`);
  return parsed;
}

/** End of the named calendar day in Asia/Kolkata. Snapshots include this instant and nothing after it. */
export function endOfDayMs(isoDate: string): number {
  return Date.parse(`${isoDate}T23:59:59.999+05:30`);
}

export function kolkataDate(ms: number): string {
  const bag = Object.fromEntries(parts.formatToParts(ms).map((p) => [p.type, p.value]));
  return `${bag.year}-${bag.month}-${bag.day}`;
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}

export function daysBetween(earlier: string, later: string): number {
  const [ay, am, ad] = earlier.split("-").map(Number);
  const [by, bm, bd] = later.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

export function isIsoDate(value: string | undefined | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
