// One render job = one finished video. The dashboard (Session 2) will produce this JSON.
// `src` values may be a file inside /public (local testing) or a full https URL (production).

export type Word = { text: string; start: number; end: number }; // seconds

export type Scene = {
  src: string; // stock clip
  start: number; // when it appears on the timeline (seconds)
  end: number; // when it ends (seconds)
};

export type Job = {
  channel: string;
  title: string;
  brand: string; // shown as a small watermark and on the end card
  voice: { src: string; duration: number };
  music: { src: string; volume?: number } | null;
  thumbnail: string; // also used as the opening frame and the end-card background
  logo?: string | null; // brand logo (PNG), uploaded in the dashboard's Pengaturan
  verse: {
    ref: string;
    translation?: string;
    text: string;
    start: number;
    end: number;
  } | null;
  scenes: Scene[];
  words: Word[];
  outro: { line1: string; line2?: string; line3?: string };
};

export const FPS = 30;
export const INTRO_HOLD = 1.1; // seconds the cover image stays fully visible
export const INTRO_FADE = 0.7;
export const OUTRO_DURATION = 5; // seconds
export const CROSSFADE = 0.5; // seconds between clips

export const outroStart = (job: Job) => {
  const last = job.words[job.words.length - 1];
  return (last ? last.end : job.voice.duration) + 0.35;
};

export const totalSeconds = (job: Job) => outroStart(job) + OUTRO_DURATION;
