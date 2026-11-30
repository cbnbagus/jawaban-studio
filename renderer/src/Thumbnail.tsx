import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { asset, GOLD, SERIF } from "./assets";

// Cover image in the Day 1 style: background picture + big serif title + small footer line.
// Rendered as a still (1080x1920 JPEG) by the worker.
export type ThumbnailProps = {
  image: string; // background (AI image or uploaded photo)
  title: string;
  verseRef: string;
  brand: string;
};

const titleSize = (title: string) => {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length));
  const byLength = title.length <= 18 ? 200 : title.length <= 28 ? 180 : title.length <= 40 ? 150 : 124;
  const byWord = longestWord >= 11 ? 150 : longestWord >= 9 ? 175 : 999;
  return Math.min(byLength, byWord);
};

export const Thumbnail: React.FC<ThumbnailProps> = ({ image, title, verseRef, brand }) => {
  const size = titleSize(title);
  return (
    <AbsoluteFill style={{ backgroundColor: "#111", fontVariantNumeric: "lining-nums" }}>
      <Img src={asset(image)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse 80% 45% at 50% 52%, rgba(0,0,0,0.30) 0%, rgba(0,0,0,0) 70%), linear-gradient(to bottom, rgba(0,0,0,0) 70%, rgba(0,0,0,0.35) 100%)",
        }}
      />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: "0 90px", paddingTop: 80 }}>
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 600,
            fontSize: size,
            lineHeight: 0.98,
            color: "white",
            textAlign: "center",
            textWrap: "balance",
            textShadow: "0 4px 30px rgba(0,0,0,0.35)",
          }}
        >
          {title}
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 120 }}>
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 600,
            fontSize: 44,
            color: GOLD,
            letterSpacing: 1.5,
            textShadow: "0 1px 10px rgba(0,0,0,0.6)",
          }}
        >
          {verseRef}
          <span style={{ margin: "0 26px", opacity: 0.8 }}>|</span>
          {brand}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
