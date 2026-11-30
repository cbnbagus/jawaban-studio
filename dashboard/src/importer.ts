// Reads the 40-day template (.xlsx or .csv) and checks each row before anything is saved.
import Papa from "papaparse";
import readXlsxFile from "read-excel-file/browser";

export type ImportRow = {
  row: number; // row number in the file (for messages)
  day: number;
  publishDate: string;
  title: string;
  verseRef: string;
  translation: string;
  verseText: string;
  script: string;
  caption: string;
  imageIdea: string;
  problems: string[];
  warnings: string[];
};

type Cell = string | number | boolean | Date | null;

// Which column is which, by header words (so column order may change).
const COLUMNS: { key: keyof ImportRow; match: RegExp }[] = [
  { key: "day", match: /^hari$|^day$/i },
  { key: "publishDate", match: /tanggal|date/i },
  { key: "title", match: /judul|title/i },
  { key: "verseRef", match: /referensi|reference/i },
  { key: "translation", match: /terjemahan|translation/i },
  { key: "verseText", match: /^teks ayat|^verse text/i },
  { key: "script", match: /^script/i },
  { key: "caption", match: /caption/i },
  { key: "imageIdea", match: /ide gambar|image/i },
];

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']/g, "");
const tokens = (s: string) => s.split(/\s+/).map(norm).filter(Boolean);

export const verseInScript = (script: string, verse: string) => {
  const v = tokens(verse).join(" ");
  return v.length > 0 && ` ${tokens(script).join(" ")} `.includes(` ${v} `);
};

const pad = (n: number) => String(n).padStart(2, "0");
const toISODate = (v: Cell): string => {
  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  }
  if (typeof v === "number") {
    // Excel serial date
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    return toISODate(d);
  }
  if (typeof v === "string" && v.trim()) {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const d = new Date(`${s} UTC`);
    if (!isNaN(d.getTime())) return toISODate(d);
    const d2 = new Date(s);
    if (!isNaN(d2.getTime())) return `${d2.getFullYear()}-${pad(d2.getMonth() + 1)}-${pad(d2.getDate())}`;
  }
  return "";
};

const text = (v: Cell) => (v === null || v === undefined ? "" : v instanceof Date ? toISODate(v) : String(v)).trim();

const readRows = async (file: File): Promise<Cell[][]> => {
  if (/\.csv$/i.test(file.name)) {
    const parsed = Papa.parse<string[]>(await file.text(), { skipEmptyLines: false });
    return parsed.data;
  }
  const sheets = await readXlsxFile(file);
  return (sheets.find((s) => /40 hari/i.test(s.sheet)) ?? sheets[0]).data;
};

export const parseTemplate = async (file: File): Promise<ImportRow[]> => {
  const rows = await readRows(file);
  const headerIndex = rows.findIndex((r) => r.some((c) => /script/i.test(text(c))));
  if (headerIndex < 0) throw new Error("Kolom 'Script' tidak ditemukan. Pastikan memakai template 40 hari.");
  const header = rows[headerIndex].map(text);
  const col: Partial<Record<keyof ImportRow, number>> = {};
  for (const c of COLUMNS) {
    const i = header.findIndex((h) => c.match.test(h));
    if (i >= 0) col[c.key] = i;
  }
  const missingCols = COLUMNS.filter((c) => col[c.key] === undefined && c.key !== "translation").map((c) => c.key);
  if (missingCols.length) throw new Error(`Kolom tidak ditemukan: ${missingCols.join(", ")}`);

  const out: ImportRow[] = [];
  rows.slice(headerIndex + 1).forEach((r, k) => {
    const get = (key: keyof ImportRow) => (col[key] === undefined ? null : r[col[key]!] ?? null);
    const script = text(get("script"));
    const title = text(get("title"));
    if (!script && !title) return; // empty day, skipped
    const row: ImportRow = {
      row: headerIndex + 2 + k,
      day: Number(text(get("day"))) || 0,
      publishDate: toISODate(get("publishDate")),
      title,
      verseRef: text(get("verseRef")),
      translation: text(get("translation")) || "NIV",
      verseText: text(get("verseText")),
      script,
      caption: text(get("caption")),
      imageIdea: text(get("imageIdea")),
      problems: [],
      warnings: [],
    };
    if (!row.day) row.problems.push("nomor hari kosong");
    if (!row.publishDate) row.problems.push("tanggal tayang tidak terbaca");
    if (!row.title) row.problems.push("judul kosong");
    if (!row.verseRef) row.problems.push("referensi ayat kosong");
    if (!row.script) row.problems.push("script kosong");
    if (!row.imageIdea) row.problems.push("ide gambar kosong");
    if (!row.verseText) row.warnings.push("teks ayat kosong — video tanpa kartu ayat");
    else if (row.script && !verseInScript(row.script, row.verseText))
      row.warnings.push("teks ayat tidak sama persis dengan di script — kartu ayat tidak akan muncul");
    if (!row.caption) row.warnings.push("caption kosong");
    if (row.script.length > 4500) row.warnings.push(`script panjang (${row.script.length} huruf)`);
    out.push(row);
  });
  const seen = new Set<number>();
  out.forEach((r) => {
    if (r.day && seen.has(r.day)) r.problems.push(`hari ${r.day} muncul dua kali`);
    seen.add(r.day);
  });
  return out;
};

export const episodeId = (day: number) => `hari-${String(day).padStart(3, "0")}`;
