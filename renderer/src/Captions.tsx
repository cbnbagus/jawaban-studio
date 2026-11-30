import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { GOLD, TEXT } from "./assets";
import { Word } from "./types";

type Page = { words: Word[]; start: number; end: number };

const clean = (t: string) => t.replace(/["“”]/g, "");
const endsPhrase = (t: string) => /[.?!,:;…]["”]?$|\.\.\.$/.test(t);

// Landscape (YouTube) subtitles: up to ~2 lines at the bottom, breaking at punctuation and pauses.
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
    if (cur.length && letters > 64) flush();
    cur.push(w);
    const pause = next ? next.start - w.end : 99;
    const strongStop = /[.?!…]["”]?$/.test(w.text);
    if (cur.length >= 11 || strongStop || pause > 0.5 || (endsPhrase(w.text) && cur.length >= 6)) flush();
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
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 90 }}>
      <div
        style={{
          maxWidth: 1500,
          textAlign: "center",
          textWrap: "balance",
          fontFamily: TEXT,
          fontWeight: 700,
          fontSize: 54,
          lineHeight: 1.3,
          opacity: appear,
          translate: `0px ${interpolate(appear, [0, 1], [10, 0])}px`,
          textShadow: "0 3px 16px rgba(0,0,0,0.8), 0 1px 3px rgba(0,0,0,0.9)",
        }}
      >
        {page.words.map((w, i) => {
          const spoken = t >= w.start;
          const active = spoken && t < w.end + 0.05;
          return (
            <span key={i} style={{ color: active ? GOLD : "white", opacity: spoken ? 1 : 0.6 }}>
              {clean(w.text)}
              {i < page.words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
