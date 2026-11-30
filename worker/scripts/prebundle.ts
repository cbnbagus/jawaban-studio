// Runs while the online server image is built: bundles the renderer and downloads
// the Chrome that Remotion uses, so the first video does not have to wait for either.
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser } from "@remotion/renderer";
import { BUNDLE_DIR } from "../src/render.js";

await ensureBrowser();
await bundle({ entryPoint: path.resolve("../renderer/src/index.ts"), outDir: BUNDLE_DIR });
console.log("Renderer bundled to", BUNDLE_DIR);
