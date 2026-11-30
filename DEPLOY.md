# Memasang Jawaban Studio online

Setelah ini kamu cukup membuka **https://ID-PROJECT-KAMU.web.app** dari laptop atau HP. Tidak perlu VS Code, `npm run dev`, atau laptop menyala. Video dibuat di server Google.

Langkah 1–3 cukup **sekali** saja. Langkah 4 juga dipakai lagi setiap kali ada update kode.

---

## 1. Pasang dua program (sekali saja)

1. **Google Cloud CLI**: download installer Windows dari https://cloud.google.com/sdk/docs/install, lalu pasang dengan pilihan bawaan.
2. **Firebase CLI**: buka PowerShell, lalu jalankan:
   ```
   npm install -g firebase-tools
   ```
3. Tutup semua jendela PowerShell, lalu buka yang baru.

## 2. Nyalakan Firebase Hosting (sekali saja)

Buka https://console.firebase.google.com → pilih project-mu → menu **Hosting** → **Get started**. Klik **Next** sampai selesai. Perintah yang ditampilkan di sana **tidak perlu** dijalankan, karena script kita sudah melakukannya.

## 3. Pastikan isian ini sudah benar

- `worker\.env`: semua isian dari SETUP.md sudah terisi, termasuk `ALLOWED_EMAILS=bprabangkara@gmail.com`.
- `dashboard\.env`: isian Firebase sudah benar.

Script akan membuat pengaturan online dari kedua file ini, jadi kamu tidak perlu mengetik ulang API key.

## 4. Jalankan script pemasang

Buka PowerShell di folder proyek (folder yang berisi `deploy.ps1`), lalu jalankan:

```
powershell -ExecutionPolicy Bypass -File .\deploy.ps1
```

Yang akan terjadi:
1. Browser terbuka untuk **login Google**. Pakai akun pemilik project Firebase.
2. Script menyalakan layanan Google Cloud dan membuat antrean kerja.
3. Script memasang worker ke server. **Pertama kali bisa 5–15 menit**, jadi tunggu saja sampai selesai.
4. Browser terbuka lagi untuk **login Firebase**.
5. Script memasang dashboard.
6. Di akhir muncul tulisan hijau: `SELESAI. Buka dashboard di: https://….web.app`

Kalau ada langkah yang gagal, script berhenti dan menulis **GAGAL di langkah: …**. Screenshot jendelanya lalu kirim ke Claude.

## 5. Setelah online

- Buka alamat `.web.app` itu dan login dengan Google. Simpan alamatnya di bookmark atau di layar utama HP.
- Di pojok kanan atas akan tertulis **Worker siap**. Kalau worker sedang "tidur", tunggu beberapa detik saja; server Google membangunkannya otomatis.
- Klik **Tambah artikel** → **Simpan & buat video**, lalu tutup browser kalau mau. Pekerjaan tetap berjalan di server dan dikerjakan satu per satu.
- **Mulai Studio.bat** dan `npm run dev` tidak dipakai lagi. Masih boleh dipakai untuk mencoba sesuatu di laptop.

## Kalau ada update kode dari Claude

Claude mengirim update langsung ke GitHub (`cbnbagus/jawaban-studio`). Di folder proyek jalankan `git pull`, lalu jalankan lagi langkah 4. Script yang sama memasang versi terbaru; login biasanya tidak diminta lagi.

## Biaya

- Server Google hanya ditagih **saat sedang membuat video**, dan tidak ditagih saat diam.
- Server Jawaban memakai 8 CPU supaya video panjang cepat jadi. Untuk 1 video per hari, perkiraan kasarnya beberapa dolar sampai belasan dolar per bulan. Antrean dan hosting dashboard umumnya masuk kuota gratis.
- Pasang **budget alert** di Google Cloud Console → Billing → Budgets & alerts (misalnya $10/bulan) supaya ada peringatan kalau ada yang tidak biasa.
