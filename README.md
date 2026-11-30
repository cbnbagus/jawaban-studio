# Jawaban Studio

Mesin produksi video renungan harian **Jawaban** (jawaban.com): artikel → video YouTube horizontal 16:9 berbahasa Indonesia.
Dibangun dari Devotional Studio (3 Minutes With God), tetapi berdiri sendiri: Firebase, server, dan data terpisah.

## Alur

```
Tempel artikel di dashboard → ayat & teks ayat terbaca otomatis → Teks VO disiapkan (angka & ayat ditulis seperti diucapkan)
  → VO ElevenLabs (bahasa Indonesia, sekalian waktu tiap kata) → klip Pexels landscape (kata kunci dari kata-kata artikel)
  → thumbnail 1280x720 dari foto Pexels + judul + ayat + logo → RAKIT VIDEO 1920x1080 → ✋ tonton & setujui
```

Isi video: cover (thumbnail) → klip dengan subtitle di bawah → kartu ayat yang menyala mengikuti suara → kartu penutup
("Sampai jumpa di renungan berikutnya.") dengan logo. Logo diatur di menu **Pengaturan**.

| Folder | Isi |
|---|---|
| `renderer/` | Template video & thumbnail 16:9 (Remotion) |
| `worker/` | Server yang mengerjakan VO, klip, thumbnail, rakit video (satu per satu) |
| `dashboard/` | Halaman web: login Google, tambah artikel, cek & setujui, musik, pengaturan logo |
| `firebase/` | Aturan keamanan Firestore & Storage |

- Setup pertama kali: [SETUP.md](SETUP.md)
- Pasang online: [DEPLOY.md](DEPLOY.md)

Gemini tidak wajib. Tanpa Gemini, kata kunci klip dan foto thumbnail diambil dari kata-kata di artikel (`worker/src/footage.ts`).

Lisensi Remotion: gratis untuk individu dan perusahaan dengan maksimal 3 karyawan; untuk organisasi yang lebih besar perlu lisensi Company (remotion.pro).
