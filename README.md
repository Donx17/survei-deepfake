# Survei Persepsi Kerentanan Privasi Instagram terhadap Deepfake

Website survei untuk pengumpulan data skripsi, lengkap dengan dasbor peneliti dan ekspor Excel/PDF.

## Struktur
- `public/index.html`, `survey.js`: halaman survei untuk responden
- `public/admin.html`, `admin.js`: dasbor peneliti di alamat `/admin`
- `public/instrument.json`: **isi kuesioner**. Ubah butir, variabel, dan pilihan demografi di sini saja
- `api/submit.js`: menerima dan memvalidasi jawaban. `api/status.js`: status buka/tutup survei
- `api/responses.js`: data, penghapusan, dan pengaturan untuk dasbor (butuh kata sandi)

## Cara deploy ke Vercel
1. Unggah folder ini ke repositori GitHub (atau jalankan `npx vercel` di folder ini).
2. Di Vercel: **Add New > Project**, pilih repositori. Framework preset: **Other**. Klik Deploy.
3. Di proyek Vercel, buka **Storage** (atau Marketplace), tambahkan **Upstash Redis** (paket gratis cukup), lalu hubungkan ke proyek. Variabel koneksi terisi otomatis. **Pilih region Singapore (ap-southeast-1)**: fungsi Vercel di proyek ini dipatok ke `sin1` (lihat `vercel.json`), jadi database di region yang sama membuat respons paling cepat untuk responden di Indonesia.
4. Di **Settings > Environment Variables**, tambahkan `ADMIN_PASSWORD` (minimal 16 karakter, acak; jangan dipakai di tempat lain).
5. **Redeploy** agar variabel terbaca.
6. Survei ada di `https://nama-proyek.vercel.app`, dasbor di `/admin`.

## Mengubah isi kuesioner
Edit `public/instrument.json`, lalu commit. Aturan kode butir: kode blok + nomor (contoh `PD1`, `KR3`). Variabel terikat ditentukan oleh `"dv"`. Semua blok memakai skala 1–5.

## Catatan penting
- Data tidak menyimpan IP, nama, atau email. Pembatasan "sudah mengisi" hanya lewat penyimpanan peramban, jadi bersifat longgar.
- Unduh Excel secara berkala sebagai cadangan.
- Sebelum menyebar, uji dengan beberapa jawaban lalu hapus data uji (di dashboard Upstash, hapus key `responses`).
- Konsultasikan persetujuan etik dan kebijakan data dengan pembimbing atau kampus Anda.

## Fitur dasbor `/admin`
- **Ringkasan:** target responden, korelasi faktor, tingkat kerentanan, responden per hari, Cronbach alpha, sebaran demografi
- **Data responden:** pencarian, hapus satu atau banyak responden
- **Pengaturan:** buka/tutup survei, kuota responden, salin tautan, hapus semua data (harus mengetik HAPUS)
- **Unduh:** Excel (4 sheet), CSV (UTF-8, siap SPSS/Excel), PDF, dan cadangan JSON

Catatan: versi ini menyimpan data di key Redis `resp`. Data uji dari versi sebelumnya (key `responses`) tidak tampil dan bisa dihapus manual di dasbor Upstash.

## Performa & keamanan (pembaruan)
- Halaman survei tampil langsung tanpa menunggu API. Status buka/tutup dicek paralel dan di-cache 15 detik di CDN.
- Pustaka Excel/PDF di dasbor hanya dimuat saat tombol unduh diklik.
- Header keamanan (CSP, anti-clickjacking, nosniff, HSTS, dsb.) diatur di `vercel.json`.
- Dasbor dibatasi 10 salah sandi per 15 menit per IP; pengiriman jawaban dibatasi 60 per 10 menit per IP. IP hanya disimpan sebagai hash di kunci sementara (otomatis kedaluwarsa), tidak pernah di data responden.
- Jika unduhan Excel/PDF gagal dan konsol peramban menyebut `unsafe-eval`, tambahkan `'unsafe-eval'` pada `script-src` di `vercel.json`.
