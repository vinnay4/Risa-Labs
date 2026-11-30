// Converts the supplied workbook into src/lib/workbook-file.ts.
// The spreadsheet itself is not stored in this repo, so the published app cannot serve it.
// Nothing is cleaned here: import-retry duplicates are preserved so the seed step can
// detect, verify and report them. Excel datetimes are naive wall-clock values that the
// source "Read me" defines as Asia/Kolkata, so every timestamp is emitted with +05:30.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const XLSX = require("xlsx");

const SRC = "data/source/Sponsor Dataset.xlsx";
const OUT = "src/lib/workbook-file.ts";

const SHEETS = {
  "Read me": "readme",
  "Field guide": "field_guide",
  Event: "event",
  Targets: "targets",
  Brands: "brands",
  "Sponsor contacts": "contacts",
  "Sponsor campaigns": "campaigns",
  "Sponsor interactions": "interactions",
  "Brand qualification": "qualification_history",
  "Partner opportunities": "opportunities",
  "Opportunity history": "opportunity_history",
  "Sponsor activations": "activations",
};

const DATE_ONLY = new Set(["history_start", "history_end"]);
const pad = (n) => String(n).padStart(2, "0");

function convertDate(serial, field) {
  const d = XLSX.SSF.parse_date_code(serial);
  const date = `${d.y}-${pad(d.m)}-${pad(d.d)}`;
  if (DATE_ONLY.has(field)) return date;
  return `${date}T${pad(d.H)}:${pad(d.M)}:${pad(Math.round(d.S))}+05:30`;
}

const wb = XLSX.read(readFileSync(SRC), { cellDates: false });
const out = { generated_from: SRC, sheets: {} };

for (const [sheetName, key] of Object.entries(SHEETS)) {
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error(`Missing sheet: ${sheetName}`);
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const [header, ...body] = rows;
  out.sheets[key] = body
    .filter((r) => r.some((c) => c !== null && c !== ""))
    .map((r) => {
      const obj = {};
      header.forEach((h, i) => {
        let v = r[i] ?? null;
        const isDate = /(_at|_start|_end)$/.test(h) && typeof v === "number";
        if (isDate) v = convertDate(v, h);
        else if (typeof v === "string") v = v.trim();
        obj[h] = v;
      });
      return obj;
    });
}

const json = JSON.stringify(out);
writeFileSync(OUT, `// Compiled from the CampusFest workbook. The spreadsheet is not shipped.\nimport type { WorkbookFile } from "./domain/build";\n\nexport const workbookFile = JSON.parse(${JSON.stringify(json)}) as WorkbookFile;\n`);
for (const [k, v] of Object.entries(out.sheets)) console.log(k.padEnd(24), v.length);
