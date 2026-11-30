import React from "react";
import { AbsoluteFill, Img } from "remotion";
import { asset, GOLD, SERIF } from "./assets";

// YouTube thumbnail (1280x720 JPEG), rendered by the worker:
// background picture, dark fade on the left, big title, verse reference, logo.
export type ThumbnailProps = {
  image: string; // background photo (from Pexels or uploaded)
  title: string;
  verseRef: string;
  brand: string;
  logo?: string | null;
};

const titleSize = (title: string) => {
  const longestWord = Math.max(...title.split(/\s+/).map((w) => w.length));
  const byLength = title.length <= 20 ? 124 : title.length <= 35 ? 108 : title.length <= 50 ? 96 : title.length <= 70 ? 86 : 72;
  const byWord = longestWord >= 13 ? 80 : 999;
  return Math.min(byLength, byWord);
};

export const Thumbnail: React.FC<ThumbnailProps> = ({ image, title, verseRef, brand, logo }) => (
  <AbsoluteFill style={{ backgroundColor: "#111", fontVariantNumeric: "lining-nums" }}>
    <Img src={asset(image)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(to right, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0.05) 80%), linear-gradient(to top, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 35%)",
      }}
    />
    <AbsoluteFill style={{ justifyContent: "center", padding: "0 70px 40px 70px" }}>
      <div style={{ maxWidth: 860 }}>
        {verseRef ? (
          <div
            style={{
              fontFamily: SERIF,
              fontWeight: 700,
              fontSize: 34,
              letterSpacing: 3,
              color: GOLD,
              textTransform: "uppercase",
              marginBottom: 18,
            }}
          >
            {verseRef}
          </div>
        ) : null}
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 700,
            fontSize: titleSize(title),
            lineHeight: 1.04,
            color: "white",
            textWrap: "balance",
            textShadow: "0 3px 24px rgba(0,0,0,0.45)",
          }}
        >
          {title}
        </div>
      </div>
    </AbsoluteFill>
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "flex-start", padding: "0 70px 44px 70px" }}>
      {logo ? (
        <Img src={asset(logo)} style={{ height: 54, width: "auto", objectFit: "contain" }} />
      ) : (
        <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: 30, letterSpacing: 5, color: "white", textTransform: "uppercase", opacity: 0.9 }}>
          {brand}
        </div>
      )}
    </AbsoluteFill>
  </AbsoluteFill>
);
