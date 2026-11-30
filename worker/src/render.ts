// Uses the Session 1 renderer (../renderer) to make the video and the thumbnail.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { env } from "./config.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const entry = path.resolve(here, "../../renderer/src/index.ts");

// Online, the renderer is bundled once while the server image is built (scripts/prebundle.ts);
// on the laptop it is bundled the first time a video or thumbnail is made.
export const BUNDLE_DIR = path.resolve(here, "../bundle");
let serveUrl: Promise<string> | null = null;
const getServeUrl = () =>
  (serveUrl ??= fs.existsSync(path.join(BUNDLE_DIR, "index.html")) ? Promise.resolve(BUNDLE_DIR) : bundle({ entryPoint: entry }));

// Assets are served by this worker on localhost; Chrome is allowed to read them.
const chromiumOptions = { disableWebSecurity: true };

export const renderVideo = async (job: unknown, out: string, onProgress?: (p: number) => void) => {
  const url = await getServeUrl();
  const inputProps = { job };
  const composition = await selectComposition({
    serveUrl: url,
    id: "Devotional",
    inputProps,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
  });
  await renderMedia({
    composition,
    serveUrl: url,
    codec: "h264",
    crf: 20,
    audioBitrate: "192k",
    outputLocation: out,
    inputProps,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
    concurrency: env.RENDER_CONCURRENCY,
    onProgress: ({ progress }) => onProgress?.(progress),
  });
  return out;
};

export const renderThumbnail = async (
  props: { image: string; title: string; verseRef: string; brand: string; logo?: string | null },
  out: string,
) => {
  const url = await getServeUrl();
  const composition = await selectComposition({
    serveUrl: url,
    id: "Thumbnail",
    inputProps: props,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
  });
  await renderStill({
    composition,
    serveUrl: url,
    output: out,
    inputProps: props,
    imageFormat: "jpeg",
    jpegQuality: 90,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
  });
  return out;
};

// Any picture (WEBP, PNG, …) → a 1280x720 JPG, unchanged otherwise.
export const renderPicture = async (image: string, out: string) => {
  const url = await getServeUrl();
  const inputProps = { image };
  const composition = await selectComposition({
    serveUrl: url,
    id: "Picture",
    inputProps,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
  });
  await renderStill({
    composition,
    serveUrl: url,
    output: out,
    inputProps,
    imageFormat: "jpeg",
    jpegQuality: 92,
    browserExecutable: env.CHROME_PATH,
    chromiumOptions,
  });
  return out;
};
