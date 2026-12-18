# Tahap 6: Inspection Panel

## Tujuan
Membangun Panel Inspeksi Kriptografi untuk membaca metadata `signature.json`, memperlihatkan parameter hash dan ECDSA, identitas penandatangan, informasi public key, serta melakukan pemeriksaan ulang hash jika dokumen asli disediakan.

## Yang ditambahkan
- `client/src/crypto/inspection.js`: membangun laporan inspeksi yang aman, menghitung fingerprint public key tertanam, membandingkannya dengan fingerprint identitas, dan mendeteksi materi private key.
- `client/src/pages/Inspection.jsx`: halaman inspeksi pada route `/inspeksi`.
- `client/src/tests/inspection.test.js`: tes laporan inspeksi, deteksi private key, dan metadata timestamp.
- `client/src/tests/ui-smoke.test.js`: smoke test halaman Inspeksi.
- `client/src/App.jsx`: route `/inspeksi` menggunakan halaman Inspection.

## Informasi yang ditampilkan
- Nama dokumen, identitas penandatangan, timestamp, algoritma SHA-256, ECDSA, dan kurva P-256.
- Hash dokumen, komponen tanda tangan `r` dan `s`, koordinat public key, dan fingerprint.
- Perbandingan hash hasil hitung ulang dengan hash pada signature JSON jika dokumen asli diunggah.
- Perbandingan fingerprint hasil hitung dengan fingerprint pada metadata identitas.

## Keputusan keamanan
1. Private key tidak pernah ditampilkan. Jika signature JSON mengandung field atau materi private key (misalnya `d`, `private_key`, atau PEM private key), inspeksi ditolak.
2. Panel hanya menampilkan field yang dipilih secara eksplisit; tidak menampilkan seluruh isi JSON mentah.
3. Public key di dalam signature JSON hanya untuk inspeksi. Jangan otomatis mempercayainya; gunakan public key tepercaya pada menu Verifikasi.
4. Timestamp adalah metadata dan tidak dilindungi oleh tanda tangan karena yang ditandatangani adalah byte dokumen.
5. Panel inspeksi bukan pengganti verifikasi ECDSA. Status keabsahan tanda tangan tetap harus diperiksa pada menu Verifikasi.
6. Dokumen asli diproses lokal di browser dan tidak diunggah ke backend.

## Instalasi (Windows PowerShell)
Hentikan server dev (`Ctrl+C`), ekstrak ZIP Tahap 6 ke folder induk project dengan menimpa file lama, lalu jalankan:

```powershell
Expand-Archive -Path "PATH_ZIP_TAHAP6" -DestinationPath "C:\Users\User\Documents\Kodingan\sem 5" -Force
cd "C:\Users\User\Documents\Kodingan\sem 5\digital-signature-app"
npm install
npm test
npm run build
npm run dev
```

Buka `http://localhost:5173/inspeksi`.

## Uji manual
1. Buka `/tanda-tangan`, tandatangani dokumen, lalu unduh signature JSON.
2. Buka `/inspeksi` dan unggah signature JSON tersebut.
3. Pastikan nama dokumen, identitas, timestamp, algoritma, kurva, hash, `r`, `s`, dan fingerprint tampil.
4. Pastikan tidak ada private key atau komponen `d` yang ditampilkan.
5. Unggah dokumen asli lalu pilih **Hitung ulang & bandingkan hash**. Hash harus cocok.
6. Ubah satu byte dokumen, unggah ulang, dan bandingkan. Hash harus tidak cocok.
7. Perhatikan catatan bahwa timestamp tidak ikut ditandatangani dan public key tertanam tidak otomatis dipercaya.
8. Uji berkas JSON yang memuat `private_key` atau komponen `d`; panel harus menolak inspeksi.

## Status pengujian
Tes otomatis ditambahkan pada `client/src/tests/inspection.test.js` dan smoke test UI. Jalankan `npm test` dan `npm run build` di komputer pengguna untuk memastikan seluruh project lulus pada lingkungan lokal. Hasil yang belum dijalankan harus tetap dicatat sebagai **Not Run**.
