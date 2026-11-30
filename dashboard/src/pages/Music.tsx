import { addDoc, collection, deleteDoc, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import React, { useEffect, useState } from "react";
import { db, storage } from "../firebase";

type Track = { id: string; name: string; url: string; path: string; active: boolean };

export const Music: React.FC = () => {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(query(collection(db, "music"), orderBy("createdAt", "desc")), (snap) =>
        setTracks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Track, "id">) }))),
      ),
    [],
  );

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr(null);
    try {
      for (const f of Array.from(files)) {
        const path = `music/${Date.now()}-${f.name}`;
        const r = storageRef(storage, path);
        await uploadBytes(r, f, { contentType: f.type || "audio/mpeg" });
        await addDoc(collection(db, "music"), {
          name: f.name.replace(/\.[^.]+$/, ""),
          url: await getDownloadURL(r),
          path,
          active: true,
          createdAt: serverTimestamp(),
        });
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (t: Track) => {
    if (!window.confirm(`Hapus musik "${t.name}"?`)) return;
    await deleteDoc(doc(db, "music", t.id));
    await deleteObject(storageRef(storage, t.path)).catch(() => {});
  };

  const active = tracks.filter((t) => t.active).length;

  return (
    <div className="page">
      <div className="row between">
        <div>
          <h1>Musik latar</h1>
          <div className="muted small">
            Setiap video memakai satu musik aktif yang dipilih acak, dengan volume pelan di bawah suara. {active} aktif dari {tracks.length}.
          </div>
        </div>
        <label className={`button primary ${busy ? "disabled" : ""}`}>
          {busy ? "Mengunggah…" : "Upload musik (MP3)"}
          <input type="file" accept="audio/*" multiple hidden disabled={busy} onChange={(e) => upload(e.target.files)} />
        </label>
      </div>
      <p className="muted small">
        Pakai musik yang boleh dipakai di video yang dimonetisasi di Facebook dan YouTube, misalnya buatan Eleven Music (paket berbayar ElevenLabs) atau dari layanan berlangganan seperti Epidemic Sound. Musik Meta Sound Collection hanya boleh untuk Facebook/Instagram.
      </p>
      {err && <div className="note red">{err}</div>}
      {tracks.length === 0 ? (
        <div className="card empty">Belum ada musik. Tanpa musik, video tetap dibuat (hanya suara).</div>
      ) : (
        <div className="card">
          {tracks.map((t) => (
            <div className="track" key={t.id}>
              <label className="row gap">
                <input type="checkbox" checked={t.active} onChange={(e) => updateDoc(doc(db, "music", t.id), { active: e.target.checked })} />
                <span>{t.name}</span>
              </label>
              <audio src={t.url} controls preload="none" />
              <button className="ghost small" onClick={() => remove(t)}>Hapus</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
