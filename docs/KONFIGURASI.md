# Daftar Konfigurasi — Final

## Prasyarat
| Item | Versi |
|---|---|
| Node.js | 20 atau lebih baru (disarankan 22 LTS) |
| npm | 10 atau lebih baru |
| Git | versi terbaru |

## Variabel lingkungan (`.env`)
Salin `.env.example` menjadi `.env`.

| Variabel | Default pengembangan | Fungsi |
|---|---|---|
| `PORT` | `4000` | Port backend Express |
| `NODE_ENV` | `development` | `production` mengaktifkan penyajian `client/dist` |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origin yang diizinkan CORS |
| `JWT_SECRET` | secret development | Secret JWT; wajib diganti di production (minimal 32 karakter) |
| `JWT_EXPIRES_IN` | `8h` | Masa berlaku JWT |
| `DATABASE_PATH` | `server/data/app.sqlite` | Lokasi database SQLite |

## Port
| Layanan | Port |
|---|---|
| Frontend Vite (development) | 5173 |
| Backend Express | 4000 |
| Proxy development | `/api` diteruskan ke 4000 |

## Skrip npm
| Perintah | Fungsi |
|---|---|
| `npm install` | Pasang dependensi seluruh workspace dan buat lockfile |
| `npm run dev` | Jalankan backend dan frontend bersamaan |
| `npm test` | Jalankan tes client dan server |
| `npm run test -w client` | Tes modul kriptografi/UI |
| `npm run test -w server` | Tes API dengan Supertest |
| `npm run build` | Build frontend ke `client/dist` |
| `npm start` | Jalankan backend |

## Dependensi utama
| Paket | Lokasi | Fungsi |
|---|---|---|
| React, React DOM, React Router | client | UI dan routing |
| Vite, Tailwind CSS | client (dev) | Build, development, styling |
| Vitest | client dan server (dev) | Pengujian otomatis |
| Express, CORS, Helmet, dotenv | server | API, CORS, header keamanan, konfigurasi |
| better-sqlite3 | server | Database SQLite |
| bcryptjs, jsonwebtoken | server | Hash password dan JWT |
| Zod | server | Validasi request |
| Supertest | server (dev) | Pengujian HTTP API |
| concurrently | root (dev) | Menjalankan frontend dan backend bersamaan |

## File konfigurasi penting
| File | Isi |
|---|---|
| `client/vite.config.js` | Plugin React, port, proxy `/api`, Vitest |
| `server/src/config.js` | Environment, port, secret JWT, lokasi database |
| `server/src/database/schema.sql` | Skema tabel dan index SQLite |
| `server/src/api/routes.js` | Endpoint auth, keys, signatures, activity, stats |
| `server/src/app.js` | Middleware dan routing Express |
| `.gitignore` | Mengabaikan `.env`, node_modules, SQLite, private key |

## Aturan keamanan
- Dokumen dan private key tidak diunggah ke backend.
- JWK yang mengandung properti `d` ditolak.
- Server menyimpan public key dan metadata signature saja.
- Password di-hash dengan bcryptjs.
- Jangan commit `.env`, database produksi, atau private key.
- Production wajib HTTPS, JWT secret acak, dan persistent storage untuk SQLite.
