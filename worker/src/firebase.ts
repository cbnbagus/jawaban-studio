// Firebase (database, file storage, login check) from the server side.
// Credentials: set GOOGLE_APPLICATION_CREDENTIALS in .env to the path of your service-account JSON file.
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { env, need } from "./config.js";
import { downloadAs } from "./names.js";

const app = initializeApp({ credential: applicationDefault(), storageBucket: env.FIREBASE_STORAGE_BUCKET || undefined });

export const db = getFirestore(app);
export const auth = getAuth(app);
export const now = () => FieldValue.serverTimestamp();

const bucket = () => getStorage(app).bucket(need("FIREBASE_STORAGE_BUCKET"));

// Upload and return a permanent download link (same kind of link the Firebase web SDK makes).
// downloadName: the name the file gets when you save or download it.
export const uploadFile = async (destPath: string, data: Buffer | string, contentType: string, downloadName?: string) => {
  const token = randomUUID();
  const file = bucket().file(destPath);
  const body = typeof data === "string" ? fs.readFileSync(data) : data;
  await file.save(body, {
    resumable: body.length > 8 * 1024 * 1024,
    metadata: {
      contentType,
      ...(downloadName ? { contentDisposition: downloadAs(downloadName) } : {}),
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });
  const b = bucket().name;
  return `https://firebasestorage.googleapis.com/v0/b/${b}/o/${encodeURIComponent(destPath)}?alt=media&token=${token}`;
};

// Downloads can be cut off by a shaky connection ("terminated"), so try up to 3 times.
export const download = async (url: string, dest: string) => {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5 * 60 * 1000) });
      if (!res.ok) throw new Error(`status ${res.status}`);
      fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      return dest;
    } catch (e) {
      lastError = e;
      console.warn(`Unduhan gagal (percobaan ${attempt}/3): ${url.slice(0, 80)}…`, (e as Error).message);
      await new Promise((r) => setTimeout(r, attempt * 3000));
    }
  }
  throw new Error(
    `Unduhan terputus setelah 3x percobaan (cek koneksi internet), lalu klik "Coba lagi". Detail: ${(lastError as Error)?.message ?? lastError}`,
  );
};

// Give a file that is already stored a readable name for "Save as" / download.
export const setDownloadName = async (url: string, downloadName: string) => {
  const m = new URL(url).pathname.match(/\/o\/(.+)$/);
  if (!m) return;
  await bucket().file(decodeURIComponent(m[1])).setMetadata({ contentDisposition: downloadAs(downloadName) });
};

// Is this file really a JPG (by its first bytes, whatever its name says)?
export const isJpegFile = (file: string) => {
  const b = fs.readFileSync(file);
  return b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
};
