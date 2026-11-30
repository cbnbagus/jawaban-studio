// Search words for stock clips WITHOUT Gemini: look at the (Indonesian) words in each part of
// the article. Each rule: Indonesian words to look for → a few calm English search queries
// for Pexels (several, so days don't repeat).

const RULES: { match: RegExp; queries: string[] }[] = [
  { match: /\b(doa|berdoa|doamu|doaku|permohonan|amin|tuhan yesus|bapa)\b/i, queries: ["hands folded prayer light", "person praying sunrise", "candle light quiet room", "kneeling silhouette sunset"] },
  { match: /\b(syukur|bersyukur|mengucap syukur|terima kasih|sukacita|bersukacita)\b/i, queries: ["golden hour field", "woman smiling sunlight", "sunrise over field", "hands raised sunset"] },
  { match: /\b(cemas|kecemasan|khawatir|kuatir|takut|ketakutan|gelisah|stres|panik)\b/i, queries: ["rain on window", "person looking out window", "stormy clouds sky", "woman thinking by window"] },
  { match: /\b(kecewa|kekecewaan|sedih|kesedihan|menangis|air mata|terluka|patah hati|sakit hati|hancur)\b/i, queries: ["person sitting alone lake", "woman alone window rain", "lonely bench park", "silhouette sad sunset"] },
  { match: /\b(malam|tidur|gelap|kegelapan)\b/i, queries: ["night sky stars", "moon night clouds", "dark room window light", "starry sky timelapse"] },
  { match: /\b(lembah|gunung|bukit)\b/i, queries: ["mountain valley mist", "foggy hills morning", "mountain landscape clouds", "valley sunrise aerial"] },
  { match: /\b(jalan|berjalan|langkah|melangkah|perjalanan|menuntun|tuntun)\b/i, queries: ["person walking forest path", "walking on country road", "footsteps sand beach", "hiker walking trail"] },
  { match: /\b(lelah|letih|capek|beban|memikul|lemah|kelemahan|istirahat)\b/i, queries: ["person resting bench sunset", "man sitting alone lake", "quiet afternoon field", "tired man looking at sea"] },
  { match: /\b(badai|ombak|gelombang|laut|lautan|angin)\b/i, queries: ["calm ocean waves", "sea waves sunset", "ocean horizon", "wind grass field"] },
  { match: /\b(rajawali|sayap|terbang|burung)\b/i, queries: ["bird flying sky", "eagle soaring", "birds flying sunset", "seagull flying ocean"] },
  { match: /\b(air|sungai|hujan|haus|mata air)\b/i, queries: ["river stream forest", "rain drops leaves", "waterfall nature", "creek flowing rocks"] },
  { match: /\b(pintu|rencana|harapan|berharap|masa depan|impian)\b/i, queries: ["open door light", "sunrise over city", "road to horizon", "person looking at horizon"] },
  { match: /\b(kuat|kekuatan|teguh|berani|keberanian|iman)\b/i, queries: ["mountain peak sunrise", "person standing on cliff", "sunrise over mountains", "lighthouse sea"] },
  { match: /\b(damai|damai sejahtera|tenang|ketenangan|diam|hening|sunyi)\b/i, queries: ["calm lake reflection", "misty lake morning", "still water sunrise", "quiet forest morning"] },
  { match: /\b(kasih|mengasihi|kasih karunia|anugerah|rahmat|ampun|mengampuni|pengampunan)\b/i, queries: ["soft light through trees", "sun rays forest", "warm sunlight window", "hands holding sunset"] },
  { match: /\b(menunggu|tunggu|sabar|kesabaran|waktu|musim)\b/i, queries: ["clouds timelapse sky", "sunrise timelapse", "seasons trees", "clock hands slow"] },
  { match: /\b(kerja|pekerjaan|tagihan|sibuk|kantor|uang)\b/i, queries: ["coffee morning window", "person holding coffee cup", "desk morning light", "city morning commute"] },
  { match: /\b(tahun|akhir tahun|tahun baru|hari|pagi|fajar)\b/i, queries: ["sunrise golden light", "calendar pages", "morning light curtains", "dawn sky clouds"] },
  { match: /\b(keluarga|teman|sahabat|saudara|bersama|bercerita|mendengarkan)\b/i, queries: ["friends talking sunset", "family walking beach", "two people talking park", "friends coffee conversation"] },
  { match: /\b(alkitab|firman|ayat|membaca)\b/i, queries: ["open bible light", "reading book by window", "hands holding book", "book pages sunlight"] },
  { match: /\b(pelindung|perlindungan|pagar|menjaga|aman)\b/i, queries: ["shelter from rain", "lighthouse night", "fence field sunrise", "parent holding child hand"] },
];

const GENERAL = [
  "sunrise golden light", "calm lake morning", "light through trees", "open sky clouds", "misty forest", "sunset field",
  "rain on window", "person walking path", "quiet beach morning", "flowers in sunlight", "mountain clouds", "candle light quiet",
  "wheat field wind", "river forest", "starry night sky", "foggy hills", "ocean horizon", "leaves sunlight",
];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// One query per scene, matched to its words; varies by day and never repeats inside one video.
export const keywordQueries = (dayKey: string, scenes: string[]): string[] => {
  const used = new Set<string>();
  const seed = hash(dayKey);
  const rotate = (list: string[], by: number) => list.map((_, k) => list[(by + k) % list.length]);
  return scenes.map((text, i) => {
    // Rules whose word appears earliest in this part come first; each rule's queries start
    // at a day-specific spot, so different days get different clips for the same words.
    const hits = RULES.map((r) => ({ r, at: text.search(r.match) }))
      .filter((h) => h.at >= 0)
      .sort((a, b) => a.at - b.at);
    const matched = hits.flatMap((h) => rotate(h.r.queries, seed + i));
    const options = [...matched, ...rotate(GENERAL, seed + i * 5)];
    const q = options.find((o) => !used.has(o)) ?? GENERAL[(seed + i) % GENERAL.length];
    used.add(q);
    return q;
  });
};

// A few photo searches for thumbnail backgrounds, from the title and the start of the article.
export const thumbQueries = (dayKey: string, title: string, text: string): string[] =>
  keywordQueries(`${dayKey}-thumb`, [title, text.slice(0, 800), title + " " + text.slice(800, 1600)]);
