// The production line for one episode (one day).
// Order: voice → stock clips → thumbnail options → (you pick a thumbnail) → render → (you approve).
import fs from "node:fs";
import path from "node:path";
import { channel, env, WORK_DIR } from "./config.js";
import { db, download, isJpegFile, now, setDownloadName, uploadFile } from "./firebase.js";
import { fileBase } from "./names.js";
import { renderPicture, renderThumbnail, renderVideo } from "./render.js";
import { bestFile, footageQueries, generateImage, PexelsVideo, searchPexels, searchPexelsPhotos, textToSpeech } from "./services.js";
import { keywordQueries, thumbQueries } from "./footage.js";
import { findVerse, splitScenes, Word } from "./words.js";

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

export type Episode = {
  id: string;
  day: number;
  publishDate: string;
  title: string;
  verseRef: string;
  translation: string;
  verseText: string;
  script: string;
  caption: string;
  imageIdea: string;
  status: string;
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
};

export const TMP_ROOT = path.join(WORK_DIR, "jobs");
const tmpDir = (id: string) => {
  const d = path.join(TMP_ROOT, id);
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const localUrl = (id: string, name: string) => `${env.SELF_URL}/files/${encodeURIComponent(id)}/${encodeURIComponent(name)}`;

const ref = (id: string) => db.collection("episodes").doc(id);

export const loadEpisode = async (id: string): Promise<Episode> => {
  const snap = await ref(id).get();
  if (!snap.exists) throw new Error(`Episode ${id} tidak ditemukan`);
  return { id, ...(snap.data() as Omit<Episode, "id">) };
};

const setStep = (id: string, step: string) =>
  ref(id).update({ status: "working", step, error: null, updatedAt: now() });

/* ---------- 1. Voice ---------- */

const stepVoice = async (ep: Episode) => {
  const { audio, words, duration } = await textToSpeech(ep.script);
  const url = await uploadFile(`episodes/${ep.id}/voice-${Date.now()}.mp3`, audio, "audio/mpeg");
  const verse = findVerse(words, ep.verseText);
  await ref(ep.id).update({ voice: { url, duration }, words, verse, updatedAt: now() });
};

/* ---------- 2. Stock clips ---------- */

const usedRef = () => db.collection("meta").doc("pexels");
const getUsed = async () => new Set<number>(((await usedRef().get()).data()?.used as number[]) ?? []);
const saveUsed = async (used: Set<number>) => usedRef().set({ used: [...used].slice(-500) });

// Find a clip: prefer one never used before (across all days), looking through up to 3 pages
// of results; if every clip has been used, reuse one rather than fail.
const pickClip = async (query: string, seconds: number, used: Set<number>, avoid: Set<number> = new Set()) => {
  const usable = (v: PexelsVideo) => !!bestFile(v) && !avoid.has(v.id);
  const seen: PexelsVideo[] = [];
  const tryQuery = async (q: string) => {
    for (let page = 1; page <= 3; page++) {
      const videos = await searchPexels(q, page);
      seen.push(...videos);
      const fresh = videos.filter((v) => usable(v) && !used.has(v.id));
      if (fresh.length) return fresh;
      if (videos.length < 40) break; // no more pages
    }
    return [];
  };
  let candidates = await tryQuery(query);
  if (!candidates.length) candidates = await tryQuery("calm nature morning light");
  if (!candidates.length) candidates = seen.filter(usable); // all used before: reuse rather than fail
  if (!candidates.length) throw new Error(`Tidak ada klip Pexels untuk "${query}". Klik "Ganti" dan coba kata kunci lain.`);
  const longEnough = candidates.filter((v) => v.duration >= seconds);
  const v = longEnough[0] ?? [...candidates].sort((a, b) => b.duration - a.duration)[0];
  used.add(v.id);
  const file = bestFile(v)!;
  return { src: file.link, pexelsId: v.id, pexelsUrl: v.url, credit: v.user?.name ?? "Pexels" };
};

const stepClips = async (ep: Episode) => {
  if (!ep.words?.length) throw new Error("VO belum ada");
  const segs = splitScenes(ep.words);
  const keep = ep.previousScenes ?? [];
  let queries: string[] = [];
  if (keep.length >= segs.length) {
    // Script was edited: same clips, in the same order, fitted to the new voice timing.
    const scenes: Scene[] = segs.map((s, i) => ({ ...s, query: keep[i].query, src: keep[i].src, pexelsId: keep[i].pexelsId, pexelsUrl: keep[i].pexelsUrl, credit: keep[i].credit }));
    await ref(ep.id).update({ scenes, previousScenes: null, updatedAt: now() });
    return;
  }
  if (env.GEMINI_API_KEY) {
    try {
      queries = await footageQueries(ep.title, segs.map((s) => s.text));
    } catch (e) {
      console.warn("Gemini queries failed, using script words instead:", e);
    }
  }
  if (!queries.length) queries = keywordQueries(ep.id, segs.map((s) => s.text));
  const used = await getUsed();
  const inThisVideo = new Set<number>(keep.map((k) => k.pexelsId));
  const scenes: Scene[] = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const k = keep[i];
    if (k) {
      scenes.push({ ...s, query: k.query, src: k.src, pexelsId: k.pexelsId, pexelsUrl: k.pexelsUrl, credit: k.credit });
      continue;
    }
    const clip = await pickClip(queries[i], s.end - s.start, used, inThisVideo);
    inThisVideo.add(clip.pexelsId);
    scenes.push({ ...s, query: queries[i], ...clip });
  }
  await saveUsed(used);
  await ref(ep.id).update({ scenes, previousScenes: null, updatedAt: now() });
};

export const replaceScene = async (id: string, index: number, query?: string) => {
  const ep = await loadEpisode(id);
  const scenes = [...(ep.scenes ?? [])];
  const s = scenes[index];
  if (!s) throw new Error("Adegan tidak ditemukan");
  const used = await getUsed();
  scenes.forEach((x) => used.add(x.pexelsId));
  const q = query?.trim() || s.query;
  const clip = await pickClip(q, s.end - s.start, used, new Set(scenes.map((x) => x.pexelsId)));
  scenes[index] = { ...s, query: q, ...clip };
  await saveUsed(used);
  const status = ep.thumbnail ? "ready" : ep.thumbOptions?.length ? "needs_thumb" : "draft";
  await ref(id).update({ scenes, video: null, status, step: null, updatedAt: now() });
};

/* ---------- 3. Thumbnail ---------- */

// The logo uploaded in the dashboard's Pengaturan (null if none yet).
const logoUrl = async () => ((await db.collection("meta").doc("brand").get()).data()?.logoUrl as string | undefined) ?? null;

// Download the logo next to the job's other files and return its local address (or null).
const localLogo = async (id: string) => {
  const url = await logoUrl();
  if (!url) return null;
  const name = "logo.png";
  await download(url, path.join(tmpDir(id), name));
  return localUrl(id, name);
};

const composeThumb = async (ep: Episode, bgUrl: string) => {
  const dir = tmpDir(ep.id);
  const name = `bg-${Date.now()}`;
  await download(bgUrl, path.join(dir, name));
  const out = path.join(dir, `${name}-thumb.jpg`);
  await renderThumbnail(
    { image: localUrl(ep.id, name), title: ep.title, verseRef: ep.verseRef, brand: channel.brand, logo: await localLogo(ep.id) },
    out,
  );
  return uploadFile(`episodes/${ep.id}/thumb-${Date.now()}.jpg`, out, "image/jpeg", `${fileBase(ep)}.jpg`);
};

// Without Gemini: three landscape photos from Pexels that match the article's words.
const pexelsBackgrounds = async (ep: Episode, count: number) => {
  const picked: string[] = [];
  const seen = new Set<number>();
  for (const q of [...thumbQueries(ep.id, ep.title, ep.script), "sunrise golden light", "calm lake morning"]) {
    if (picked.length >= count) break;
    const photos = await searchPexelsPhotos(q);
    const fresh = photos.filter((p) => !seen.has(p.id));
    // a different photo each time "Buat ulang" is pressed
    const start = Math.floor(Math.random() * Math.min(5, Math.max(1, fresh.length)));
    const p = fresh[start] ?? fresh[0];
    if (!p) continue;
    seen.add(p.id);
    picked.push(p.src.large2x || p.src.original);
  }
  if (!picked.length) throw new Error("Tidak ada foto Pexels yang cocok untuk thumbnail. Upload gambar latar sendiri.");
  return picked;
};

const stepThumbOptions = async (ep: Episode, count = 3) => {
  if (!env.GEMINI_API_KEY) {
    const options: { bg: string; url: string }[] = [];
    for (const bg of await pexelsBackgrounds(ep, count)) options.push({ bg, url: await composeThumb(ep, bg) });
    // Use the first one right away (you can switch to another, or upload your own, then re-assemble).
    await ref(ep.id).update({ thumbOptions: options, thumbnail: options[0].url, updatedAt: now() });
    return;
  }
  if (!ep.imageIdea?.trim()) throw new Error("Kolom 'Kata kunci gambar' kosong");
  const results = await Promise.allSettled(Array.from({ length: count }, () => generateImage(ep.imageIdea)));
  const options: { bg: string; url: string }[] = [];
  let firstError: unknown = null;
  for (const r of results) {
    if (r.status === "rejected") {
      firstError ??= r.reason;
      continue;
    }
    const ext = r.value.mime.includes("jpeg") ? "jpg" : "png";
    const bg = await uploadFile(`episodes/${ep.id}/bg-${Date.now()}-${options.length}.${ext}`, r.value.data, r.value.mime);
    options.push({ bg, url: await composeThumb(ep, bg) });
  }
  if (!options.length) throw firstError ?? new Error("Gagal membuat gambar");
  await ref(ep.id).update({ thumbOptions: options, thumbnail: null, status: "needs_thumb", step: null, updatedAt: now() });
};

// Pick one of the generated options, or use your own uploaded picture as the background.
export const chooseThumbnail = async (id: string, choice: { optionIndex?: number; bgUrl?: string }) => {
  const ep = await loadEpisode(id);
  let url: string;
  if (typeof choice.optionIndex === "number") {
    const opt = ep.thumbOptions?.[choice.optionIndex];
    if (!opt) throw new Error("Pilihan thumbnail tidak ditemukan");
    url = opt.url;
  } else if (choice.bgUrl) {
    await setStep(id, "Menempel judul ke gambarmu…");
    url = await composeThumb(ep, choice.bgUrl);
    const opts = [...(ep.thumbOptions ?? []), { bg: choice.bgUrl, url }];
    await ref(id).update({ thumbOptions: opts });
  } else throw new Error("Tidak ada pilihan thumbnail");
  await ref(id).update({ thumbnail: url, updatedAt: now() });
};

/* ---------- 4. Render ---------- */

const pickMusic = async () => {
  const snap = await db.collection("music").where("active", "==", true).get();
  if (snap.empty) return null;
  const docs = snap.docs;
  const d = docs[Math.floor(Math.random() * docs.length)];
  return { url: d.get("url") as string, name: (d.get("name") as string) ?? "music" };
};

export const stepRender = async (id: string) => {
  const ep = await loadEpisode(id);
  if (!ep.voice || !ep.words?.length) throw new Error("VO belum ada");
  if (!ep.scenes?.length) throw new Error("Klip belum ada");
  if (!ep.thumbnail) throw new Error("Thumbnail belum dipilih");
  await setStep(id, "Mengunduh bahan…");
  const dir = tmpDir(id);
  const get = async (url: string, name: string) => {
    await download(url, path.join(dir, name));
    return localUrl(id, name);
  };
  const voice = await get(ep.voice.url, "voice.mp3");
  const thumb = await get(ep.thumbnail, "thumbnail.jpg");
  const scenes = [];
  for (let i = 0; i < ep.scenes.length; i++) {
    const s = ep.scenes[i];
    scenes.push({ src: await get(s.src, `clip${i + 1}.mp4`), start: s.start, end: s.end });
  }
  const music = await pickMusic();
  const musicSrc = music ? await get(music.url, "music.mp3") : null;

  const job = {
    channel: channel.id,
    title: ep.title,
    brand: channel.brand,
    voice: { src: voice, duration: ep.voice.duration },
    music: musicSrc ? { src: musicSrc, volume: channel.musicVolume } : null,
    thumbnail: thumb,
    logo: await localLogo(id),
    verse: ep.verse
      ? { ref: ep.verseRef, translation: ep.translation || undefined, text: ep.verseText, start: ep.verse.start, end: ep.verse.end }
      : null,
    scenes,
    words: ep.words,
    outro: channel.outro,
  };
  fs.writeFileSync(path.join(dir, "job.json"), JSON.stringify(job, null, 1));

  let last = -1;
  await ref(id).update({ status: "rendering", step: "Merakit video 0%" });
  const out = path.join(dir, "video.mp4");
  await renderVideo(job, out, (p) => {
    const pct = Math.floor(p * 10) * 10;
    if (pct !== last) {
      last = pct;
      void ref(id).update({ step: `Merakit video ${pct}%`, updatedAt: now() });
    }
  });
  await ref(id).update({ step: "Mengunggah video…" });
  const url = await uploadFile(`episodes/${id}/video-${Date.now()}.mp4`, out, "video/mp4", `${fileBase(ep)}.mp4`);
  await ref(id).update({
    video: { url, musicName: music?.name ?? null },
    status: "review",
    step: null,
    updatedAt: now(),
  });
  fs.rmSync(dir, { recursive: true, force: true });
};

/* ---------- Tidy files ---------- */

// Turn every thumbnail that is not a JPG (e.g. WEBP) into a JPG, and give thumbnails and
// videos readable names such as "hari-06-come-to-me-when-you-are-weary.jpg" / ".mp4".
export const tidyFiles = async () => {
  const snap = await db.collection("episodes").get();
  const dir = tmpDir("_files");
  let converted = 0;
  for (const d of snap.docs) {
    const ep = { id: d.id, ...(d.data() as Omit<Episode, "id">) } as Episode;
    const base = fileBase(ep);
    try {
      if (ep.thumbnail) {
        const name = `${ep.id}-src`;
        await download(ep.thumbnail, path.join(dir, name));
        if (isJpegFile(path.join(dir, name))) {
          await setDownloadName(ep.thumbnail, `${base}.jpg`);
        } else {
          const out = path.join(dir, `${ep.id}.jpg`);
          await renderPicture(localUrl("_files", name), out);
          const url = await uploadFile(`episodes/${ep.id}/thumbnail-${Date.now()}.jpg`, out, "image/jpeg", `${base}.jpg`);
          // Keep it marked as your own thumbnail (bg = url) if it was.
          const opts = (ep.thumbOptions ?? []).map((o) => (o.url === ep.thumbnail ? { bg: o.bg === o.url ? url : o.bg, url } : o));
          await ref(ep.id).update({ thumbnail: url, thumbOptions: opts });
          converted++;
        }
      }
      if (ep.video?.url) await setDownloadName(ep.video.url, `${base}.mp4`);
    } catch (e) {
      console.warn(`[${ep.id}] merapikan file gagal:`, (e as Error).message);
    }
  }
  console.log(`Rapikan file selesai: ${converted} thumbnail diubah ke JPG.`);
};

/* ---------- Whole line ---------- */

export const processEpisode = async (id: string) => {
  let ep = await loadEpisode(id);
  if (!ep.voice) {
    await setStep(id, "Membuat suara (VO)…");
    await stepVoice(ep);
    ep = await loadEpisode(id);
  }
  if (!ep.scenes?.length) {
    await setStep(id, "Mencari klip video…");
    await stepClips(ep);
    ep = await loadEpisode(id);
  }
  if (ep.thumbnail) return stepRender(id);
  if (!ep.thumbOptions?.length) {
    await setStep(id, "Membuat thumbnail…");
    await stepThumbOptions(ep);
    ep = await loadEpisode(id);
  }
  // Without Gemini the first thumbnail is chosen automatically, so the video is made straight away.
  if (ep.thumbnail) return stepRender(id);
  await ref(id).update({ status: "needs_thumb", step: null });
};

export const regenerateThumbs = async (id: string) => {
  const ep = await loadEpisode(id);
  await setStep(id, "Membuat pilihan thumbnail baru…");
  await stepThumbOptions(ep);
  // New options: keep the current thumbnail until you pick another one.
  const after = await loadEpisode(id);
  const thumbnail = ep.thumbnail ?? after.thumbnail ?? null;
  const status = ep.video && ep.thumbnail ? ep.status === "approved" ? "approved" : "review" : thumbnail && after.scenes?.length ? "ready" : "needs_thumb";
  await ref(id).update({ thumbnail, status, step: null });
};

export const markError = (id: string, e: unknown) =>
  ref(id).update({ status: "error", step: null, error: e instanceof Error ? e.message : String(e), updatedAt: now() });

export const markQueued = (id: string, label: string) =>
  ref(id).update({ status: "queued", step: label, error: null, updatedAt: now() });

export const nextDrafts = async (count: number) => {
  // Days not started yet, days that failed (they continue from the last finished step),
  // and days that only need assembling.
  const snap = await db.collection("episodes").where("status", "in", ["draft", "error", "ready"]).get();
  return snap.docs
    .map((d) => ({ id: d.id, day: d.get("day") as number }))
    .sort((a, b) => a.day - b.day)
    .slice(0, count)
    .map((d) => d.id);
};
