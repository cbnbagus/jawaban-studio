import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { GOLD, SERIF } from "./assets";
import { Job, Word } from "./types";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, "");

// Match each word of the verse text to its spoken timing, so the verse "lights up" as it is read.
const verseTimings = (verseTokens: string[], words: Word[], from: number): (number | null)[] => {
  const pool = words.filter((w) => w.start >= from - 0.05);
  const firstIdx = pool.findIndex((w) => norm(w.text) === norm(verseTokens[0]));
  if (firstIdx < 0) return verseTokens.map(() => null);
  let j = firstIdx;
  return verseTokens.map((tok) => {
    for (let k = j; k < Math.min(j + 4, pool.length); k++) {
      if (norm(pool[k].text) === norm(tok)) {
        j = k + 1;
        return pool[k].start;
      }
    }
    return null;
  });
};

// Landscape: longer verses get a smaller size so they always fit.
const verseSize = (text: string) => (text.length <= 90 ? 82 : text.length <= 160 ? 70 : text.length <= 260 ? 58 : 50);

export const VerseCard: React.FC<{ verse: NonNullable<Job["verse"]>; words: Word[] }> = ({ verse, words }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const tokens = verse.text.split(/\s+/);
  const times = React.useMemo(() => verseTimings(tokens, words, verse.start), [verse, words]);

  const opacity = interpolate(
    t,
    [verse.start, verse.start + 0.5, verse.end - 0.4, verse.end],
    [0, 1, 1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  if (opacity <= 0) return null;

  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill style={{ backgroundColor: "rgba(10,8,6,0.55)" }} />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "90px 220px" }}>
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 600,
            fontSize: 40,
            letterSpacing: 8,
            color: GOLD,
            textTransform: "uppercase",
            marginBottom: 40,
          }}
        >
          {verse.ref}
        </div>
        <div style={{ width: 120, height: 2, backgroundColor: GOLD, opacity: 0.7, marginBottom: 50 }} />
        <div
          style={{
            fontFamily: SERIF,
            fontStyle: "italic",
            fontWeight: 600,
            fontSize: verseSize(verse.text),
            lineHeight: 1.22,
            textWrap: "balance",
            color: "white",
            textAlign: "center",
            textShadow: "0 2px 16px rgba(0,0,0,0.6)",
          }}
        >
          “
          {tokens.map((tok, i) => {
            const at = times[i];
            const lit = at === null ? 1 : interpolate(t, [at - 0.05, at + 0.25], [0.3, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.quad),
            });
            return (
              <span key={i} style={{ opacity: lit }}>
                {tok}
                {i < tokens.length - 1 ? " " : ""}
              </span>
            );
          })}
          ”
        </div>
        {verse.translation ? (
          <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 38, color: "white", opacity: 0.75, marginTop: 44 }}>
            {verse.translation}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
