import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { GOLD, TEXT } from "./assets";
import { Word } from "./types";

type Page = { words: Word[]; start: number; end: number };

const clean = (t: string) => t.replace(/["“”]/g, "");
const endsPhrase = (t: string) => /[.?!,:;…]["”]?$|\.\.\.$/.test(t);

// Group words into short "pages" (max 4 words / ~24 letters), breaking at punctuation and pauses.
export const buildPages = (words: Word[]): Page[] => {
  const pages: Page[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) pages.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
    cur = [];
  };
  words.forEach((w, i) => {
    const next = words[i + 1];
    const letters = cur.reduce((n, x) => n + x.text.length + 1, 0) + w.text.length;
    if (cur.length && letters > 24) flush();
    cur.push(w);
    const pause = next ? next.start - w.end : 99;
    if (cur.length >= 4 || endsPhrase(w.text) || pause > 0.4) flush();
  });
  flush();
  // keep each page on screen until the next one starts (max +0.6s)
  pages.forEach((p, i) => {
    const nextStart = pages[i + 1]?.start ?? p.end + 0.6;
    p.end = Math.min(nextStart, p.end + 0.6);
  });
  return pages;
};

export const Captions: React.FC<{ words: Word[]; hideRanges: [number, number][] }> = ({ words, hideRanges }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const pages = React.useMemo(() => buildPages(words), [words]);
  const page = pages.find((p) => t >= p.start && t < p.end);
  if (!page) return null;
  if (hideRanges.some(([a, b]) => page.start < b && page.end > a)) return null;

  const appear = interpolate(t, [page.start, page.start + 0.12], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <div
        style={{
          position: "absolute",
          top: 1080,
          width: 900,
          textAlign: "center",
          fontFamily: TEXT,
          fontWeight: 700,
          fontSize: 74,
          lineHeight: 1.22,
          opacity: appear,
          translate: `0px ${interpolate(appear, [0, 1], [14, 0])}px`,
          textShadow: "0 3px 18px rgba(0,0,0,0.75), 0 1px 3px rgba(0,0,0,0.9)",
        }}
      >
        {page.words.map((w, i) => {
          const spoken = t >= w.start;
          const active = spoken && t < w.end + 0.05;
          return (
            <span
              key={i}
              style={{
                color: active ? GOLD : "white",
                opacity: spoken ? 1 : 0.55,
              }}
            >
              {clean(w.text)}
              {i < page.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
