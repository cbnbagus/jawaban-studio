// Calls to outside services: ElevenLabs (voice), Pexels (stock video), Gemini (search words + images).
import { GoogleGenAI } from "@google/genai";
import { channel, env, need } from "./config.js";
import { Alignment, alignmentToWords, Word } from "./words.js";

const errText = async (res: Response) => `${res.status} ${(await res.text()).slice(0, 300)}`;

/* ---------- ElevenLabs ---------- */

export const textToSpeech = async (text: string): Promise<{ audio: Buffer; words: Word[]; duration: number }> => {
  const voice = need("ELEVENLABS_VOICE_ID");
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": need("ELEVENLABS_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: env.ELEVENLABS_MODEL }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs gagal: ${await errText(res)}`);
  const data = (await res.json()) as { audio_base64: string; alignment: Alignment | null };
  if (!data.alignment) throw new Error("ElevenLabs tidak mengirim data waktu per huruf");
  const words = alignmentToWords(data.alignment);
  const ends = data.alignment.character_end_times_seconds;
  return {
    audio: Buffer.from(data.audio_base64, "base64"),
    words,
    duration: Math.round(((ends[ends.length - 1] ?? 0) + 0.3) * 100) / 100,
  };
};

/* ---------- Pexels ---------- */

export type PexelsVideo = {
  id: number;
  url: string; // page on pexels.com
  duration: number;
  user: { name: string };
  video_files: { link: string; width: number; height: number; quality: string | null; file_type: string }[];
};

export const searchPexels = async (query: string, page = 1): Promise<PexelsVideo[]> => {
  const u = new URL("https://api.pexels.com/videos/search");
  u.searchParams.set("query", query);
  u.searchParams.set("orientation", "portrait");
  u.searchParams.set("size", "medium");
  u.searchParams.set("per_page", "40");
  u.searchParams.set("page", String(page));
  const res = await fetch(u, { headers: { Authorization: need("PEXELS_API_KEY") } });
  if (!res.ok) throw new Error(`Pexels gagal: ${await errText(res)}`);
  const data = (await res.json()) as { videos: PexelsVideo[] };
  return data.videos ?? [];
};

// Best file for a 1080x1920 video: portrait, at least ~1080 tall, not 4K (slower to render).
export const bestFile = (v: PexelsVideo) => {
  const files = v.video_files.filter((f) => f.file_type === "video/mp4" && f.height >= f.width && f.height > 0);
  if (!files.length) return null;
  const score = (f: { height: number }) => (f.height >= 1280 && f.height <= 2160 ? 0 : 1) * 10000 + Math.abs(f.height - 1920);
  return [...files].sort((a, b) => score(a) - score(b))[0];
};

/* ---------- Gemini ---------- */

let ai: GoogleGenAI | null = null;
const gemini = () => (ai ??= new GoogleGenAI({ apiKey: need("GEMINI_API_KEY") }));

// One short Pexels search per scene, e.g. "rain on window morning".
export const footageQueries = async (title: string, scenes: string[]): Promise<string[]> => {
  const prompt =
    `You choose stock footage for a calm, 2-minute Christian daily devotional video titled "${title}".\n` +
    `For each numbered part of the voice-over below, give ONE short search query (2 to 4 English words) for the Pexels stock video library. ` +
    `Describe something concrete you can SEE that fits the mood of that part. Style: ${channel.footageStyle}. ` +
    `Do not repeat the same query twice. Answer with a JSON array of ${scenes.length} strings, nothing else.\n\n` +
    scenes.map((s, i) => `${i + 1}. ${s}`).join("\n");
  const res = await gemini().models.generateContent({
    model: env.GEMINI_TEXT_MODEL,
    contents: prompt,
    config: { responseMimeType: "application/json", temperature: 0.7 },
  });
  const parsed = JSON.parse(res.text ?? "[]");
  if (!Array.isArray(parsed)) throw new Error("Gemini tidak mengirim daftar kata kunci");
  return scenes.map((_, i) => String(parsed[i] ?? "calm sunrise nature"));
};

// A background picture for the thumbnail (no text on it — the title is added afterwards).
export const generateImage = async (idea: string): Promise<{ data: Buffer; mime: string }> => {
  const res = await gemini().models.generateContent({
    model: env.GEMINI_IMAGE_MODEL,
    contents: `${idea}. ${channel.imageStyle}`,
    config: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: "9:16" } },
  });
  for (const part of res.candidates?.[0]?.content?.parts ?? []) {
    if (part.inlineData?.data) {
      return { data: Buffer.from(part.inlineData.data, "base64"), mime: part.inlineData.mimeType ?? "image/png" };
    }
  }
  throw new Error("Gemini tidak mengirim gambar (mungkin ditolak filter keamanan — coba ubah ide gambarnya)");
};
