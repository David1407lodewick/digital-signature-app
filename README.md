# Digital Signature App — SHA-256 + ECDSA P-256

Aplikasi tanda tangan digital dokumen berbasis React, Vite, Tailwind CSS, Express, SQLite, dan Web Crypto API.

## Prasyarat
- Node.js 20 atau lebih baru (disarankan Node.js 22 LTS)
- npm 10 atau lebih baru

## Instalasi (Windows PowerShell)

```powershell
# Ekstrak ZIP, lalu masuk ke folder project
cd digital-signature-app

# Salin konfigurasi contoh
Copy-Item .env.example .env

# Instal dependensi
npm install

# Jalankan seluruh pengujian
npm test

# Jalankan aplikasi development (frontend + backend)
npm run dev
```

Buka `http://localhost:5173`. Backend berjalan pada `http://localhost:4000`.

## Alur penggunaan
1. Buka **Akun / Direktori Kunci**, lalu daftar atau masuk untuk memakai direktori dan log.
2. Buka **Pembuat Kunci**, buat pasangan ECDSA P-256, dan unduh private key dengan aman.
3. (Opsional) Publikasikan public key ke direktori. Hanya public key yang dikirim.
4. Buka **Tanda Tangan**, pilih dokumen dan muat private key. Unduh `signature.json`.
5. Bagikan dokumen asli, `signature.json`, dan public key kepada penerima.
6. Penerima membuka **Verifikasi**, memilih dokumen, signature, serta public key tepercaya secara terpisah.
7. Gunakan **Inspeksi Kriptografi** untuk melihat metadata dan hash.

## Konfigurasi `.env`
Lihat `.env.example`. Untuk production, wajib mengganti `JWT_SECRET` dengan nilai acak minimal 32 karakter dan mengatur `CLIENT_ORIGIN` sesuai domain aplikasi. Jangan commit `.env`.

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm install` | Instal semua dependensi workspace |
| `npm run dev` | Jalankan server dan client dalam mode development |
| `npm test` | Jalankan seluruh tes client dan server |
| `npm run test -w client` | Tes modul kriptografi dan UI client |
| `npm run test -w server` | Tes API backend |
| `npm run build` | Build frontend |
| `npm start` | Jalankan Express |

## Keamanan penting
- Jangan bagikan atau unggah private key.
- Server menolak JWK dengan properti private `d`.
- Dokumen dan private key tidak dikirim ke server.
- Server hanya menyimpan metadata signature, public key, akun, dan aktivitas.
- Gunakan HTTPS dan persistent disk untuk deployment.

## Dokumentasi tambahan
- `TAHAP-5-VERIFICATION.md`
- `TAHAP-6-INSPECTION.md`
- `TAHAP-7-10-FINAL.md`
- `docs/KONFIGURASI.md`
