# Tokoku

Platform pembuat website online shop berbasis template (multi-tenant) untuk UMKM dan brand lokal. Satu aplikasi dan satu basis data melayani banyak toko, dan data setiap toko dipisahkan oleh `store_id` yang dijaga Row Level Security (RLS) di PostgreSQL.

Proyek ini dikerjakan untuk mata kuliah Cloud Computing: perancangan, deployment, dan otomasi pengiriman aplikasi (CI/CD) di Google Cloud Platform. Status: **MVP selesai (M0 sampai M5)**.

## Fitur

**Pemilik toko**
- Daftar, masuk, dan buat toko lewat setup wizard; tautan toko langsung aktif di `/s/<slug>`.
- Profil dan identitas visual: logo, favicon, kontak, warna, font, tema **Minimal** atau **Bold** (dengan validasi kontras warna).
- Katalog: kategori dan produk dengan harga, harga coret, stok, berat, banyak gambar, dan status draf, aktif, atau arsip.
- Banner promosi berjadwal dan urutan bagian beranda, dengan pratinjau langsung sebelum dipublikasikan.
- Dashboard pesanan: antrean verifikasi pembayaran (terima atau tolak dengan alasan), perubahan status pesanan, dan audit log.

**Pembeli**
- Belanja tanpa membuat akun: keranjang berbasis cookie, alamat berjenjang provinsi, kota atau kabupaten, dan kecamatan.
- Tiga metode pengiriman: ekspedisi dengan tarif per wilayah, kurir toko berbasis jarak (Haversine × 1,3, radius maksimum 10 km), dan ambil di toko.
- Pembayaran manual: transfer bank dengan kode unik, unggah bukti, dan verifikasi oleh pemilik toko.
- Tombol dan pesan otomatis ke WhatsApp toko melalui tautan `wa.me`.

**Pengaman**
- Isolasi data antartoko oleh RLS pada seluruh tabel milik toko, dengan tiga role basis data (`app_anon`, `app_user`, `app_buyer`).
- Harga dan ongkir dihitung di server, stok direservasi secara atomik, dan trigger status mencegah pembeli menandai pesanannya sudah dibayar.
- Bukti pembayaran lewat signed URL berumur pendek, koordinat toko tidak pernah dikirim ke peramban, pembatasan laju login, dan header keamanan HTTP.
- Pesanan yang tidak dibayar kedaluwarsa otomatis setelah 24 jam dan stoknya dikembalikan.

## Teknologi

| Lapisan | Teknologi |
|---|---|
| Aplikasi | Next.js (App Router), TypeScript, output `standalone` |
| Basis data dan Auth | Supabase (PostgreSQL, Auth, Storage), Drizzle ORM dan Drizzle Kit |
| Pengujian | Vitest dengan PGlite (PostgreSQL asli di memori, menjalankan seluruh migrasi) |
| Container | Docker multi-stage |
| Cloud | Google Cloud: Compute Engine (e2-micro), Cloud Build, Artifact Registry, Secret Manager, Cloud Storage, Cloud Monitoring |
| Reverse proxy | Caddy (HTTPS otomatis dengan alamat sslip.io) |

## Arsitektur

```
Git push ke main
      |
      v
Cloud Build (deploy-main)
  check -> build -> push -> migrate -> deploy
                      |                  |
                      v                  v
             Artifact Registry     tag image ditulis ke
             (image bertag commit)  metadata VM
                                         |
                                         v
Pengguna --HTTPS--> Caddy --> container Next.js  <-- deployer di VM (cek metadata tiap 30 detik)
                    (VM e2-micro)    |
                                     v
                         Supabase (PostgreSQL + Storage)
```

Pipeline tidak memerlukan SSH ke VM. Cloud Build hanya menulis tag commit ke metadata VM, lalu deployer di VM menarik image, membaca rahasia dari Secret Manager, dan menjalankan ulang container. Bila container baru gagal health check, VM kembali ke versi sebelumnya.

## Struktur repositori

| Folder atau berkas | Isi |
|---|---|
| `src/` | Kode aplikasi (halaman, aksi server, logika toko) |
| `drizzle/` | Migrasi SQL (skema, RLS, trigger, data wilayah) |
| `tests/` | Pengujian Vitest: isolasi tenant, katalog, pesanan, pengiriman, dan lainnya |
| `deploy/` | Skrip dan konfigurasi untuk VM |
| `scripts/` | Skrip bantu |
| `docs/` | Dokumentasi operasi (`OPERASI.md`) dan tinjauan keamanan (`REVIEW_KEAMANAN.md`) |
| `Dockerfile` | Image container multi-stage |
| `cloudbuild.yaml` | Pipeline deploy untuk push ke `main` |
| `cloudbuild-pr.yaml` | Pipeline pemeriksaan untuk pull request |

## Menjalankan secara lokal

Prasyarat: Node.js dan sebuah project Supabase (paket gratis cukup).

1. Salin konfigurasi lalu isi nilainya:
   ```bash
   cp .env.example .env.local
   ```
   `DATABASE_URL` memakai **Transaction pooler** (port 6543).
2. Opsional: di Supabase, **Authentication > Providers > Email**, matikan "Confirm email" selama pengembangan.
3. Pasang dependensi dan terapkan migrasi:
   ```bash
   npm install
   npm run db:migrate
   ```
4. Jalankan aplikasi:
   ```bash
   npm run dev
   ```
   Buka <http://localhost:3000>, daftar di `/register`, masuk di `/login`, buat toko di `/dashboard`, lalu buka `/s/<slug>`.

## Pengujian

```bash
npm test
```

Pengujian berjumlah **139 tes di 8 berkas** dan berjalan di atas PostgreSQL asli melalui PGlite, sehingga kebijakan RLS dan trigger diuji pada mesin basis data yang sebenarnya. Pengujian dijalankan di langkah `check` pada setiap build Cloud Build, bersama typecheck dan lint:

```bash
npm run typecheck
npm run lint
```

Uji mutasi dilakukan secara manual: pengaman terpenting (RLS dan trigger status pesanan) dimatikan pada salinan sementara untuk memastikan tes benar-benar gagal ketika pengaman hilang.

## Deployment di Google Cloud

Setiap push ke branch `main` memicu trigger `deploy-main` dengan lima langkah: `check`, `build`, `push`, `migrate`, dan `deploy`. Alamat dan kunci publik Supabase diberikan sebagai substitution trigger dan masuk ke image sebagai build argument, sedangkan rahasia tidak pernah masuk ke image.

> Demo CI/CD: push ini sengaja dibuat untuk mengamati kelima langkah trigger `deploy-main`.

Rahasia di Secret Manager: `database-url`, `app-env`, dan `backup-database-url`.

Penyiapan VM dilakukan oleh `setup.sh`, yang memasang Docker, Caddy, swap 2 GB, pemeriksa versi baru, dan timer systemd untuk kedaluwarsa pesanan serta pencadangan. Dengan opsi `--https`, skrip menurunkan alamat sslip.io dari IP VM:

```bash
sudo bash setup.sh --https
```

Alamat IP eksternal VM bersifat ephemeral dan berubah setiap VM dinyalakan ulang, sehingga alamat sslip.io ikut berubah. Jalankan ulang skrip di atas setelah VM dinyalakan dan buat ulang uptime check ke alamat baru.

### Rollback

Rollback dilakukan tanpa build ulang, cukup mengganti tag image pada metadata VM ke commit lama yang masih ada di Artifact Registry:

```bash
gcloud artifacts docker tags list <REGION>-docker.pkg.dev/<PROJECT_ID>/tokoku/app
gcloud compute instances add-metadata tokoku-vm --zone=<ZONE> --metadata=image-tag=<TAG_LAMA>
```

Tunggu sekitar satu menit, lalu cek dengan `sudo docker ps` di VM. Setiap push berikutnya ke `main` menimpa metadata dengan tag commit terbaru, jadi rollback manual bersifat sementara.

### Pencadangan dan pemantauan

- `tokoku-backup` menjalankan `pg_dump` ke bucket Cloud Storage dengan aturan hapus otomatis setelah 30 hari. VM hanya diberi peran `storage.objectCreator` pada bucket tersebut.
- Uptime check HTTPS setiap 5 menit dengan alert email, ditambah budget alert untuk biaya.

Prosedur lengkap ada di [`docs/OPERASI.md`](docs/OPERASI.md). Hasil audit dependensi ada di [`docs/REVIEW_KEAMANAN.md`](docs/REVIEW_KEAMANAN.md).

## Batasan

- Pembayaran manual saja. Payment gateway, WhatsApp Business API, live chat internal, ongkir otomatis lewat API ekspedisi, custom domain, page builder bebas, varian produk, dan multi-bahasa belum tersedia.
- Konfigurasi yang dijalankan adalah satu VM e2-micro dan berstatus best effort tanpa komitmen SLA. Konfigurasi target produksi (dua VM di belakang load balancer, Cloud SQL HA, Cloud Armor) hanya berupa rancangan dan estimasi biaya.
- Largest Contentful Paint, waktu respons p95, dan uji beban belum diukur.

## Penyusun

- Mohammad Panji Satrio (13240019)
- Rendy Aditya Rahmat (13240015)

Program Studi Teknologi Informasi, Universitas Siber Indonesia.
