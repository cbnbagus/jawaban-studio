// Search words for stock clips WITHOUT Gemini: look at the words in each part of the script.
// Each rule: words to look for → a few calm search queries (several, so days don't repeat).

const RULES: { match: RegExp; queries: string[] }[] = [
  { match: /\b(pray|prayer|praying|amen|lord|jesus)\b/i, queries: ["hands folded prayer light", "person praying sunrise", "candle light quiet room", "kneeling silhouette sunset"] },
  { match: /\b(anxious|anxiety|worry|worried|fear|afraid|stress|stressed|panic)\b/i, queries: ["rain on window", "person looking out window", "stormy clouds sky", "woman thinking by window"] },
  { match: /\b(night|3 am|sleep|sleepless|dark|darkness)\b/i, queries: ["night sky stars", "moon night clouds", "dark room window light", "starry sky timelapse"] },
  { match: /\b(valley|mountain|mountains|hill|hills)\b/i, queries: ["mountain valley mist", "foggy hills morning", "mountain landscape clouds", "valley sunrise aerial"] },
  { match: /\b(walk|walking|step|steps|path|road|journey)\b/i, queries: ["person walking forest path", "walking on country road", "footsteps sand beach", "hiker walking trail"] },
  { match: /\b(tired|weary|exhausted|burden|burdened|rest|weak)\b/i, queries: ["person resting bench sunset", "man sitting alone lake", "woman resting eyes closed nature", "quiet afternoon field"] },
  { match: /\b(storm|storms|wave|waves|sea|ocean|wind)\b/i, queries: ["calm ocean waves", "sea waves sunset", "ocean horizon", "wind grass field"] },
  { match: /\b(eagle|eagles|wings|soar|fly|bird|birds)\b/i, queries: ["bird flying sky", "eagle soaring", "birds flying sunset", "seagull flying ocean"] },
  { match: /\b(water|river|stream|rain|thirst|thirsty)\b/i, queries: ["river stream forest", "rain drops leaves", "waterfall nature", "creek flowing rocks"] },
  { match: /\b(heart|broken|brokenhearted|tears|cry|crying|alone|lonely|hurt|pain)\b/i, queries: ["person sitting alone lake", "woman alone window rain", "lonely bench park", "silhouette sad sunset"] },
  { match: /\b(strength|strong|courage|brave|afraid not)\b/i, queries: ["mountain peak sunrise", "person standing on cliff", "sunrise over mountains", "lighthouse sea"] },
  { match: /\b(peace|still|stillness|calm|quiet|silent|silence)\b/i, queries: ["calm lake reflection", "misty lake morning", "still water sunrise", "quiet forest morning"] },
  { match: /\b(forgive|forgiven|forgiveness|grace|mercy|mercies|love|loved)\b/i, queries: ["soft light through trees", "sun rays forest", "warm sunlight window", "golden hour field"] },
  { match: /\b(wait|waiting|patient|patience|time|season)\b/i, queries: ["clouds timelapse sky", "sunrise timelapse", "seasons trees", "clock hands slow"] },
  { match: /\b(phone|email|emails|work|job|bills|busy)\b/i, queries: ["coffee morning window", "person holding coffee cup", "morning routine window light", "desk morning light"] },
  { match: /\b(hope|future|plans|tomorrow|new|morning|dawn|today)\b/i, queries: ["sunrise golden light", "sunrise over field", "morning light curtains", "dawn sky clouds"] },
  { match: /\b(friend|friends|family|together|brother|sister)\b/i, queries: ["friends walking sunset silhouette", "family walking beach", "two people talking park", "hands holding sunset"] },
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
