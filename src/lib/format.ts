const inrFmt = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const numFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function inr(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return inrFmt.format(Math.round(value));
}

export function inrCompact(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  const sign = value < 0 ? "−" : "";
  const v = Math.abs(Math.round(value));
  if (v >= 1_00_00_000) return `${sign}₹${(v / 1_00_00_000).toFixed(2)} Cr`;
  if (v >= 1_00_000) {
    const lakhs = v / 1_00_000;
    return `${sign}₹${lakhs >= 10 ? lakhs.toFixed(1) : lakhs.toFixed(2)} L`;
  }
  return `${sign}${inrFmt.format(v)}`;
}

export function num(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return numFmt.format(Math.round(value));
}

export function pct(value: number | null | undefined, digits = 0): string {
  if (value == null || Number.isNaN(value) || !Number.isFinite(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function pp(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value) || !Number.isFinite(value)) return "—";
  const points = value * 100;
  const sign = points > 0 ? "+" : "";
  return `${sign}${points.toFixed(0)} pp`;
}

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const dateTimeFmt = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDate(ms: number | null | undefined): string {
  if (ms == null) return "—";
  return dateFmt.format(ms);
}

export function formatDateTime(ms: number | null | undefined): string {
  if (ms == null) return "—";
  return dateTimeFmt.format(ms);
}

export function formatISODate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return dateFmt.format(Date.parse(`${iso}T12:00:00+05:30`));
}

export function titleCase(value: string | null | undefined): string {
  if (!value) return "—";
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
