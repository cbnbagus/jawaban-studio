import "dotenv/config";
import fs from "node:fs";
import path from "node:path";

// Running on Google Cloud Run? (Cloud Run always sets K_SERVICE.)
export const IS_CLOUD = !!process.env.K_SERVICE;

// All temporary files (downloads, Remotion's render files) go to WORK_DIR — by default the
// ".work" folder next to this project (so on drive D:, not C:). Set before anything uses it.
export const WORK_DIR = path.resolve(process.env.WORK_DIR?.trim() || (IS_CLOUD ? "/tmp/work" : "../.work"));
const tmp = path.join(WORK_DIR, "tmp");
fs.mkdirSync(tmp, { recursive: true });
process.env.TEMP = tmp;
process.env.TMP = tmp;
process.env.TMPDIR = tmp;

// Firebase key file: on your laptop it is worker/service-account.json.
// On Cloud Run no file is needed — the server's own Google account is used.
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync("./service-account.json")) {
  process.env.GOOGLE_APPLICATION_CREDENTIALS = "./service-account.json";
}

const get = (key: string, fallback = "") => (process.env[key] ?? fallback).trim();

export const env = {
  PORT: Number(get("PORT", "8080")),
  // Where Chrome (inside this same machine) can reach the temporary files this worker serves.
  SELF_URL: get("SELF_URL", `http://localhost:${get("PORT", "8080")}`),
  DASHBOARD_ORIGIN: get("DASHBOARD_ORIGIN", "http://localhost:5173"),
  ALLOWED_EMAILS: get("ALLOWED_EMAILS")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  FIREBASE_STORAGE_BUCKET: get("FIREBASE_STORAGE_BUCKET"),
  ELEVENLABS_API_KEY: get("ELEVENLABS_API_KEY"),
  ELEVENLABS_VOICE_ID: get("ELEVENLABS_VOICE_ID"),
  ELEVENLABS_MODEL: get("ELEVENLABS_MODEL", "eleven_multilingual_v2"),
  PEXELS_API_KEY: get("PEXELS_API_KEY"),
  GEMINI_API_KEY: get("GEMINI_API_KEY"),
  GEMINI_TEXT_MODEL: get("GEMINI_TEXT_MODEL", "gemini-3.5-flash-lite"),
  GEMINI_IMAGE_MODEL: get("GEMINI_IMAGE_MODEL", "gemini-3.1-flash-image"),
  CHROME_PATH: get("CHROME_PATH") || null,
  RENDER_CONCURRENCY: get("RENDER_CONCURRENCY") ? Number(get("RENDER_CONCURRENCY")) : null,
  // Online only: the Cloud Tasks queue that hands jobs to this worker one at a time,
  // e.g. projects/<project>/locations/asia-southeast2/queues/devotional
  TASKS_QUEUE: get("TASKS_QUEUE"),
  TASKS_SECRET: get("TASKS_SECRET"),
};

// Which settings are still empty (shown on the dashboard so you know what to fill in).
export const missingEnv = () => [
  ...(IS_CLOUD || (process.env.GOOGLE_APPLICATION_CREDENTIALS && fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS))
    ? []
    : ["service-account.json"]),
  ...(IS_CLOUD && !(env.TASKS_QUEUE && env.TASKS_SECRET) ? ["TASKS_QUEUE/TASKS_SECRET"] : []),
  ...(
    [
      "ALLOWED_EMAILS",
      "FIREBASE_STORAGE_BUCKET",
      "ELEVENLABS_API_KEY",
      "ELEVENLABS_VOICE_ID",
      "PEXELS_API_KEY",
    ] as const
  ).filter((k) => {
    const v = env[k];
    return Array.isArray(v) ? v.length === 0 : !v;
  }),
];

// Optional: without Gemini, clips use general search words and thumbnails must be uploaded.
export const optionalMissing = () => (env.GEMINI_API_KEY ? [] : ["GEMINI_API_KEY"]);

export const need = (key: keyof typeof env) => {
  const v = env[key];
  if (!v || (Array.isArray(v) && v.length === 0)) {
    throw new Error(`Pengaturan ${key} belum diisi di worker/.env`);
  }
  return v as string;
};

// Everything that makes a video belong to this channel.
export const channel = {
  id: "jawaban",
  brand: "Jawaban.com",
  outro: {
    line1: "Sampai jumpa di renungan berikutnya.",
    line2: "Tuhan memberkatimu.",
    line3: "Baca renungan lengkapnya di jawaban.com",
  },
  musicVolume: 0.12,
  // Added to every image idea (only used if a Gemini key is set) so all covers look like one family.
  imageStyle:
    "Horizontal 16:9 photograph. Cinematic, calm and hopeful mood, soft natural light, natural colors, shallow depth of field. " +
    "If a person appears they are on the right side of the frame, seen from behind or as a silhouette, no close-up faces. " +
    "Keep the left half of the image fairly simple and darker so a large title can be placed on it. " +
    "Absolutely no text, letters, numbers, signs, watermarks or logos. No religious icons, no depictions of Jesus.",
  // Guidance for picking stock footage.
  footageStyle:
    "calm, cinematic, natural light; nature, sky, light, quiet everyday moments; people seen from behind, hands, silhouettes or at a distance; " +
    "no text on screen, no churches or religious symbols, no crowds, no city traffic, no fast action",
};
