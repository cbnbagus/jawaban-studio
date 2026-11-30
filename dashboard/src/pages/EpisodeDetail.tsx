import { doc, onSnapshot, serverTimestamp, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import React, { useEffect, useState } from "react";
import { callWorker } from "../api";
import { db, storage } from "../firebase";
import { verseInScript } from "../importer";
import { isJpgUrl, thumbMeta, toJpeg } from "../jpeg";
import { BUSY, Episode } from "../types";
import { formatDate, StatusChip } from "./Episodes";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const EDITABLE = ["title", "verseRef", "translation", "verseText", "script", "caption", "imageIdea"] as const;
type Draft = Pick<Episode, (typeof EDITABLE)[number]>;

export const EpisodeDetail: React.FC<{ id: string }> = ({ id }) => {
  const [ep, setEp] = useState<Episode | null | undefined>(undefined);
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [uploading, setUploading] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        doc(db, "episodes", id),
        (snap) => setEp(snap.exists() ? ({ id: snap.id, ...(snap.data() as Omit<Episode, "id">) } as Episode) : null),
        (e) => setErr(e.message),
      ),
    [id],
  );

  if (ep === undefined) return <div className="page muted">Memuat…</div>;
  if (ep === null) return <div className="page">Episode tidak ditemukan. <a href="#/">Kembali</a></div>;

  const busy = BUSY.includes(ep.status);
  const run = async (path: string, body: unknown = {}) => {
    setErr(null);
    try {
      await callWorker(path, body);
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const uploadOwn = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const r = storageRef(storage, `uploads/${ep.id}/bg-${Date.now()}.jpg`);
      await uploadBytes(r, await toJpeg(file), { contentType: "image/jpeg" });
      await run(`/api/episodes/${ep.id}/thumbnail`, { bgUrl: await getDownloadURL(r) });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  // A finished thumbnail (title already on it) is used exactly as it is.
  const uploadFinished = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const r = storageRef(storage, `uploads/${ep.id}/thumbnail-${Date.now()}.jpg`);
      await uploadBytes(r, await toJpeg(file), thumbMeta(ep));
      const url = await getDownloadURL(r);
      const hasParts = !!ep.voice && !!ep.scenes?.length;
      await updateDoc(doc(db, "episodes", ep.id), {
        thumbnail: url,
        thumbOptions: [...(ep.thumbOptions ?? []), { bg: url, url }],
        video: null,
        status: hasParts ? "ready" : "draft",
        error: null,
        updatedAt: serverTimestamp(),
      });
      if (hasParts) await run(`/api/episodes/${ep.id}/render`);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  // Saving changes clears the parts that depend on them, so they are made again.
  const saveEdits = async () => {
    if (!editing) return;
    const changed = (k: keyof Draft) => editing[k] !== ep[k];
    const patch: Record<string, unknown> = { ...editing, updatedAt: serverTimestamp() };
    let voice = ep.voice;
    let thumbnail = ep.thumbnail;
    let thumbOptions = ep.thumbOptions;
    let video = ep.video;
    if (changed("script") || changed("verseText")) {
      // New voice = new timing, so scenes are re-cut — but the same clips are kept (in order).
      Object.assign(patch, {
        voice: null,
        words: null,
        verse: null,
        scenes: null,
        previousScenes: ep.scenes?.length ? ep.scenes : ep.previousScenes ?? null,
      });
      voice = null;
      video = null;
    }
    if (changed("title") || changed("verseRef")) {
      // Only thumbnails made by the system have the title written on them by the system.
      // A finished thumbnail you uploaded yourself is kept as it is.
      const own = !!ep.thumbnail && !!ep.thumbOptions?.some((o) => o.url === ep.thumbnail && o.bg === o.url);
      if (!own) {
        Object.assign(patch, { thumbOptions: null, thumbnail: null });
        thumbnail = null;
        thumbOptions = null;
      }
      video = null;
    }
    if (changed("translation")) video = null;
    patch.video = video ?? null;
    patch.status = !voice
      ? "draft"
      : !thumbnail
        ? thumbOptions?.length
          ? "needs_thumb"
          : "draft"
        : !video
          ? "ready"
          : ep.status;
    patch.error = null;
    await updateDoc(doc(db, "episodes", ep.id), patch);
    setEditing(null);
  };

  const tidy = async () => {
    await run("/api/tidy-files");
    setInfo("Sedang diubah ke JPG satu per satu di latar. Halaman ini ter-update sendiri.");
  };

  const approve = (yes: boolean) =>
    updateDoc(doc(db, "episodes", ep.id), { status: yes ? "approved" : "review", updatedAt: serverTimestamp() });

  const verseOk = verseInScript(ep.script, ep.verseText);

  return (
    <div className="page">
      <a href="#/" className="muted small">← Semua episode</a>
      <div className="row between">
        <div>
          <h1>
            Hari {ep.day}: {ep.title}
          </h1>
          <div className="muted">
            Tayang {formatDate(ep.publishDate)} · {ep.verseRef} ({ep.translation})
          </div>
        </div>
        <div className="right-col">
          <StatusChip ep={ep} />
          {ep.step && <div className="muted small">{ep.step}</div>}
        </div>
      </div>
      {ep.status === "error" && <div className="note red">Gagal: {ep.error}</div>}
      {err && <div className="note red">{err}</div>}

      {/* Next action */}
      <div className="card actions">
        {(ep.status === "draft" || ep.status === "error") && (
          <>
            <button className="primary" onClick={() => run(`/api/episodes/${ep.id}/process`)}>
              {ep.status === "error" ? "Coba lagi" : "Proses hari ini"}
            </button>
            <span className="muted small">
              {ep.thumbnail
                ? "VO → klip video → video langsung dirakit (thumbnail sudah ada)."
                : "VO → klip video → 3 pilihan thumbnail. Setelah itu kamu pilih thumbnail."}
            </span>
          </>
        )}
        {ep.status === "needs_thumb" && <span>Pilih salah satu thumbnail di bawah. Setelah dipilih, video langsung dirakit.</span>}
        {ep.status === "ready" && (
          <button className="primary" onClick={() => run(`/api/episodes/${ep.id}/render`)}>Rakit video</button>
        )}
        {busy && <span className="muted">Sedang dikerjakan… halaman ini ter-update sendiri.</span>}
        {busy && ep.updatedAt && Date.now() - ep.updatedAt.toMillis() > 45 * 60 * 1000 && (
          <>
            <span className="gold small">Sudah lebih dari 45 menit tanpa kemajuan — sepertinya macet.</span>
            <button onClick={() => run(`/api/episodes/${ep.id}/process`)}>Coba lagi</button>
          </>
        )}
        {ep.status === "review" && (
          <>
            <button className="primary" onClick={() => approve(true)}>Setujui</button>
            <button onClick={() => run(`/api/episodes/${ep.id}/render`)}>Rakit ulang</button>
            <span className="muted small">Tonton dulu videonya. Kalau ada yang mau diganti (klip, thumbnail, teks), ganti lalu rakit ulang.</span>
          </>
        )}
        {ep.status === "approved" && (
          <>
            <span className="green">✓ Disetujui. Jadwal upload otomatis ke Facebook dibuat di Sesi 3.</span>
            <button className="ghost" onClick={() => approve(false)}>Batalkan persetujuan</button>
          </>
        )}
      </div>

      <div className="grid2">
        {/* Video */}
        <div>
          {ep.video ? (
            <div className="card">
              <h2>Video</h2>
              <video className="player" src={ep.video.url} controls poster={ep.thumbnail ?? undefined} />
              <div className="row gap small">
                <a href={ep.video.url} target="_blank" rel="noreferrer">Download video</a>
                {ep.video.musicName && <span className="muted">Musik: {ep.video.musicName}</span>}
              </div>
            </div>
          ) : (
            <div className="card muted">Video belum dirakit.</div>
          )}
          <div className="card">
            <div className="row between">
              <h2>Caption</h2>
              <button className="ghost small" onClick={() => navigator.clipboard.writeText(ep.caption)}>Salin</button>
            </div>
            <p className="pre">{ep.caption || <span className="muted">(kosong)</span>}</p>
          </div>
        </div>

        {/* Thumbnail */}
        <div className="card">
          <div className="row between">
            <h2>Thumbnail</h2>
            <div className="row gap">
              <label className={`button small ${busy || uploading ? "disabled" : ""}`} title="Gambar yang sudah ada judulnya — dipakai apa adanya">
                {uploading ? "Mengunggah…" : "Upload thumbnail jadi"}
                <input type="file" accept="image/*" hidden disabled={busy || uploading} onChange={(e) => uploadFinished(e.target.files?.[0])} />
              </label>
              <label className={`button small ${busy || uploading ? "disabled" : ""}`} title="Gambar tanpa tulisan — judul ditempel otomatis">
                Upload gambar latar
                <input type="file" accept="image/*" hidden disabled={busy || uploading} onChange={(e) => uploadOwn(e.target.files?.[0])} />
              </label>
              {ep.voice && (
                <button className="small" disabled={busy} onClick={() => run(`/api/episodes/${ep.id}/thumbnails`)}>
                  Buat ulang
                </button>
              )}
            </div>
          </div>
          <div className="muted small">Ide gambar: {ep.imageIdea}</div>
          {ep.thumbnail && (
            <div className="row gap small" style={{ marginTop: 8 }}>
              {isJpgUrl(ep.thumbnail) ? (
                <a href={ep.thumbnail} target="_blank" rel="noreferrer">Download thumbnail (JPG)</a>
              ) : info ? (
                <span className="muted">{info}</span>
              ) : (
                <>
                  <span className="gold">Thumbnail ini belum JPG.</span>
                  <button className="small" onClick={tidy}>Ubah semua thumbnail ke JPG</button>
                </>
              )}
            </div>
          )}
          {ep.thumbOptions?.length ? (
            <div className="thumbs">
              {ep.thumbOptions.map((o, i) => {
                const chosen = ep.thumbnail === o.url;
                return (
                  <div key={o.url} className={`thumb ${chosen ? "chosen" : ""}`}>
                    <img src={o.url} alt="" />
                    {chosen ? (
                      <div className="green small center-text">✓ Dipakai</div>
                    ) : (
                      <button className="small" disabled={busy} onClick={() => run(`/api/episodes/${ep.id}/thumbnail`, { optionIndex: i })}>
                        Pakai ini
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="muted small">Belum ada pilihan. Dibuat otomatis saat episode diproses.</div>
          )}
        </div>
      </div>

      {/* Scenes */}
      {(ep.scenes?.length || ep.previousScenes?.length) ? (
        <div className="card">
          <h2>Klip video ({(ep.scenes ?? ep.previousScenes ?? []).length})</h2>
          {ep.scenes?.length ? (
            <p className="muted small">Klip dari Pexels. Kalau ada yang kurang cocok, klik "Ganti" (boleh tulis kata kunci baru dalam bahasa Inggris), lalu rakit ulang.</p>
          ) : (
            <p className="gold small">
              Script sudah diubah. Klip-klip ini disimpan dan akan dipakai lagi (urutannya sama) setelah VO baru dibuat. Klik <b>Proses hari ini</b> di atas.
            </p>
          )}
          <div className="scenes">
            {(ep.scenes ?? ep.previousScenes ?? []).map((s, i) => (
              <div className="scene" key={`${s.pexelsId}-${i}`}>
                <video src={s.src} muted loop playsInline preload="metadata" onMouseEnter={(e) => e.currentTarget.play()} onMouseLeave={(e) => e.currentTarget.pause()} />
                <div className="small">
                  <b>{fmt(s.start)}–{fmt(s.end)}</b> · <span className="muted">"{s.query}"</span>
                </div>
                <div className="tiny muted">{s.text.slice(0, 90)}…</div>
                <button
                  className="small"
                  disabled={busy || !ep.scenes?.length}
                  onClick={() => {
                    const q = window.prompt("Kata kunci klip baru (bahasa Inggris). Kosongkan untuk cari klip lain dengan kata kunci yang sama.", s.query);
                    if (q !== null) run(`/api/episodes/${ep.id}/scenes/${i}/replace`, { query: q });
                  }}
                >
                  Ganti
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Content */}
      <div className="card">
        <div className="row between">
          <h2>Isi</h2>
          {!editing ? (
            <button className="small" disabled={busy} onClick={() => setEditing(Object.fromEntries(EDITABLE.map((k) => [k, ep[k]])) as Draft)}>
              Edit
            </button>
          ) : (
            <div className="row gap">
              <button className="small ghost" onClick={() => setEditing(null)}>Batal</button>
              <button className="small primary" onClick={saveEdits}>Simpan</button>
            </div>
          )}
        </div>
        {editing ? (
          <div className="form">
            <p className="gold small">
              Mengubah script atau teks ayat akan membuat ulang VO; klip video yang sama tetap dipakai dan disesuaikan dengan waktu suara yang baru.
              Kalau judul diubah dan thumbnail-nya buatanmu sendiri, thumbnail tidak ikut berubah — upload ulang kalau judul di gambarnya perlu diganti.
            </p>
            {(
              [
                ["title", "Judul", false],
                ["verseRef", "Referensi ayat", false],
                ["translation", "Terjemahan", false],
                ["verseText", "Teks ayat", true],
                ["script", "Script", true],
                ["caption", "Caption", true],
                ["imageIdea", "Ide gambar thumbnail", true],
              ] as const
            ).map(([k, label, multi]) => (
              <label key={k}>
                <span>{label}</span>
                {multi ? (
                  <textarea rows={k === "script" ? 16 : 3} value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                ) : (
                  <input value={editing[k]} onChange={(e) => setEditing({ ...editing, [k]: e.target.value })} />
                )}
              </label>
            ))}
            {!verseInScript(editing.script, editing.verseText) && <div className="gold small">! Teks ayat tidak sama persis dengan di script.</div>}
          </div>
        ) : (
          <>
            <div className="small">
              <b>Ayat:</b> “{ep.verseText}” {verseOk ? <span className="green">✓ ada di script</span> : <span className="gold">! tidak sama dengan script</span>}
              {ep.voice && !ep.verse && <span className="gold"> · kartu ayat tidak dipakai (ayat tidak ditemukan di suara)</span>}
            </div>
            <p className="pre script">{ep.script}</p>
            <div className="muted small">
              {ep.script.length.toLocaleString("id-ID")} huruf{ep.voice ? ` · durasi VO ${fmt(ep.voice.duration)}` : ""}
            </div>
            {ep.voice && <audio src={ep.voice.url} controls className="audio" />}
          </>
        )}
      </div>
    </div>
  );
};
