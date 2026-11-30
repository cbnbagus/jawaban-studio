import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import React, { useMemo, useState } from "react";
import { callWorker } from "../api";
import { buildVoText, cleanPasted, defaultCaption, parseArticle } from "../article";
import { db } from "../firebase";
import { verseInScript } from "../importer";
import { Episode } from "../types";

const pad = (n: number) => String(n).padStart(2, "0");
const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nextDate = (episodes: Episode[]) => {
  const last = episodes.map((e) => e.publishDate).filter(Boolean).sort().pop();
  const d = last ? new Date(`${last}T00:00:00`) : new Date();
  d.setDate(d.getDate() + 1);
  return isoDate(d);
};

export const episodeId = (day: number) => `hari-${String(day).padStart(3, "0")}`;

// Paste one article: verse and verse text are found automatically, the "Teks VO" is prepared
// (numbers and Bible references written as they are spoken) and can still be edited.
export const AddArticle: React.FC<{ episodes: Episode[]; onDone: () => void }> = ({ episodes, onDone }) => {
  const [publishDate, setPublishDate] = useState(() => nextDate(episodes));
  const [title, setTitle] = useState("");
  const [article, setArticle] = useState("");
  const [verseRef, setVerseRef] = useState("");
  const [verseText, setVerseText] = useState("");
  const [vo, setVo] = useState("");
  const [voEdited, setVoEdited] = useState(false);
  const [caption, setCaption] = useState("");
  const [captionEdited, setCaptionEdited] = useState(false);
  const [processNow, setProcessNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const day = useMemo(() => Math.max(0, ...episodes.map((e) => e.day)) + 1, [episodes]);
  const dateTaken = episodes.some((e) => e.publishDate === publishDate);

  // Fill the derived fields again whenever the article or the title changes.
  const refresh = (nextTitle: string, nextArticle: string) => {
    const p = parseArticle(nextArticle);
    setVerseRef(p.verseRef);
    setVerseText(p.verseText);
    if (!voEdited) setVo(nextArticle.trim() ? buildVoText(nextTitle, p.body) : "");
    if (!captionEdited) setCaption(nextTitle || p.verseRef ? defaultCaption(nextTitle, p.verseRef, p.verseText) : "");
  };

  const verseOk = !verseText || verseInScript(vo, verseText);
  const ready = title.trim() && vo.trim() && publishDate;

  const save = async () => {
    setErr(null);
    setSaving(true);
    try {
      const id = episodeId(day);
      await setDoc(doc(db, "episodes", id), {
        day,
        publishDate,
        title: title.trim(),
        verseRef: verseRef.trim(),
        translation: "TB",
        verseText: verseText.trim(),
        script: vo.trim(),
        article: cleanPasted(article),
        caption: caption.trim(),
        imageIdea: title.trim(),
        status: "draft",
        step: null,
        error: null,
        voice: null,
        words: null,
        verse: null,
        scenes: null,
        thumbOptions: null,
        thumbnail: null,
        video: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (processNow) await callWorker(`/api/episodes/${id}/process`);
      onDone();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <h2>Tambah artikel (hari ke-{day})</h2>
      <div className="form">
        <div className="row gap wrap">
          <label style={{ width: 200 }}>
            <span>Tanggal tayang</span>
            <input type="date" value={publishDate} onChange={(e) => setPublishDate(e.target.value)} />
          </label>
          <label style={{ flex: 1, minWidth: 300 }}>
            <span>Judul</span>
            <input
              value={title}
              placeholder="Tetap Bersyukur Walau Tuhan Jawab “Tidak” untuk Doamu"
              onChange={(e) => {
                setTitle(e.target.value);
                refresh(e.target.value, article);
              }}
            />
          </label>
        </div>
        {dateTaken && <div className="gold small">! Sudah ada video lain dengan tanggal tayang ini.</div>}

        <label>
          <span>Isi artikel (tempel dari jawaban.com, mulai dari ayat)</span>
          <textarea
            rows={10}
            value={article}
            onChange={(e) => {
              setArticle(e.target.value);
              refresh(title, e.target.value);
            }}
          />
        </label>

        {article.trim() && (
          <>
            <div className="row gap wrap">
              <label style={{ width: 260 }}>
                <span>Ayat (terbaca otomatis)</span>
                <input value={verseRef} onChange={(e) => setVerseRef(e.target.value)} placeholder="1 Tesalonika 5:16-18" />
              </label>
              <label style={{ flex: 1, minWidth: 300 }}>
                <span>Teks ayat (untuk kartu ayat di video)</span>
                <input value={verseText} onChange={(e) => setVerseText(e.target.value)} />
              </label>
            </div>
            {!verseRef && <div className="gold small">! Ayat tidak terbaca dari baris pertama. Isi manual kalau ingin ada kartu ayat.</div>}

            <label>
              <span>
                Teks VO, yang dibacakan suara. Sudah disiapkan dari artikel: angka dan ayat ditulis seperti diucapkan. Boleh diedit.
                {voEdited && (
                  <button
                    type="button"
                    className="ghost small"
                    onClick={() => {
                      setVoEdited(false);
                      setVo(buildVoText(title, parseArticle(article).body));
                    }}
                  >
                    Buat ulang dari artikel
                  </button>
                )}
              </span>
              <textarea
                rows={14}
                value={vo}
                onChange={(e) => {
                  setVo(e.target.value);
                  setVoEdited(true);
                }}
              />
            </label>
            <div className="muted small">
              {vo.length.toLocaleString("id-ID")} huruf · kira-kira {Math.max(1, Math.round(vo.split(/\s+/).length / 140))} menit
              {vo.length > 9500 && <span className="red"> · terlalu panjang untuk ElevenLabs (maksimal 9.500 huruf)</span>}
            </div>
            {!verseOk && <div className="gold small">! Teks ayat tidak sama persis dengan yang ada di teks VO, jadi kartu ayat tidak akan muncul.</div>}

            <label>
              <span>Deskripsi YouTube</span>
              <textarea
                rows={6}
                value={caption}
                onChange={(e) => {
                  setCaption(e.target.value);
                  setCaptionEdited(true);
                }}
              />
            </label>
          </>
        )}

        {err && <div className="note red">{err}</div>}
        <div className="row gap">
          <button className="primary" disabled={!ready || saving || vo.length > 9500} onClick={save}>
            {saving ? "Menyimpan…" : processNow ? "Simpan & buat video" : "Simpan"}
          </button>
          <label className="row gap small">
            <input type="checkbox" checked={processNow} onChange={(e) => setProcessNow(e.target.checked)} style={{ width: "auto" }} />
            <span>Langsung buat video setelah disimpan</span>
          </label>
          <button className="ghost" onClick={onDone}>Batal</button>
        </div>
      </div>
    </div>
  );
};
