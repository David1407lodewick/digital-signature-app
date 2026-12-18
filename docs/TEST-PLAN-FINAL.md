# Test Plan — Final

| ID | Area | Skenario | Hasil yang diharapkan | Status awal |
|---|---|---|---|---|
| API-01 | Health | GET `/api/health` | 200, status ok | Not Run |
| API-02 | Auth | GET `/api/auth/me` tanpa token | 401 | Not Run |
| API-03 | Auth | Registrasi akun valid | 201 dan JWT | Not Run |
| API-04 | Auth | Email duplikat | 409 | Not Run |
| API-05 | Keys | Kirim JWK publik P-256 dengan token | 201 dan fingerprint | Not Run |
| API-06 | Keys | Kirim JWK yang berisi `d` | 400 | Not Run |
| API-07 | Keys | Baca direktori public key | 200 dan data publik | Not Run |
| API-08 | Activity | Simpan aktivitas dengan token | 201 | Not Run |
| API-09 | Stats | Ambil statistik dengan token | 200 dan agregat pengguna | Not Run |
| CRYPTO-01 | Signing | Dokumen asli + private key | signature JSON terbentuk | Not Run |
| CRYPTO-02 | Verification | Dokumen asli + public key benar | VALID | Not Run |
| CRYPTO-03 | Verification | Dokumen dimodifikasi | TIDAK VALID | Not Run |
| CRYPTO-04 | Verification | Public key salah | TIDAK VALID | Not Run |
| UI-01 | Navigation | Buka semua halaman | Tidak ada blank page | Not Run |
| BUILD-01 | Production | `npm run build` | Build berhasil | Not Run |

Isi kolom status berdasarkan hasil eksekusi nyata di komputer penguji. Jangan mengubah Not Run menjadi Pass tanpa bukti.
