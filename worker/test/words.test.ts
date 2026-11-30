// Run: npx tsx test/words.test.ts
// Uses the Day 1 timings to check the pure helpers without any API keys.
import assert from "node:assert/strict";
import fs from "node:fs";
import { alignmentToWords, findVerse, splitScenes, verseInScript, Word } from "../src/words.js";

const job = JSON.parse(fs.readFileSync(new URL("../../renderer/public/sample-day1/job.json", import.meta.url), "utf8"));
const day1: Word[] = job.words;

// Build a fake ElevenLabs alignment from Day 1 words (spaces and new lines between them).
const chars: string[] = [];
const starts: number[] = [];
const ends: number[] = [];
day1.forEach((w, i) => {
  const step = (w.end - w.start) / w.text.length;
  [...w.text].forEach((c, k) => {
    chars.push(c);
    starts.push(w.start + k * step);
    ends.push(w.start + (k + 1) * step);
  });
  if (i < day1.length - 1) {
    chars.push(i % 17 === 16 ? "\n" : " ");
    starts.push(w.end);
    ends.push(day1[i + 1].start);
  }
});
const words = alignmentToWords({ characters: chars, character_start_times_seconds: starts, character_end_times_seconds: ends });
assert.equal(words.length, day1.length, "same number of words");
assert.equal(words[0].text, "Are");
assert.equal(words[words.length - 1].text, "you.");
assert.ok(Math.abs(words[10].start - day1[10].start) < 0.02);
console.log("✓ alignmentToWords:", words.length, "words");

const verseText = "Even though I walk through the darkest valley, I will fear no evil, for you are with me.";
const v = findVerse(words, verseText);
assert.ok(v, "verse found");
assert.ok(v!.start > 18 && v!.start < 22 && v!.end > 26 && v!.end < 30, JSON.stringify(v));
console.log("✓ findVerse:", v);
assert.equal(findVerse(words, "For God so loved the world"), null);

const script = day1.map((w) => w.text).join(" ");
assert.equal(verseInScript(script, verseText), true);
assert.equal(verseInScript(script, "Even though I walk through the dark valley"), false);
console.log("✓ verseInScript");

const scenes = splitScenes(words);
assert.equal(scenes[0].start, 0);
scenes.forEach((s, i) => {
  if (i > 0) assert.equal(s.start, scenes[i - 1].end, "scenes touch");
  assert.ok(s.end > s.start);
});
assert.ok(scenes.length >= 6 && scenes.length <= 14, `scene count ${scenes.length}`);
console.log(`✓ splitScenes: ${scenes.length} scenes`);
scenes.forEach((s, i) => console.log(`  ${i + 1}. ${s.start.toFixed(1)}–${s.end.toFixed(1)}s  ${s.text.slice(0, 70)}…`));
