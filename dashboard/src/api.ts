import { auth } from "./firebase";

export const WORKER_URL = (import.meta.env.VITE_WORKER_URL || "http://localhost:8080").replace(/\/$/, "");

// Ask the worker to do something. Throws with a readable message when it fails.
export const callWorker = async (path: string, body: unknown = {}) => {
  const token = await auth.currentUser?.getIdToken();
  let res: Response;
  try {
    res = await fetch(`${WORKER_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Worker tidak bisa dihubungi. Pastikan worker sedang jalan (npm run dev di folder worker).");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Worker menjawab ${res.status}`);
  return data;
};

export type Health = { ok: boolean; missing: string[]; optionalMissing?: string[]; queue: number } | null;

export const workerHealth = async (): Promise<Health> => {
  try {
    const res = await fetch(`${WORKER_URL}/health`);
    return (await res.json()) as Health;
  } catch {
    return null;
  }
};
