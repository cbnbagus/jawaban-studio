import { deleteField, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { deleteObject, getDownloadURL, ref as storageRef, uploadBytes } from "firebase/storage";
import React, { useEffect, useState } from "react";
import { db, storage } from "../firebase";

type Brand = { logoUrl?: string; logoPath?: string };

// Brand settings: the logo shown on thumbnails, in the corner of the video and on the end card.
export const Settings: React.FC = () => {
  const [brand, setBrand] = useState<Brand>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => onSnapshot(doc(db, "meta", "brand"), (snap) => setBrand((snap.data() as Brand) ?? {})), []);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== "image/png") {
      setErr("Pakai file PNG (sebaiknya dengan latar transparan).");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const path = `brand/logo-${Date.now()}.png`;
      const r = storageRef(storage, path);
      await uploadBytes(r, file, { contentType: "image/png" });
      const old = brand.logoPath;
      await setDoc(doc(db, "meta", "brand"), { logoUrl: await getDownloadURL(r), logoPath: path, updatedAt: serverTimestamp() }, { merge: true });
      if (old) await deleteObject(storageRef(storage, old)).catch(() => {});
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Hapus logo? Video berikutnya akan memakai tulisan Jawaban.com.")) return;
    const old = brand.logoPath;
    await setDoc(doc(db, "meta", "brand"), { logoUrl: deleteField(), logoPath: deleteField() }, { merge: true });
    if (old) await deleteObject(storageRef(storage, old)).catch(() => {});
  };

  return (
    <div className="page">
      <h1>Pengaturan</h1>
      <div className="card">
        <div className="row between">
          <div>
            <h2>Logo</h2>
            <div className="muted small">
              Dipakai di thumbnail, di pojok kiri atas video, dan di kartu penutup. Pakai PNG berwarna putih atau terang dengan latar transparan,
              karena logo tampil di atas gambar yang gelap. Berlaku untuk video yang dirakit setelah ini.
            </div>
          </div>
          <div className="row gap">
            <label className={`button primary ${busy ? "disabled" : ""}`}>
              {busy ? "Mengunggah…" : brand.logoUrl ? "Ganti logo" : "Upload logo (PNG)"}
              <input type="file" accept="image/png" hidden disabled={busy} onChange={(e) => upload(e.target.files?.[0])} />
            </label>
            {brand.logoUrl && (
              <button className="ghost" onClick={remove}>Hapus</button>
            )}
          </div>
        </div>
        {err && <div className="note red">{err}</div>}
        <div className="logo-preview">
          {brand.logoUrl ? <img src={brand.logoUrl} alt="Logo" /> : <span className="brand-text">JAWABAN.COM</span>}
        </div>
        {!brand.logoUrl && <div className="muted small">Belum ada logo: sementara dipakai tulisan "JAWABAN.COM".</div>}
      </div>
    </div>
  );
};
