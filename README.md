# AndroidCare — Sistem Pakar Diagnosis Gangguan Software Android

Aplikasi web full-stack berbasis Node.js, Express, MySQL, dan frontend HTML/CSS/JavaScript. Memiliki autentikasi Admin/Pengguna, CRUD basis pengetahuan, konsultasi, riwayat, dan inferensi Certainty Factor.

## 1. Kebutuhan
- Node.js 18 atau lebih baru
- MySQL 8.x (atau MariaDB versi modern)
- Browser modern

## 2. Instalasi
1. Ekstrak project.
2. Buat database dan tabel dengan menjalankan `database/schema.sql` di MySQL Workbench/phpMyAdmin.
3. Salin `.env.example` menjadi `.env`, lalu sesuaikan konfigurasi MySQL dan isi `JWT_SECRET` dengan string acak yang panjang.
4. Buka terminal pada folder project dan jalankan:

```bash
npm install
npm run seed
npm run dev
```

5. Buka `http://localhost:3000`.

## 3. Akun awal
- Email: `admin@androidcare.local`
- Password: `Admin123!`

Ganti password admin setelah login/pada lingkungan produksi. Registrasi publik hanya membuat akun dengan role `user`; role admin tidak dapat dipilih dari formulir registrasi.

## 4. Hak akses
**Admin:** dashboard, CRUD gejala, CRUD gangguan dan solusi, CRUD aturan MB/MD, serta melihat seluruh riwayat konsultasi.

**Pengguna:** registrasi/login, konsultasi, melihat hasil dan solusi, serta melihat riwayat milik sendiri.

## 5. Metode Certainty Factor
Untuk setiap gejala yang dipilih:

`CF_pakar = MB - MD`

`CF_gejala = CF_pakar × CF_user`

Nilai CF dari beberapa gejala untuk satu hipotesis/gangguan digabungkan:

`CF_combine = CF1 + CF2 × (1 - CF1)`

Persentase ditampilkan sebagai `CF_combine × 100%`.

Contoh: MB=0,9, MD=0,1, dan keyakinan pengguna=0,8. Maka CF pakar=0,8 dan CF gejala=0,8×0,8=0,64. Jika ada bukti kedua dengan CF=0,5, gabungannya adalah 0,64 + 0,5×(1−0,64)=0,82 atau 82%.

Implementasi saat ini menggunakan bobot positif (MB ≥ MD) untuk bukti yang digabungkan. Jika bobot pakar menghasilkan CF negatif, bukti tersebut tidak menambah skor positif; untuk penelitian yang menggunakan kombinasi CF negatif, rumus kombinasi tanda yang sesuai perlu ditambahkan dan divalidasi dengan pakar/dosen pembimbing.

## 6. Mengelola pengetahuan
Masuk sebagai admin:
1. Tambahkan/ubah data gangguan dan solusi.
2. Tambahkan/ubah data gejala.
3. Buka **Basis Pengetahuan**, lalu pasangkan satu gejala dengan satu gangguan.
4. Isi MB dan MD antara 0 dan 1 berdasarkan penilaian pakar.
5. Hindari pasangan gejala-gangguan duplikat.

Data seed hanyalah data contoh untuk menguji aplikasi. Bobot dan aturan harus dikonfirmasi oleh pakar/teknisi serta disesuaikan dengan ruang lingkup penelitian sebelum digunakan sebagai hasil penelitian.

## 7. API utama
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/symptoms`
- `POST /api/consultations`
- `GET /api/consultations`
- `GET /api/admin/catalogue`
- `POST/PUT/DELETE /api/admin/symptoms`
- `POST/PUT/DELETE /api/admin/diseases`
- `POST/PUT/DELETE /api/admin/knowledge`
- `GET /api/admin/summary`
- `GET /api/admin/consultations`

Semua endpoint selain registrasi/login dan file frontend membutuhkan JWT. Endpoint admin memerlukan role `admin`.

## 8. Catatan pengembangan
- Gunakan HTTPS, secret kuat, backup database, validasi tambahan, rate limiting, dan kebijakan privasi sebelum deployment publik.
- Tambahkan fitur ubah password dan pagination jika aplikasi akan digunakan banyak pengguna.
- Hasil sistem adalah diagnosis awal berbasis aturan, bukan kepastian kerusakan perangkat.


## Perbaikan hasil diagnosis (versi perbaikan)

- Setelah konsultasi berhasil, hasil diagnosis langsung dirender pada halaman konsultasi.
- Detail hasil menampilkan gangguan teratas, persentase CF, rekomendasi solusi, gejala yang dipilih pengguna, perbandingan seluruh gangguan, dan tabel komponen perhitungan CF.
- Riwayat pengguna dan riwayat admin membuka detail dari konsultasi yang tersimpan.
- Admin melihat daftar seluruh konsultasi melalui menu **Riwayat Konsultasi**; tombol **Detail** membuka hasil final dan rincian CF.
- Endpoint detail `/api/consultations/:id` sekarang menyertakan jawaban gejala dan tingkat keyakinan.

### Catatan pembaruan
Struktur tabel yang diperlukan (`consultations`, `consultation_answers`, `diseases`, `symptoms`, dan `knowledge`) sudah ada pada `database/schema.sql`, sehingga perubahan ini tidak menambah tabel baru. Untuk data konsultasi lama, jawaban gejala ditampilkan jika memang masih tersimpan di `consultation_answers`.
