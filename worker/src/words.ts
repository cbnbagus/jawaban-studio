// Pure helpers (no network): turn voice timing into words, find the verse, split into scenes.

export type Word = { text: string; start: number; end: number };
export type Segment = { start: number; end: number; text: string };

export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;

// ElevenLabs gives a time for every character; group characters into words (split on spaces/new lines).
export const alignmentToWords = (a: Alignment): Word[] => {
  const words: Word[] = [];
  let text = "";
  let start = 0;
  let end = 0;
  const flush = () => {
    if (text) words.push({ text, start: r2(start), end: r2(end) });
    text = "";
  };
  a.characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      flush();
      return;
    }
    if (!text) start = a.character_start_times_seconds[i];
    text += ch;
    end = a.character_end_times_seconds[i];
  });
  flush();
  return words;
};

export const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']/g, "");

const tokens = (s: string) => s.split(/\s+/).map(norm).filter(Boolean);

// Where is the verse spoken? Returns the time window for the verse card, or null if not found.
export const findVerse = (words: Word[], verseText: string): { start: number; end: number } | null => {
  const v = tokens(verseText);
  if (!v.length) return null;
  const w = words.map((x) => norm(x.text));
  for (let i = 0; i + v.length <= w.length; i++) {
    let ok = true;
    for (let j = 0; j < v.length; j++) {
      if (w[i + j] !== v[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      return { start: r2(Math.max(0, words[i].start - 0.3)), end: r2(words[i + v.length - 1].end + 0.6) };
    }
  }
  return null;
};

// Also used by the import check: is the verse inside the script (ignoring punctuation and capitals)?
export const verseInScript = (script: string, verseText: string) => {
  const s = ` ${tokens(script).join(" ")} `;
  const v = tokens(verseText).join(" ");
  return v.length > 0 && s.includes(` ${v} `);
};

const endsSentence = (t: string) => /[.?!…]["”')]*$/.test(t);

export const sentences = (words: Word[]): Segment[] => {
  const out: Segment[] = [];
  let cur: Word[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const pause = next ? next.start - w.end : 99;
    if (endsSentence(w.text) || pause > 0.6 || !next) {
      out.push({ start: cur[0].start, end: cur[cur.length - 1].end, text: cur.map((x) => x.text).join(" ") });
      cur = [];
    }
  });
  return out;
};

// Group sentences into scenes of roughly `min`–`max` seconds; one stock clip per scene.
export const splitScenes = (words: Word[], min = 12, max = 22): Segment[] => {
  const sents = sentences(words);
  const scenes: Segment[] = [];
  let cur: Segment | null = null;
  for (const s of sents) {
    if (!cur) {
      cur = { ...s };
      continue;
    }
    const curLen = cur.end - cur.start;
    const withNext = s.end - cur.start;
    if (curLen >= min || withNext > max) {
      scenes.push(cur);
      cur = { ...s };
    } else {
      cur.end = s.end;
      cur.text += " " + s.text;
    }
  }
  if (cur) {
    // a very short last scene joins the previous one
    if (scenes.length && cur.end - cur.start < min / 2) {
      const last = scenes[scenes.length - 1];
      last.end = cur.end;
      last.text += " " + cur.text;
    } else scenes.push(cur);
  }
  // make scenes touch: each starts where the previous ends; the first starts at 0
  scenes.forEach((s, i) => {
    s.start = i === 0 ? 0 : scenes[i - 1].end;
  });
  return scenes.map((s) => ({ ...s, start: r2(s.start), end: r2(s.end) }));
};
