// Worker server: the dashboard asks, the worker does the heavy work one job at a time.
//
// Two ways of running:
// - On your laptop: jobs wait in a simple line inside this program.
// - Online (Google Cloud Run): jobs wait in a Cloud Tasks queue that hands them back to
//   /tasks/run one at a time, so the work continues even when nobody has the dashboard open.
import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import { CloudTasksClient } from "@google-cloud/tasks";
import { env, IS_CLOUD, missingEnv, optionalMissing, WORK_DIR } from "./config.js";
import { auth, db } from "./firebase.js";
import {
  chooseThumbnail,
  markError,
  markQueued,
  nextDrafts,
  processEpisode,
  regenerateThumbs,
  replaceScene,
  stepRender,
  tidyFiles,
  TMP_ROOT,
} from "./pipeline.js";

/* ---------- the jobs ---------- */

type Job =
  | { action: "process"; id: string }
  | { action: "thumbnails"; id: string }
  | { action: "thumbnail"; id: string; optionIndex?: number; bgUrl?: string }
  | { action: "replaceScene"; id: string; index: number; query?: string }
  | { action: "render"; id: string }
  | { action: "tidyFiles"; id: "_files" }; // all episodes at once, not one day

const runJob = async (job: Job) => {
  try {
    switch (job.action) {
      case "process":
        return await processEpisode(job.id);
      case "thumbnails":
        return await regenerateThumbs(job.id);
      case "thumbnail":
        await chooseThumbnail(job.id, { optionIndex: job.optionIndex, bgUrl: job.bgUrl });
        return await stepRender(job.id);
      case "replaceScene":
        return await replaceScene(job.id, job.index, job.query);
      case "render":
        return await stepRender(job.id);
      case "tidyFiles":
        return await tidyFiles();
    }
  } catch (e) {
    console.error(`[${job.id}]`, e);
    if (job.action !== "tidyFiles") await markError(job.id, e).catch(() => {});
  } finally {
    // Never leave downloads behind, also when a job fails.
    fs.rmSync(path.join(TMP_ROOT, job.id), { recursive: true, force: true });
  }
};

/* ---------- the line (queue) ---------- */

let chain: Promise<void> = Promise.resolve();
let waiting = 0;
let tasks: CloudTasksClient | null = null;

const enqueue = async (req: Request, job: Job, label = "Menunggu giliran…") => {
  if (job.action !== "tidyFiles") await markQueued(job.id, label);
  if (IS_CLOUD) {
    // Hand the job to Cloud Tasks; it calls /tasks/run on this same service.
    tasks ??= new CloudTasksClient();
    const self = `https://${req.get("host")}`;
    await tasks.createTask({
      parent: env.TASKS_QUEUE,
      task: {
        httpRequest: {
          httpMethod: "POST",
          url: `${self}/tasks/run`,
          headers: { "Content-Type": "application/json", "X-Tasks-Secret": env.TASKS_SECRET },
          body: Buffer.from(JSON.stringify(job)).toString("base64"),
        },
        dispatchDeadline: { seconds: 1800 },
      },
    });
    return;
  }
  waiting++;
  chain = chain.then(async () => {
    waiting--;
    await runJob(job);
  });
};

/* ---------- server ---------- */

const app = express();
app.use(cors({ origin: env.DASHBOARD_ORIGIN.split(",").map((s) => s.trim()) }));
app.use(express.json({ limit: "1mb" }));

// Start clean: remove leftovers from earlier runs (downloads and Remotion's temporary files).
fs.rmSync(TMP_ROOT, { recursive: true, force: true });
for (const name of fs.readdirSync(path.join(WORK_DIR, "tmp"))) {
  fs.rmSync(path.join(WORK_DIR, "tmp", name), { recursive: true, force: true });
}
// Temporary files for Chrome while rendering (served on localhost only to this machine's Chrome).
fs.mkdirSync(TMP_ROOT, { recursive: true });
app.use("/files", express.static(TMP_ROOT));

const busyCount = async () => {
  if (!IS_CLOUD) return waiting;
  const snap = await db.collection("episodes").where("status", "in", ["queued", "working", "rendering"]).count().get();
  return snap.data().count;
};

app.get("/health", async (_req, res) => {
  res.json({
    ok: true,
    missing: missingEnv(),
    optionalMissing: optionalMissing(),
    queue: await busyCount().catch(() => 0),
    online: IS_CLOUD,
  });
});

// Cloud Tasks delivers jobs here (online only). Answers when the job is done.
app.post("/tasks/run", async (req, res) => {
  if (!IS_CLOUD || !env.TASKS_SECRET || req.get("X-Tasks-Secret") !== env.TASKS_SECRET) {
    res.status(403).end();
    return;
  }
  await runJob(req.body as Job);
  res.json({ ok: true });
});

const requireUser = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
    const user = await auth.verifyIdToken(token);
    const email = (user.email ?? "").toLowerCase();
    if (!env.ALLOWED_EMAILS.includes(email)) {
      res.status(403).json({ error: `Email ${email} tidak diizinkan` });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Belum login" });
  }
};
app.use("/api", requireUser);

const ok = (res: Response) => res.json({ ok: true });
const id = (req: Request) => String(req.params.id);
const fail = (res: Response, e: unknown) => res.status(500).json({ error: (e as Error).message });

// Voice + clips + thumbnail options (or straight to render if a thumbnail is already chosen).
app.post("/api/episodes/:id/process", async (req, res) => {
  try {
    await enqueue(req, { action: "process", id: id(req) });
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

// Process the next N days that have not started yet (or failed, or only need assembling).
app.post("/api/process-next", async (req, res) => {
  try {
    const count = Math.min(Number(req.body?.count ?? 7), 40);
    const ids = await nextDrafts(count);
    for (const x of ids) await enqueue(req, { action: "process", id: x });
    res.json({ ok: true, queued: ids.length });
  } catch (e) {
    fail(res, e);
  }
});

app.post("/api/episodes/:id/thumbnails", async (req, res) => {
  try {
    await enqueue(req, { action: "thumbnails", id: id(req) });
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

// Choose a thumbnail ({optionIndex} or {bgUrl} of your own picture) — then the video is made.
app.post("/api/episodes/:id/thumbnail", async (req, res) => {
  try {
    await enqueue(req, { action: "thumbnail", id: id(req), optionIndex: req.body?.optionIndex, bgUrl: req.body?.bgUrl });
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

app.post("/api/episodes/:id/scenes/:index/replace", async (req, res) => {
  try {
    await enqueue(req, { action: "replaceScene", id: id(req), index: Number(req.params.index), query: req.body?.query }, "Mengganti klip…");
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

app.post("/api/episodes/:id/render", async (req, res) => {
  try {
    await enqueue(req, { action: "render", id: id(req) });
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

// Thumbnails → JPG and readable file names, for all episodes.
app.post("/api/tidy-files", async (req, res) => {
  try {
    await enqueue(req, { action: "tidyFiles", id: "_files" });
    ok(res);
  } catch (e) {
    fail(res, e);
  }
});

// On the laptop: if the computer slept or the worker was closed mid-job, those days would look
// "busy" forever. On start, mark them as failed so the dashboard shows "Coba lagi".
// (Not online: there, other jobs may really be running at that moment.)
const releaseStuck = async () => {
  if (IS_CLOUD) return;
  try {
    const snap = await db.collection("episodes").where("status", "in", ["queued", "working", "rendering"]).get();
    for (const d of snap.docs) await markError(d.id, new Error("Worker berhenti di tengah proses. Klik 'Coba lagi'."));
    if (!snap.empty) console.log(`${snap.size} episode yang terhenti ditandai untuk dicoba lagi.`);
  } catch (e) {
    console.warn("Tidak bisa memeriksa episode yang terhenti:", (e as Error).message);
  }
};

app.listen(env.PORT, () => {
  void releaseStuck();
  const missing = missingEnv();
  console.log(IS_CLOUD ? `Worker online (port ${env.PORT})` : `Worker jalan di http://localhost:${env.PORT}`);
  if (missing.length) console.log(`Belum diisi: ${missing.join(", ")}`);
});
