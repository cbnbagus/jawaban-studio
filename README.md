# Devotional Studio

Mesin produksi video devotional otomatis milik Blessing Media Global.
Channel pertama: **3 Minutes With God** (Facebook Page). Fakta Alkitab menyusul sebagai channel kedua.

## Alur

```
Tabel 40 hari (.xlsx/.csv) → import + cek otomatis
  → VO ElevenLabs (sekalian waktu tiap kata) → Gemini pilih kata kunci → klip Pexels
  → Gemini buat 3 gambar → judul ditempel (template) → ✋ kamu pilih thumbnail
  → RAKIT VIDEO → ✋ kamu tonton & setujui → (Sesi 3) jadwal upload ke Page
```

| Folder | Isi |
|---|---|
| `renderer/` | Template video & thumbnail (Remotion) |
| `worker/` | Server yang mengerjakan VO, klip, thumbnail, rakit video (satu per satu) |
| `dashboard/` | Halaman web: login Google, import, cek per hari, musik |
| `firebase/` | Aturan keamanan Firestore & Storage |

**Cara setup & menjalankan: lihat [SETUP.md](SETUP.md).**

| Sesi | Isi | Status |
|---|---|---|
| 1 | `renderer/`: mesin rakit video | ✅ selesai |
| 2 | `worker/` + `dashboard/`: import tabel, VO, klip, thumbnail Gemini, pilih/setujui, musik | ✅ kode selesai; belum dicoba dengan API key asli |
| 3a | Online: dashboard di Firebase Hosting, worker di Cloud Run + antrean Cloud Tasks (lihat [DEPLOY.md](DEPLOY.md)) | ✅ kode siap; dipasang dengan `deploy.ps1` |
| 3b | Jadwal upload otomatis ke Facebook Page & YouTube | belum |

## renderer/

Input satu file **job JSON**, output satu MP4 vertikal 1080×1920 siap upload.

Isi video:
1. **Cover**: thumbnail tampil di 1,1 detik pertama lalu memudar (VO sudah jalan dari detik 0)
2. **Klip stok** dengan crossfade 0,5 detik + zoom pelan
3. **Watermark** nama page di atas
4. **Subtitle kata per kata**: kata yang sedang diucapkan berwarna emas
5. **Kartu ayat**: ayat menyala kata demi kata mengikuti VO; subtitle disembunyikan saat kartu ayat tampil
6. **Kartu penutup**: 4 detik, latar thumbnail blur
7. **Musik latar** (opsional): fade in/out, volume pelan di bawah VO, naik sedikit di kartu penutup

### Format job JSON

Lihat contoh lengkap: `renderer/public/sample-day1/job.json`.

```jsonc
{
  "channel": "3minuteswithgod",
  "title": "When You Wake Up Anxious",
  "brand": "3 Minutes With God",
  "voice": { "src": "https://…/voice.mp3", "duration": 124.08 },
  "music": { "src": "https://…/soft-piano-01.mp3", "volume": 0.14 },   // atau null
  "thumbnail": "https://…/thumb.jpg",
  "verse": { "ref": "Psalm 23:4", "translation": "NIV", "text": "Even though…", "start": 18.66, "end": 28.61 },
  "scenes": [ { "src": "https://…/pexels-123.mp4", "start": 0, "end": 13.27 } ],
  "words":  [ { "text": "Are", "start": 0.0, "end": 0.14 } ],
  "outro": { "line1": "See you tomorrow morning.", "line2": "God is with you." }
}
```

- `src` boleh URL https (produksi) atau nama file di `renderer/public/` (uji lokal).
- `words` di produksi diambil dari ElevenLabs endpoint *with-timestamps*, jadi tidak perlu alat lain.
- Klip yang lebih pendek dari slotnya akan diulang (loop). Di Sesi 2, pemilih klip harus memilih klip yang cukup panjang.

### Menjalankan

```bash
cd renderer
npm install
npx remotion studio                 # pratinjau di browser
npx tsx scripts/render.ts public/sample-day1/job.json out/day1.mp4
```

Di Linux tanpa akses download Chrome, set `CHROME_PATH=/usr/bin/google-chrome`.

### Catatan

- File uji Day 1 (klip, VO) **tidak** ikut di Git karena besar. Taruh sendiri di `renderer/public/sample-day1/`.
- Lisensi Remotion: gratis untuk individu dan perusahaan dengan maksimal 3 karyawan. Kalau tim Blessing Media Global sudah lebih besar, perlu lisensi Company.
