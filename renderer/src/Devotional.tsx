import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Audio, Video } from "@remotion/media";
import { asset, GOLD, SERIF } from "./assets";
import { Captions } from "./Captions";
import { VerseCard } from "./VerseCard";
import {
  CROSSFADE,
  INTRO_FADE,
  INTRO_HOLD,
  Job,
  OUTRO_DURATION,
  outroStart,
  Scene,
} from "./types";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// One stock clip: fades in over the previous clip and slowly zooms in (calm "Ken Burns" movement).
const SceneClip: React.FC<{ scene: Scene; first: boolean; frames: number }> = ({ scene, first, frames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill
      style={{
        opacity: first ? 1 : interpolate(frame, [0, CROSSFADE * fps], [0, 1], clamp),
        scale: interpolate(frame, [0, frames], [1.0, 1.07], clamp),
      }}
    >
      <Video src={asset(scene.src)} muted loop objectFit="cover" style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};

const Intro: React.FC<{ src: string }> = ({ src }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill
      style={{
        opacity: interpolate(frame, [INTRO_HOLD * fps, (INTRO_HOLD + INTRO_FADE) * fps], [1, 0], {
          ...clamp,
          easing: Easing.inOut(Easing.quad),
        }),
      }}
    >
      <Img src={asset(src)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
  );
};

const Logo: React.FC<{ src: string; height: number; style?: React.CSSProperties }> = ({ src, height, style }) => (
  <Img src={asset(src)} style={{ height, width: "auto", objectFit: "contain", ...style }} />
);

const Outro: React.FC<{ job: Job }> = ({ job }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 0.8 * fps], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  const textIn = interpolate(frame, [0.4 * fps, 1.3 * fps], [0, 1], { ...clamp, easing: Easing.out(Easing.quad) });
  return (
    <AbsoluteFill style={{ opacity: fadeIn, backgroundColor: "black" }}>
      <Img
        src={asset(job.thumbnail)}
        style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(24px) brightness(0.5)", scale: "1.1" }}
      />
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: textIn, padding: 120 }}>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 600, fontSize: 92, color: "white", textAlign: "center", lineHeight: 1.15 }}>
          {job.outro.line1}
        </div>
        {job.outro.line2 ? (
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 64, color: GOLD, marginTop: 24, textAlign: "center" }}>
            {job.outro.line2}
          </div>
        ) : null}
        <div style={{ width: 120, height: 2, backgroundColor: GOLD, opacity: 0.7, margin: "56px 0 36px" }} />
        {job.logo ? (
          <Logo src={job.logo} height={90} />
        ) : (
          <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 44, letterSpacing: 8, color: "white", textTransform: "uppercase" }}>
            {job.brand}
          </div>
        )}
        {job.outro.line3 ? (
          <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 38, color: "white", opacity: 0.85, marginTop: 22 }}>
            {job.outro.line3}
          </div>
        ) : null}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// Small brand mark in the top-left corner (logo if uploaded in Pengaturan, otherwise the name).
const Watermark: React.FC<{ brand: string; logo?: string | null }> = ({ brand, logo }) => (
  <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start", padding: "48px 60px" }}>
    {logo ? (
      <Logo src={logo} height={56} style={{ opacity: 0.85, filter: "drop-shadow(0 1px 6px rgba(0,0,0,0.5))" }} />
    ) : (
      <div
        style={{
          fontFamily: SERIF,
          fontWeight: 600,
          fontSize: 30,
          letterSpacing: 6,
          color: "white",
          opacity: 0.8,
          textTransform: "uppercase",
          textShadow: "0 1px 8px rgba(0,0,0,0.6)",
        }}
      >
        {brand}
      </div>
    )}
  </AbsoluteFill>
);

export const Devotional: React.FC<{ job: Job }> = ({ job }) => {
  const { fps, durationInFrames } = useVideoConfig();
  const oStart = outroStart(job);
  const oFrom = Math.round(oStart * fps);
  const introEnd = INTRO_HOLD + INTRO_FADE;
  const musicVol = job.music?.volume ?? 0.14;

  return (
    <AbsoluteFill style={{ backgroundColor: "black", fontVariantNumeric: "lining-nums" }}>
      {/* 1. Stock clips */}
      {job.scenes.map((s, i) => {
        const from = Math.max(0, Math.round((s.start - (i === 0 ? 0 : CROSSFADE)) * fps));
        const isLast = i === job.scenes.length - 1;
        const until = Math.round((isLast ? oStart + 1 : s.end + CROSSFADE) * fps);
        const frames = Math.max(1, until - from);
        return (
          <Sequence key={i} from={from} durationInFrames={frames} name={`Clip ${i + 1}`}>
            <SceneClip scene={s} first={i === 0} frames={frames} />
          </Sequence>
        );
      })}

      {/* 2. Soft gradient so white text stays readable on bright footage */}
      <AbsoluteFill
        style={{
          background:
            "linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 16%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)",
        }}
      />

      {/* 3. Brand watermark (after the cover image is gone) */}
      <Sequence from={Math.round(introEnd * fps)} durationInFrames={Math.max(1, oFrom - Math.round(introEnd * fps))} name="Watermark">
        <Watermark brand={job.brand} logo={job.logo} />
      </Sequence>

      {/* 4. Word-by-word captions (hidden during cover, verse card and end card) */}
      <Captions
        words={job.words}
        hideRanges={[
          [0, introEnd - 0.2],
          ...(job.verse ? ([[job.verse.start, job.verse.end]] as [number, number][]) : []),
          [oStart - 0.1, 9999],
        ]}
      />

      {/* 5. Verse card */}
      {job.verse ? <VerseCard verse={job.verse} words={job.words} /> : null}

      {/* 6. Cover image as the first frame */}
      <Sequence durationInFrames={Math.round(introEnd * fps)} name="Cover">
        <Intro src={job.thumbnail} />
      </Sequence>

      {/* 7. End card */}
      <Sequence from={oFrom} name="End card">
        <Outro job={job} />
      </Sequence>

      {/* Audio */}
      <Audio src={asset(job.voice.src)} />
      {job.music ? (
        <Audio
          src={asset(job.music.src)}
          loop
          volume={(f) =>
            interpolate(
              f,
              [0, fps * 1.5, oFrom, oFrom + fps * 0.6, durationInFrames - fps * 1.5, durationInFrames],
              [0, musicVol, musicVol, musicVol * 2.2, musicVol * 2.2, 0],
              clamp,
            )
          }
        />
      ) : null}
    </AbsoluteFill>
  );
};
