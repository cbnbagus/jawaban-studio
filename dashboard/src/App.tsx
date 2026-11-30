import { onAuthStateChanged, signInWithPopup, signOut, User } from "firebase/auth";
import React, { useEffect, useState } from "react";
import { Health, workerHealth } from "./api";
import { auth, googleProvider } from "./firebase";
import { EpisodeDetail } from "./pages/EpisodeDetail";
import { Episodes } from "./pages/Episodes";
import { Music } from "./pages/Music";
import { Settings } from "./pages/Settings";

// Tiny hash router: #/ (articles), #/episode/<id>, #/music, #/settings
const useRoute = () => {
  const [hash, setHash] = useState(window.location.hash || "#/");
  useEffect(() => {
    const on = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return hash.replace(/^#/, "");
};

const WorkerStatus: React.FC = () => {
  const [h, setH] = useState<Health | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const r = await workerHealth();
      if (alive) setH(r);
    };
    tick();
    const t = setInterval(tick, 10000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (h === undefined) return null;
  if (!h) return <span className="chip red" title="Jalankan worker di komputer: cd worker → npm run dev">Worker mati</span>;
  if (h.missing.length) return <span className="chip gold" title={`Belum diisi: ${h.missing.join(", ")}`}>Worker: pengaturan belum lengkap</span>;
  const noGemini = h.optionalMissing?.includes("GEMINI_API_KEY");
  return (
    <span
      className="chip green"
      title={noGemini ? "Tanpa Gemini: klip dicari dengan kata kunci umum, thumbnail harus di-upload sendiri" : undefined}
    >
      Worker siap{noGemini ? " (tanpa Gemini)" : ""}
      {h.queue ? ` · antre ${h.queue}` : ""}
    </span>
  );
};

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const route = useRoute();
  useEffect(() => onAuthStateChanged(auth, setUser), []);

  if (user === undefined) return <div className="center muted">Memuat…</div>;
  if (!user)
    return (
      <div className="center">
        <div className="login card">
          <div className="brand big">Jawaban</div>
          <div className="muted">Devotional Studio</div>
          <button className="primary" onClick={() => signInWithPopup(auth, googleProvider)}>
            Masuk dengan Google
          </button>
        </div>
      </div>
    );

  const episodeMatch = route.match(/^\/episode\/(.+)$/);
  return (
    <div>
      <header className="topbar">
        <div className="brand">Jawaban · Studio</div>
        <nav>
          <a href="#/" className={route === "/" ? "active" : ""}>Renungan</a>
          <a href="#/music" className={route === "/music" ? "active" : ""}>Musik</a>
          <a href="#/settings" className={route === "/settings" ? "active" : ""}>Pengaturan</a>
        </nav>
        <div className="right">
          <WorkerStatus />
          <span className="muted small">{user.email}</span>
          <button className="ghost small" onClick={() => signOut(auth)}>Keluar</button>
        </div>
      </header>
      <main>
        {episodeMatch ? (
          <EpisodeDetail id={decodeURIComponent(episodeMatch[1])} />
        ) : route === "/music" ? (
          <Music />
        ) : route === "/settings" ? (
          <Settings />
        ) : (
          <Episodes />
        )}
      </main>
    </div>
  );
};
