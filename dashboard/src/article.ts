// Reads a pasted Jawaban article and prepares it for the voice-over.
//
// - Finds the verse reference (first line, e.g. "1 Tesalonika 5: 16-18") and the verse text
//   (the quoted line right after it).
// - Makes the "Teks VO": the article read as it is, with numbers and Bible references written
//   the way they are spoken ("1 Tesalonika 5:16-18" → "Satu Tesalonika lima ayat enam belas
//   sampai delapan belas"), so the Indonesian voice reads them correctly.

const SATUAN = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];

// Indonesian number words: 16 → "enam belas", 2026 → "dua ribu dua puluh enam".
export const terbilang = (n: number): string => {
  if (n < 12) return n === 0 ? "nol" : SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} belas`;
  if (n < 100) return `${SATUAN[Math.floor(n / 10)]} puluh${n % 10 ? " " + SATUAN[n % 10] : ""}`;
  if (n < 200) return `seratus${n % 100 ? " " + terbilang(n % 100) : ""}`;
  if (n < 1000) return `${SATUAN[Math.floor(n / 100)]} ratus${n % 100 ? " " + terbilang(n % 100) : ""}`;
  if (n < 2000) return `seribu${n % 1000 ? " " + terbilang(n % 1000) : ""}`;
  if (n < 1_000_000) return `${terbilang(Math.floor(n / 1000))} ribu${n % 1000 ? " " + terbilang(n % 1000) : ""}`;
  return String(n);
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Text as pasted from a web page: drop links and odd spaces, keep paragraphs.
export const cleanPasted = (raw: string) =>
  raw
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|www\.)[^)]*\)/g, "$1") // [text](link) → text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[   ]/g, " ")
    .split(/\r?\n/)
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

// "1 Tesalonika 5: 16-18", "Mazmur 23:4", "Yohanes 3:16–17"
const REF = /^((?:[1-3]\s)?[A-Z][a-zA-Z]+(?:\s[A-Z][a-zA-Z]+)?)\s+(\d+)\s*:\s*(\d+)(?:\s*[–-]\s*(\d+))?$/;

export const normalizeRef = (line: string) => {
  const m = line.trim().match(REF);
  if (!m) return null;
  return `${m[1]} ${m[2]}:${m[3]}${m[4] ? `-${m[4]}` : ""}`;
};

export type ParsedArticle = { verseRef: string; verseText: string; body: string };

export const parseArticle = (raw: string): ParsedArticle => {
  const lines = cleanPasted(raw).split("\n");
  let i = lines.findIndex((l) => l !== "");
  let verseRef = "";
  let verseText = "";
  const ref = i >= 0 ? normalizeRef(lines[i]) : null;
  if (ref) {
    verseRef = ref;
    lines[i] = ref;
    const j = lines.findIndex((l, k) => k > i && l !== "");
    const q = j >= 0 ? lines[j].match(/^["“](.+)["”]$/) : null;
    if (q) verseText = q[1].trim();
  }
  return { verseRef, verseText, body: lines.join("\n").trim() };
};

// Numbers and references → spoken words.
export const toSpeech = (text: string) => {
  let s = text;
  // Book numbers: "1 Tesalonika" → "Satu Tesalonika"
  s = s.replace(/(^|[\s(;,"“])([1-3])\s(?=[A-Z][a-z]+\s\d)/g, (_m, pre: string, n: string) => `${pre}${cap(SATUAN[Number(n)])} `);
  // Chapter:verse and verse ranges: "5:16-18" → "5 ayat 16 sampai 18"
  s = s.replace(/(\d+)\s*:\s*(\d+)\s*[–-]\s*(\d+)/g, "$1 ayat $2 sampai $3");
  s = s.replace(/(\d+)\s*:\s*(\d+)/g, "$1 ayat $2");
  // More references in one bracket: "1:6; 2:14" → "… dan …"
  s = s.replace(/(\d)\s*;\s*(?=\d)/g, "$1 dan ");
  // Brackets around references are read as a short pause
  s = s.replace(/\s*\(([^)]*)\)/g, ", $1,").replace(/,\s*([.,;:!?])/g, "$1");
  // Numbered list "1. Lihat …" → "Pertama, lihat …" style is not needed; just read the number
  s = s.replace(/\b\d{1,6}\b/g, (d) => terbilang(Number(d)));
  return s
    .split("\n")
    .map((l) => {
      const line = l.replace(/[ \t]+/g, " ").replace(/ ,/g, ",").replace(/,,+/g, ",").trim();
      // Start each line with a capital ("satu. Lihat" → "Satu. Lihat")
      return cap(line);
    })
    .join("\n")
    .trim();
};

// A line that is only a verse reference gets a full stop, so the voice pauses after it.
const endRefLines = (body: string) =>
  body
    .split("\n")
    .map((l) => (normalizeRef(l) ? `${normalizeRef(l)}.` : l))
    .join("\n");

// Title first, then the article.
export const buildVoText = (title: string, body: string) =>
  `${title.trim().replace(/[.!?]*$/, ".")}\n\n${toSpeech(endRefLines(body))}`;

export const defaultCaption = (title: string, verseRef: string, verseText: string) =>
  [
    title,
    "",
    verseRef && verseText ? `${verseRef}\n"${verseText}"` : verseRef,
    "",
    "Baca renungan lengkapnya di jawaban.com",
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
