# Tahap 7–10 — Backend, Pengujian, Keamanan, Deployment, dan Dokumentasi

## Ringkasan

Tahap akhir melengkapi project Tahap 2–6 dengan backend Express, SQLite, autentikasi JWT, direktori public key, penyimpanan metadata signature, log aktivitas, dashboard statistik, pengujian API, dan panduan deployment.

## Tahap 7 — Backend dan database

- SQLite dibuat otomatis pada `server/data/app.sqlite`.
- Tabel: `users`, `public_keys`, `document_signatures`, `activity_logs`.
- Registrasi dan login menggunakan bcryptjs serta JWT.
- Direktori public key dapat dibaca publik; publikasi dan pencabutan memerlukan token.
- Endpoint metadata signature hanya menyimpan nama dokumen, hash, komponen r/s, waktu, dan relasi ke public key.
- Log aktivitas dan statistik dashboard memerlukan autentikasi.
- Validasi JWK memastikan kunci EC P-256 publik; properti `d` (private key) ditolak.

### Endpoint API

| Method | Endpoint | Auth | Fungsi |
|---|---|---:|---|
| GET | `/api/health` | Tidak | Health check |
| POST | `/api/auth/register` | Tidak | Registrasi |
| POST | `/api/auth/login` | Tidak | Login dan penerbitan JWT |
| GET | `/api/auth/me` | Ya | Profil akun |
| POST | `/api/keys` | Ya | Publikasikan public key |
| GET | `/api/keys` | Tidak | Daftar public key aktif |
| GET | `/api/keys/:fingerprint` | Tidak | Detail public key |
| DELETE | `/api/keys/:id` | Ya | Cabut public key milik sendiri |
| POST | `/api/signatures` | Ya | Simpan metadata signature |
| POST | `/api/activity` | Ya | Catat aktivitas |
| GET | `/api/activity` | Ya | Riwayat aktivitas pengguna |
| GET | `/api/stats` | Ya | Statistik dashboard |

Header endpoint terlindungi: `Authorization: Bearer <JWT>`.

## Tahap 8 — Pengujian otomatis

Pengujian client menggunakan Vitest yang sudah ada. Pengujian server memakai Vitest + Supertest dan mencakup:

- Health check merespons 200.
- Endpoint privat menolak request tanpa token.
- Private JWK yang memiliki properti `d` ditolak.
- Public key P-256 dapat dipublikasikan dan muncul pada direktori.
- Aktivitas tercatat dan statistik dapat dihitung.

Jalankan seluruh pengujian dengan `npm test`. Jalankan pengujian backend saja dengan `npm run test -w server`.

## Tahap 9 — Keamanan dan deployment

- Private key dibuat, digunakan, dan disimpan oleh browser pengguna; server tidak menyediakan endpoint untuk menerima private key.
- Isi dokumen tidak diunggah. Hanya metadata dan hash yang dapat disimpan.
- Password di-hash menggunakan bcryptjs (cost factor 12).
- JWT memiliki masa berlaku dan secret wajib diganti untuk production.
- Helmet, CORS, batas JSON 1 MB, validasi input, foreign keys, dan parameterized SQL digunakan.
- `.env`, database SQLite, dan private-key files dikecualikan dari Git.
- Production memakai satu layanan Express yang menyajikan `client/dist` dan `/api`.

### Konfigurasi production

1. Salin `.env.example` menjadi `.env`.
2. Atur `NODE_ENV=production`.
3. Atur `JWT_SECRET` menjadi secret acak minimal 32 karakter. Jangan gunakan nilai contoh.
4. Atur `CLIENT_ORIGIN` ke origin deployment yang benar.
5. Pastikan `DATABASE_PATH` berada pada persistent disk/volume jika platform memiliki filesystem sementara.
6. Jalankan `npm install`, `npm run build`, lalu `npm start`.
7. Uji `GET /api/health`, registrasi, login, publikasi public key, dan statistik.
8. Aktifkan HTTPS dari platform deployment.

## Tahap 10 — Dokumentasi dan kriteria selesai

| Kriteria | Bukti implementasi |
|---|---|
| Direktori public key | `GET /api/keys`, `POST /api/keys` |
| Log aktivitas | `POST /api/activity`, `GET /api/activity` |
| Dashboard statistik | `GET /api/stats` dan halaman Dashboard |
| Private key tidak disimpan server | Validasi JWK menolak `d`; tidak ada kolom private key |
| Isi dokumen tidak disimpan server | Tidak ada endpoint upload dokumen; hanya metadata signature |
| Tes backend | `server/src/tests/api.test.js` |
| Petunjuk penggunaan | `README.md`, `docs/KONFIGURASI.md`, dokumen ini |

## Batasan yang perlu dicantumkan dalam laporan

- JWT disimpan pada `sessionStorage` browser dan akan hilang saat sesi tab berakhir; implementasi ini merupakan baseline demonstrasi, bukan rancangan autentikasi enterprise.
- Direktori public key menunjukkan kunci yang dipublikasikan, tetapi belum membuktikan identitas hukum pemilik. Verifikasi identitas memerlukan proses trust/sertifikasi di luar aplikasi.
- Timestamp dalam file signature adalah metadata; ia tidak terlindungi oleh signature dokumen sesuai rancangan Tahap 1.
- Statistik verifikasi dicatat oleh client yang telah login; untuk sistem produksi, event audit perlu kebijakan anti-manipulasi tambahan.
- Tes otomatis dan build harus dijalankan di komputer pengguna setelah `npm install`. Hasil yang belum dijalankan tidak boleh dilaporkan sebagai Pass.
