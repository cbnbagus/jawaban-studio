# Cara menyiapkan Jawaban Studio

Jawaban Studio terdiri dari dua bagian:

- **Dashboard**: halaman web yang kamu buka di browser.
- **Worker**: "pekerja" yang membuat VO, mencari klip, membuat thumbnail, dan merakit video.

Pakai **akun kantor** untuk semuanya: Firebase/Google Cloud dengan email `@cbn.or.id`, dan ElevenLabs milik kantor.
Setelah langkah 1–4 di bawah, pasang online dengan [DEPLOY.md](DEPLOY.md), supaya kamu cukup membuka alamat web-nya.

---

## 1. Pasang Node.js

Download dan pasang **Node.js versi 22 (LTS)** dari https://nodejs.org. Pastikan juga Google Chrome sudah terpasang.

## 2. Siapkan Firebase (sekali saja)

1. Buka https://console.firebase.google.com → **Add project**, misalnya dengan nama `devotional-studio`.
2. Firebase kemungkinan meminta upgrade ke paket **Blaze** (bayar sesuai pemakaian) supaya Storage bisa dipakai. Untuk pemakaian 1 video per hari, biayanya kecil. Pasang *budget alert* di Google Cloud supaya aman.
3. **Authentication** → Get started → **Sign-in method** → aktifkan **Google**.
4. **Firestore Database** → Create database → pilih lokasi `asia-southeast2 (Jakarta)` → mode **production**.
5. **Storage** → Get started (lokasi sama).
6. **Aturan keamanan:**
   - Buka **Firestore → Rules**, salin isi `firebase/firestore.rules`, lalu Publish.
   - Buka **Storage → Rules**, salin isi `firebase/storage.rules`, lalu Publish.
   - Di kedua file, ganti `admin@blessingmediaglobal.com` dengan email Google yang kamu pakai untuk login.
7. **Project settings** (ikon gerigi):
   - Di bagian **Your apps**, klik ikon **Web (`</>`)** → daftarkan app → salin nilai `firebaseConfig` ke `dashboard/.env` (lihat langkah 3).
   - Di tab **Service accounts**, klik **Generate new private key**. Simpan filenya sebagai `worker/service-account.json`. **File ini rahasia.** Jangan dikirim ke siapa pun dan jangan di-commit ke GitHub (sudah dikecualikan di `.gitignore`).

## 3. Isi pengaturan (`.env`)

**Dashboard**: salin `dashboard/.env.example` menjadi `dashboard/.env`, lalu isi dari `firebaseConfig`:

| Di .env | Dari firebaseConfig |
|---|---|
| VITE_FIREBASE_API_KEY | apiKey |
| VITE_FIREBASE_AUTH_DOMAIN | authDomain |
| VITE_FIREBASE_PROJECT_ID | projectId |
| VITE_FIREBASE_STORAGE_BUCKET | storageBucket |
| VITE_FIREBASE_APP_ID | appId |

**Worker**: salin `worker/.env.example` menjadi `worker/.env`, lalu isi:

| Di .env | Dari mana |
|---|---|
| ALLOWED_EMAILS | email Google-mu (sama dengan di rules) |
| FIREBASE_STORAGE_BUCKET | sama dengan `storageBucket` di atas |
| ELEVENLABS_API_KEY | elevenlabs.io → profil → API Keys |
| ELEVENLABS_VOICE_ID | elevenlabs.io → Voices → suara yang dipakai di Day 1 → salin **Voice ID** |
| PEXELS_API_KEY | https://www.pexels.com/api/ (gratis) |
| GEMINI_API_KEY | https://aistudio.google.com → Get API key |

`GEMINI_TEXT_MODEL` dan `GEMINI_IMAGE_MODEL` sudah terisi. Kalau suatu hari Google mengganti nama modelnya dan muncul error "model not found", tinggal ganti namanya di sini.

## 4. Jalankan

Pertama kali saja, buka terminal (PowerShell) di folder `devotional-studio`:

```
cd renderer
npm install
cd ..\worker
npm install
cd ..\dashboard
npm install
```

Setiap kali mau bekerja, buka **dua** jendela terminal.

Terminal 1, worker:
```
cd devotional-studio\worker
npm run dev
```
Tunggu sampai muncul `Worker jalan di http://localhost:8080`.

Terminal 2, dashboard:
```
cd devotional-studio\dashboard
npm run dev
```

Lalu buka **http://localhost:5173** di Chrome dan klik **Masuk dengan Google**.

Di pojok kanan atas ada status worker:
- **Worker siap**: semua beres.
- **Pengaturan belum lengkap**: ada isian `.env` worker yang masih kosong. Arahkan mouse ke tulisannya untuk melihat yang mana.
- **Worker mati**: terminal 1 belum jalan.

Saat video pertama dirakit, Remotion mengunduh Chrome khusus (sekitar 100 MB). Itu hanya sekali.

## 5. Alur kerja harian

1. **Pengaturan** → upload logo Jawaban (PNG putih, latar transparan). Cukup sekali.
2. **Musik** → upload 1–3 musik latar yang boleh dipakai di YouTube. Cukup sekali.
3. **Renungan** → **Tambah artikel**:
   - isi tanggal tayang dan judul,
   - tempel isi artikel dari jawaban.com, mulai dari baris ayat,
   - cek **Ayat** dan **Teks ayat** yang terbaca otomatis,
   - cek **Teks VO**: angka dan ayat sudah ditulis seperti diucapkan ("1 Tesalonika 5:16-18" → "Satu Tesalonika lima ayat enam belas sampai delapan belas"). Boleh diedit.
   - klik **Simpan & buat video**.
4. Worker otomatis membuat VO, mencari klip, membuat thumbnail dari foto Pexels, lalu merakit video.
5. Buka artikelnya → tonton videonya. Kalau ada yang kurang pas:
   - klip: **Ganti** di klip itu, lalu **Rakit ulang**,
   - thumbnail: **Foto lain** atau **Upload gambar latar** (judul, ayat dan logo ditempel otomatis), lalu **Rakit ulang**.
6. Klik **Setujui**, lalu **Download video** dan **Download thumbnail (JPG)**, dan salin **Deskripsi YouTube** untuk upload ke YouTube.

**Perkiraan waktu:** artikel sekitar 3–5 menit video. Di server online, merakit satu video biasanya 5–15 menit.

## Masalah umum

| Muncul | Artinya |
|---|---|
| "Worker tidak bisa dihubungi" | Terminal worker belum jalan atau tertutup |
| "Email … tidak diizinkan" | Email login belum ada di `ALLOWED_EMAILS` |
| "Missing or insufficient permissions" | Email belum ada di Firestore/Storage rules |
| "ElevenLabs gagal: 401" | API key ElevenLabs salah |
| "Teks VO terlalu panjang" | ElevenLabs maksimal sekitar 9.500 huruf per video. Pendekkan teks VO-nya |
| Kartu ayat tidak muncul | Teks ayat tidak sama persis dengan yang ada di teks VO |
