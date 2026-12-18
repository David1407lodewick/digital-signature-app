# Tahap 5: Document Verification

## Tujuan
Mengimplementasikan verifikasi dokumen (Bob) sesuai rancangan Tahap 1 dan melanjutkan project dari Tahap 4.

## Yang ditambahkan
- `client/src/crypto/schema.js`: validasi struktur signature JSON, algoritma SHA-256 + ECDSA, kurva P-256, hash hex, signature `r`/`s`, identitas, timestamp, dan public JWK.
- `client/src/crypto/verify.js`: menghitung ulang SHA-256 dari byte dokumen, membandingkan hash, membandingkan fingerprint kunci, menggabungkan `r || s`, lalu menjalankan `crypto.subtle.verify`.
- `client/src/pages/VerifyDocument.jsx`: halaman untuk mengunggah dokumen, signature JSON, dan public key tepercaya (JWK/PEM/public bundle).
- Route `/verifikasi` sekarang menampilkan halaman verifikasi.
- `client/src/tests/verify.test.js`: pengujian skema dan TC1, TC2, TC3.
- `client/src/tests/ui-smoke.test.js`: smoke test halaman verifikasi.

## Keputusan keamanan
1. Public key dari signature JSON tidak pernah dipakai otomatis untuk verifikasi. Pengguna wajib memilih/mengunggah public key secara terpisah.
2. Public key tertanam hanya digunakan untuk perbandingan fingerprint (`keyMatch`).
3. Private key ditolak saat diunggah sebagai public key.
4. Dokumen dan private key tetap diproses lokal di browser; tidak dikirim ke backend.
5. Status `VALID` ditentukan oleh hasil `crypto.subtle.verify` atas byte dokumen dengan public key pilihan penerima. `hashMatch` dan `keyMatch` dilaporkan terpisah, sesuai rancangan.
6. Timestamp dan identitas dalam JSON adalah metadata dan bukan bagian dari data yang ditandatangani.

## Instalasi (Windows PowerShell)
Ekstrak ZIP ke folder induk project, sehingga folder `digital-signature-app` lama tertimpa/terbarui. Hentikan server dev dahulu (`Ctrl+C`).

```powershell
Expand-Archive -Path "PATH_ZIP_TAHAP5" -DestinationPath "C:\Users\User\Documents\Kodingan\sem 5" -Force
cd "C:\Users\User\Documents\Kodingan\sem 5\digital-signature-app"
npm install
npm test
npm run build
npm run dev
```

Buka `http://localhost:5173/verifikasi`.

## Uji manual
1. Buka `/kunci`, buat pasangan kunci Alice dan unduh public key JWK.
2. Buka `/tanda-tangan`, pilih dokumen kecil, gunakan kunci Alice dari sesi, lalu tandatangani.
3. Unduh `signature.json` dan simpan dokumen asli serta public key Alice.
4. Buka `/verifikasi`; unggah dokumen asli, signature JSON, dan public key Alice. Hasil yang diharapkan: **TC1 VALID**, hash cocok, ECDSA valid, fingerprint cocok.
5. Ubah satu karakter dokumen (simpan sebagai file baru), ulangi verifikasi dengan signature dan public key sama. Hasil: **TC2 TIDAK VALID**, hash tidak cocok, ECDSA tidak valid.
6. Kembali gunakan dokumen asli, tetapi unggah public key milik Bob/berkas public key lain. Hasil: **TC3 TIDAK VALID**, hash cocok, ECDSA tidak valid, fingerprint tidak cocok.
7. Coba unggah private key pada kolom public key. Aplikasi harus menolaknya.
8. Klik Reset; semua file dan hasil harus terhapus.

## Matriks pengujian
| ID | Skenario | Expected | Status |
|---|---|---|---|
| T5-01 | Signature JSON valid sesuai skema | Diterima | Belum dijalankan |
| T5-02 | JSON rusak / field wajib hilang | Ditolak | Belum dijalankan |
| T5-03 | Algoritma, kurva, hash, atau r/s tidak valid | Ditolak | Belum dijalankan |
| T5-04 | TC1 dokumen dan public key benar | VALID; hash cocok; ECDSA valid | Belum dijalankan |
| T5-05 | TC2 dokumen diubah | TIDAK VALID; hash dan ECDSA tidak cocok | Belum dijalankan |
| T5-06 | TC3 public key salah | TIDAK VALID; hash cocok; ECDSA tidak valid | Belum dijalankan |
| T5-07 | Private key diberikan sebagai public key | Ditolak | Belum dijalankan |
| T5-08 | Halaman verifikasi dirender | Tidak ada error render | Belum dijalankan |
| T5-09 | Alur unggah dan klik di browser | Hasil TC1-TC3 sesuai | Belum dijalankan |

Status pengujian sengaja belum ditandai Pass: tes perlu benar-benar dijalankan pada lingkungan project dan browser pengguna.
