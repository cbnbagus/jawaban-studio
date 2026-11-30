// Run: CHROME_PATH=/usr/bin/google-chrome npx tsx test/render.test.ts
// Renders a 20-second piece of Day 1 + one thumbnail through the worker's render code,
// with every file fetched over http (the same way the real pipeline does). No API keys needed.
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { renderThumbnail, renderVideo } from "../src/render.js";

const sample = path.resolve("../renderer/public/sample-day1");
const out = path.resolve("test-out");
fs.mkdirSync(out, { recursive: true });

const app = express();
app.use("/files", express.static(sample));
const server = app.listen(8099);
const url = (p: string) => `http://localhost:8099/files/${p}`;

const job = JSON.parse(fs.readFileSync(path.join(sample, "job.json"), "utf8"));
job.words = job.words.filter((w: { end: number }) => w.end < 20);
job.scenes = job.scenes.slice(0, 2).map((s: { src: string }) => ({ ...s, src: url(s.src.replace("sample-day1/", "")) }));
job.voice.src = url("voice.m4a");
job.thumbnail = url("thumbnail.jpg");
job.verse = null;

const t0 = Date.now();
await renderThumbnail(
  { image: url("bg.jpg"), title: "When You Wake Up Anxious", verseRef: "Psalm 23:4", brand: "3 Minutes With God" },
  path.join(out, "thumb.jpg"),
);
console.log("✓ thumbnail", ((Date.now() - t0) / 1000).toFixed(1), "s");
const t1 = Date.now();
await renderVideo(job, path.join(out, "short.mp4"), (p) => process.stdout.write(`\r${Math.round(p * 100)}%`));
console.log("\n✓ video", ((Date.now() - t1) / 1000).toFixed(1), "s");
server.close();
