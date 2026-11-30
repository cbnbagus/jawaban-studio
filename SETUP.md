# Cara menyiapkan dan menjalankan Devotional Studio

Untuk sekarang, semuanya jalan di komputermu sendiri:

- **Dashboard**: halaman web yang kamu buka di browser.
- **Worker**: "pekerja" yang membuat VO, mencari klip, membuat thumbnail, dan merakit video.

Keduanya harus menyala bersamaan. Menaruhnya online (supaya bisa dibuka dari HP dan jalan walau laptop mati) dikerjakan di Sesi 3.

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

1. Di Claude, buka sheet **"3 Minutes With God — Template Script 40 Hari"**, isi, lalu download sebagai **.xlsx**.
2. Di dashboard: **Import tabel 40 hari** → pilih file → cek hasilnya (✗ = belum bisa disimpan, ! = peringatan) → **Simpan**.
3. **Kalau thumbnail sudah kamu buat sendiri:** klik **Upload thumbnail sekaligus** → pilih semua gambarnya → cocokkan tiap gambar dengan judul di sebelahnya → **Simpan**. Nomor hari dibaca dari nama file (misalnya `judul_day_12.jpg` = hari 12). Kalau nomornya salah atau tidak terbaca, ketik nomor yang benar di kotak "Hari". Hari yang sudah punya thumbnail akan langsung dirakit videonya saat diproses, tanpa langkah memilih thumbnail.
4. Upload 1–3 musik piano pelan di menu **Musik**.
5. Klik **Proses 7 hari berikutnya**. Worker membuat VO, mencari klip, dan membuat 3 pilihan thumbnail untuk 7 hari, satu per satu.
6. Hari yang belum punya thumbnail: buka harinya → **Pakai ini** di thumbnail favorit, atau upload gambar sendiri. Setelah itu video langsung dirakit.
7. Tonton videonya → **Setujui**. Kalau ada klip yang kurang cocok, klik **Ganti** di klip itu, lalu **Rakit ulang**.

**Perkiraan waktu:** VO dan klip sekitar 1 menit per hari, thumbnail sekitar 30 detik. Merakit video 2 menit bisa 3–20 menit, tergantung kekuatan komputer. Selama dirakit, komputer jangan sampai tidur.

## Masalah umum

| Muncul | Artinya |
|---|---|
| "Worker tidak bisa dihubungi" | Terminal worker belum jalan atau tertutup |
| "Email … tidak diizinkan" | Email login belum ada di `ALLOWED_EMAILS` |
| "Missing or insufficient permissions" | Email belum ada di Firestore/Storage rules |
| "ElevenLabs gagal: 401" | API key ElevenLabs salah |
| "Gemini tidak mengirim gambar" | Ide gambar ditolak filter keamanan Google. Ubah kalimatnya lalu **Buat ulang** |
| Kartu ayat tidak muncul | Teks ayat tidak sama persis dengan yang diucapkan di script |
