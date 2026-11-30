import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { callWorker } from "../api";
import { db } from "../firebase";
import { Episode, STATUS } from "../types";
import { BulkThumbs } from "./BulkThumbs";
import { ImportPanel } from "./ImportPanel";

export const formatDate = (iso: string) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "—";

export const StatusChip: React.FC<{ ep: Episode }> = ({ ep }) => {
  const s = STATUS[ep.status] ?? { label: ep.status, tone: "gray" };
  return <span className={`chip ${s.tone}`}>{s.label}</span>;
};

export const Episodes: React.FC = () => {
  const [episodes, setEpisodes] = useState<Episode[] | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showThumbs, setShowThumbs] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "episodes"), orderBy("day")),
        (snap) => setEpisodes(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Episode, "id">) }))),
        (e) => setErr(`Tidak bisa membaca data: ${e.message}`),
      ),
    [],
  );

  const processNext = async () => {
    setErr(null);
    try {
      const r = await callWorker("/api/process-next", { count: 7 });
      setMsg(r.queued ? `${r.queued} hari masuk antrean.` : "Tidak ada hari yang belum diproses atau gagal.");
    } catch (e) {
      setErr((e as Error).message);
    }
  };

  const counts = (episodes ?? []).reduce<Record<string, number>>((a, e) => ((a[e.status] = (a[e.status] ?? 0) + 1), a), {});

  return (
    <div className="page">
      <div className="row between">
        <div>
          <h1>Episode</h1>
          <div className="muted small">
            {episodes ? `${episodes.length} hari` : "…"}
            {Object.entries(counts).map(([k, n]) => ` · ${STATUS[k as keyof typeof STATUS]?.label ?? k}: ${n}`)}
          </div>
        </div>
        <div className="row gap">
          <button onClick={() => setShowImport((v) => !v)}>{showImport ? "Tutup import" : "Import tabel 40 hari"}</button>
          {episodes && episodes.length > 0 && (
            <button onClick={() => setShowThumbs((v) => !v)}>{showThumbs ? "Tutup upload" : "Upload thumbnail sekaligus"}</button>
          )}
          <button className="primary" onClick={processNext}>Proses 7 hari berikutnya</button>
        </div>
      </div>
      {msg && <div className="note">{msg}</div>}
      {err && <div className="note red">{err}</div>}
      {showImport && <ImportPanel existing={episodes ?? []} onDone={() => setShowImport(false)} />}
      {showThumbs && episodes && <BulkThumbs episodes={episodes} onDone={() => setShowThumbs(false)} />}

      {episodes && episodes.length === 0 && !showImport && (
        <div className="card empty">Belum ada episode. Klik <b>Import tabel 40 hari</b> untuk mulai.</div>
      )}

      {episodes && episodes.length > 0 && (
        <table className="list">
          <thead>
            <tr>
              <th>Hari</th>
              <th>Tayang</th>
              <th>Judul</th>
              <th>Ayat</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {episodes.map((e) => (
              <tr key={e.id} onClick={() => (window.location.hash = `#/episode/${e.id}`)}>
                <td className="num">{e.day}</td>
                <td>{formatDate(e.publishDate)}</td>
                <td>
                  <div className="row gap">
                    {e.thumbnail && <img className="mini" src={e.thumbnail} alt="" />}
                    <span>{e.title}</span>
                  </div>
                </td>
                <td>{e.verseRef}</td>
                <td>
                  <StatusChip ep={e} />
                  {e.step && <div className="muted small">{e.step}</div>}
                  {e.status === "error" && <div className="red small">{e.error}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
