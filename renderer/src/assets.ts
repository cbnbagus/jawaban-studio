import { staticFile } from "remotion";
import { loadFont } from "@remotion/fonts";

export const asset = (src: string) =>
  /^https?:\/\//.test(src) ? src : staticFile(src);

export const SERIF = "Cormorant Garamond"; // titles, verse, end card
export const TEXT = "Lora"; // captions (sturdier on small phone screens)

const f = (file: string) => staticFile(`fonts/${file}`);

export const fontsReady = Promise.all([
  ...(["500", "600", "700"] as const).flatMap((w) => [
    loadFont({ family: SERIF, url: f(`cormorant-garamond-latin-${w}-normal.woff2`), weight: w }),
    loadFont({ family: SERIF, url: f(`cormorant-garamond-latin-${w}-italic.woff2`), weight: w, style: "italic" }),
    loadFont({ family: TEXT, url: f(`lora-latin-${w}-normal.woff2`), weight: w }),
  ]),
]);

export const GOLD = "#F4D9A6";
