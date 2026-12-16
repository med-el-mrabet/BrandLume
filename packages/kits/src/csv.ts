import { z } from "zod";

/** One employee row of the bulk CSV. Header names are case/space-insensitive. */
export const EmployeeRow = z.object({
  name: z.string().trim().min(1, "name is required").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("invalid email")),
  job_title: z.string().trim().max(60, "job title is longer than 60 characters").default(""),
  department: z.string().trim().max(80).default(""),
  photo_url: z
    .string()
    .trim()
    .transform((v) => v || undefined)
    .pipe(z.url({ protocol: /^https?$/, error: "photo URL must be http(s)" }).optional())
    .optional(),
});
export type EmployeeRow = z.infer<typeof EmployeeRow>;

export type CsvResult = { rows: EmployeeRow[]; errors: { line: number; message: string }[] };

const HEADER_ALIASES: Record<string, keyof EmployeeRow> = {
  name: "name", fullname: "name",
  email: "email", emailaddress: "email",
  jobtitle: "job_title", title: "job_title", role: "job_title",
  department: "department", dept: "department", team: "department",
  photourl: "photo_url", photo: "photo_url",
};

/** RFC 4180 parser: quoted fields, escaped quotes, CRLF/LF, newlines inside quotes. */
export function parseCsvRecords(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') (field += '"'), i++;
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") row.push(field), (field = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field), out.push(row), (row = []), (field = "");
    } else field += c;
  }
  if (field !== "" || row.length) row.push(field), out.push(row);
  return out.filter((r) => r.some((f) => f.trim() !== ""));
}

export const MAX_CSV_ROWS = 2000;

export function parseEmployeesCsv(text: string): CsvResult {
  const records = parseCsvRecords(text);
  if (!records.length) return { rows: [], errors: [{ line: 1, message: "the file is empty" }] };
  const header = records[0].map((h) => HEADER_ALIASES[h.toLowerCase().replace(/[^a-z]/g, "")]);
  const errors: CsvResult["errors"] = [];
  for (const need of ["name", "email"] as const) {
    if (!header.includes(need)) errors.push({ line: 1, message: `missing column "${need}"` });
  }
  if (errors.length) return { rows: [], errors };
  if (records.length - 1 > MAX_CSV_ROWS) return { rows: [], errors: [{ line: 1, message: `at most ${MAX_CSV_ROWS} rows per upload` }] };

  const rows: EmployeeRow[] = [];
  const seen = new Set<string>();
  records.slice(1).forEach((rec, i) => {
    const line = i + 2;
    const obj: Record<string, string> = {};
    header.forEach((key, j) => key && (obj[key] = rec[j] ?? ""));
    const r = EmployeeRow.safeParse(obj);
    if (!r.success) return void errors.push({ line, message: r.error.issues.map((x) => x.message).join("; ") });
    if (seen.has(r.data.email)) return void errors.push({ line, message: `duplicate email ${r.data.email}` });
    seen.add(r.data.email);
    rows.push(r.data);
  });
  return { rows, errors };
}
