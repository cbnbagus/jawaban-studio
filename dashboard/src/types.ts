export type Word = { text: string; start: number; end: number };

export type Scene = {
  start: number;
  end: number;
  text: string;
  query: string;
  src: string;
  pexelsId: number;
  pexelsUrl: string;
  credit: string;
};

export type Status =
  | "draft"
  | "queued"
  | "working"
  | "needs_thumb"
  | "ready"
  | "rendering"
  | "review"
  | "approved"
  | "error";

export type Episode = {
  id: string;
  day: number;
  publishDate: string; // YYYY-MM-DD
  title: string;
  verseRef: string;
  translation: string;
  verseText: string;
  script: string; // the voice-over text ("Teks VO")
  article?: string; // the article as pasted
  caption: string;
  imageIdea: string;
  status: Status;
  step?: string | null;
  error?: string | null;
  voice?: { url: string; duration: number } | null;
  words?: Word[] | null;
  verse?: { start: number; end: number } | null;
  scenes?: Scene[] | null;
  previousScenes?: Scene[] | null; // clips kept from before a script edit
  thumbOptions?: { bg: string; url: string }[] | null;
  thumbnail?: string | null;
  video?: { url: string; musicName?: string | null } | null;
  updatedAt?: { toMillis: () => number } | null;
};

export const STATUS: Record<Status, { label: string; tone: string }> = {
  draft: { label: "Belum diproses", tone: "gray" },
  queued: { label: "Antre", tone: "blue" },
  working: { label: "Sedang dikerjakan", tone: "blue" },
  needs_thumb: { label: "Pilih thumbnail", tone: "gold" },
  ready: { label: "Siap dirakit", tone: "gold" },
  rendering: { label: "Merakit video", tone: "blue" },
  review: { label: "Siap dicek", tone: "gold" },
  approved: { label: "Disetujui", tone: "green" },
  error: { label: "Gagal", tone: "red" },
};

export const BUSY: Status[] = ["queued", "working", "rendering"];
