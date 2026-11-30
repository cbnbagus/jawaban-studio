// Usage: npx tsx scripts/render.ts <job.json> <out.mp4>
// In production (Cloud Run, Session 3) the same function receives the job from the dashboard.
import path from "node:path";
import fs from "node:fs";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const [jobPath, outPath = "out/video.mp4"] = process.argv.slice(2);
if (!jobPath) {
  console.error("Usage: npx tsx scripts/render.ts <job.json> <out.mp4>");
  process.exit(1);
}

const job = JSON.parse(fs.readFileSync(jobPath, "utf8"));
const browserExecutable = process.env.CHROME_PATH || null;

const main = async () => {
  const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
  const inputProps = { job };
  const composition = await selectComposition({ serveUrl, id: "Devotional", inputProps, browserExecutable });
  console.log(`Rendering ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps).toFixed(1)}s)…`);
  let last = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    crf: 20,
    audioBitrate: "192k",
    outputLocation: outPath,
    inputProps,
    browserExecutable,
    concurrency: process.env.CONCURRENCY ? Number(process.env.CONCURRENCY) : null,
    onProgress: ({ progress }) => {
      const p = Math.floor(progress * 10);
      if (p !== last) {
        last = p;
        console.log(`${p * 10}%`);
      }
    },
  });
  console.log("Done:", outPath);
};

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
