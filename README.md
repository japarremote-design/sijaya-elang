# SIJAYA ELANG

Sistem Informasi Penjaringan dan Penyaringan Bakal Calon Anggota Dewan. *Kejayaan setinggi elang.*

- `/` — formulir usulan (DPR RI, DPRD Provinsi Jawa Timur, DPRD Kabupaten/Kota)
- `/admin` — dashboard: buka/tutup tiap tingkat, daftar usulan, kode grup (unggah template Excel), ekspor FJ-1, BAJ-1, dan Rekap Excel
- Data disimpan di `data.json` pada repo GitHub (lewat GitHub API). Hosting: Vercel.

## Pasang (sekali saja)

1. **Dua repo GitHub, dua-duanya PRIVAT**
   - `sijaya-elang` → isi folder ini.
   - `sijaya-elang-data` → repo kosong untuk data (centang "Add a README" saat membuat). Dipisah supaya setiap usulan baru tidak memicu build ulang di Vercel dan data pribadi tidak bercampur dengan kode.
2. **Token GitHub**: Settings → Developer settings → Fine-grained tokens → Generate. Repository access: *hanya* `sijaya-elang-data`. Permission: **Contents → Read and write**.
3. **Vercel**: Add New → Project → impor `sijaya-elang`. Isi Environment Variables:

   | Nama | Isi |
   |---|---|
   | `ADMIN_PASSWORD` | kata sandi dashboard |
   | `SESSION_SECRET` | teks acak panjang |
   | `GITHUB_TOKEN` | token di langkah 2 |
   | `GITHUB_REPO` | `usernameanda/sijaya-elang-data` |
   | `GITHUB_BRANCH` | `main` |
   | `GITHUB_DATA_PATH` | `data.json` |

4. Deploy, buka `/admin`, masuk, tab **Kode Grup** → unduh template → isi → unggah.

`data.json` dibuat otomatis saat pertama kali ada data. Pakai repo data terpisah (seperti di atas) supaya setiap usulan baru tidak memicu build ulang di Vercel.

## Keluaran dokumen

Dibuat dari templat di folder `templates/` (FJ-1 dan BAJ-1 blanko). Untuk mengganti kop/isi templat: ganti berkas di `templates/` lalu jalankan `npm run embed`, kemudian deploy ulang.

- **FJ-1** per kandidat: tingkat, dapil (dipilihkan admin di dashboard), provinsi, saluran (dari data grup), pengusul, nama, jenis kelamin, usia/tanggal lahir, HP, pendidikan, dan "Asal: kecamatan, kab/kota" (di baris Alamat KTP). Bagian lain dibiarkan kosong untuk dilengkapi.
- **BAJ-1** per grup + tingkat: ringkasan, daftar BCAD, nama daerah, dan tanggal/tempat bila diisi.
- **Rekap Excel**: urutan kolom sama dengan sheet "Rekap Data BCAD", ditambah kolom kode grup, nama grup, asal kandidat, dan waktu usulan.

## Uji lokal

```
npm install
ADMIN_PASSWORD=uji npm run dev
```
Tanpa `GITHUB_*`, data disimpan di `.data/data.json` (hanya untuk uji coba).

## Catatan keamanan

- Repo data **harus privat**: berisi nama dan nomor HP.
- Kode grup bertindak sebagai kunci pengisian; bagikan hanya ke pengusul yang berhak, dan nonaktifkan kode yang bocor lewat tab Kode Grup.

## Login pengusul

Halaman pengisian memakai login per grup: **pengguna = kode grup**, **kata sandi = kode grup dibalik** (mis. `AB123C` → `C321BA`). Kolom sandi punya tombol Tampilkan/Sembunyikan. Kode grup yang dinonaktifkan di admin otomatis tidak bisa masuk atau mengirim.

## Juru input dan jalur

- **Juru input** = orang yang mengetik data (masuk lewat kode grup). **Pengusul** = orang yang mengusulkan kandidat. Keduanya diisi terpisah; nama juru input masuk ke kolom "Nama juru input" di Rekap.
- **Jalur** (UPA, DPP, DPW, Dewan Pakar, dst.) dipilih per usulan di formulir. Jalur bawaan grup (opsional, diatur di tab Kode Grup) hanya jadi isian awal. Jalur usulan dipakai di FJ-1 (centang Saluran pengusul), BAJ-1, dan Rekap.

## Sandi grup dari Environment

Isi `GROUP_SECRET` (teks acak, mis. 32 karakter) di Environment Variables Vercel lalu Redeploy. Sandi tiap grup jadi 6 karakter acak turunan dari kode + rahasia, dan bisa dilihat/disalin admin di tab **Kode Grup**. Mengganti `GROUP_SECRET` otomatis mengganti semua sandi. Bila kosong, sandi kembali ke kode grup dibalik.

## Usulan saya (ubah usulan)

Setelah masuk, tab **Usulan saya** menampilkan semua usulan grup itu. Tombol **Ubah** membuka formulir terisi; tingkat dan kode grup tidak bisa diubah, dan usulan hanya bisa diubah selama tingkatnya masih dibuka. Grup hanya bisa melihat dan mengubah usulannya sendiri.

## Kolom isian & aturan wajib

Semua kolom Rekap tampil di formulir (lihat `lib/fields.ts`). Admin mengatur kolom mana yang wajib di tab **Atur Kolom** (bawaan: hanya Nama pengusul dan HP pengusul). Rekap Excel, FJ-1 dan BAJ-1 diisi dari kolom yang sama.

## User per jalur

Satu kali, sistem membuat satu user untuk tiap jalur (mis. `UPA`, `DPC`, `ORGANISASI-SAYAP`) di samping kode grup yang sudah ada. Sandi mengikuti aturan yang sama (lihat `GROUP_SECRET`). Admin bebas menghapus atau mengubahnya di tab Kode Grup.

## Sampah dan riwayat aktivitas

Menghapus usulan atau kode grup hanya memindahkannya ke tab **Sampah** (soft delete): tidak ikut Rekap, FJ-1, BAJ-1, tidak tampil bagi pengusul, dan grup yang dibuang tidak bisa masuk. Semuanya bisa dipulihkan. Tab **Riwayat** mencatat perubahan data (usulan baru/diubah/dibuang/dipulihkan, dapil, kode grup, pengaturan, masuknya admin) sampai 1500 catatan terakhir. Unduhan dokumen dan masuknya pengusul tidak dicatat supaya tidak membebani penyimpanan.

## User khusus BKAP (hanya lihat)

User **BKAP** masuk lewat halaman login yang sama dengan pengusul. Sandinya dibuat dengan cara yang sama seperti sandi grup (dari `GROUP_SECRET`) dan tampil di admin, tab **Kode Grup**. Kode `BKAP` tidak bisa dipakai sebagai kode grup.

BKAP hanya melihat halaman pantau: status tiap grup (sudah atau belum mengirim usulan, bisa disaring per jalur, bawaan semua jalur) dan daftar usulan ringkas (nama kandidat, tingkat, dapil, jalur, grup). NIK, HP, dan alamat tidak ditampilkan. Tidak ada tombol unduh, ubah, atau hapus; semua API unduh dan admin menolak sesi BKAP; pencetakan halaman diblokir (halaman kosong saat dicetak). Tangkapan layar tidak bisa dicegah. Masuknya BKAP tercatat di Riwayat. Mengganti `GROUP_SECRET` mengganti sandi BKAP.

## Keamanan (hasil audit 9 Des 2026)

- **Kunci login per akun:** hanya percobaan yang salah dihitung. 10 salah per user dari satu alamat, 30 salah per alamat, dan cadangan 60 salah per user dari semua alamat, masing-masing per 10 menit. Admin: 8 salah per alamat dan 50 salah untuk semua alamat. Kunci ini bersifat sementara; setelah 10 menit bisa masuk lagi. Penghitung ada di memori tiap instance Vercel.
- **Cek Origin** (`proxy.ts`): POST/PUT/PATCH/DELETE ke `/api/*` ditolak (403) bila header Origin berasal dari situs lain.
- **Grup nonaktif atau dibuang:** tidak bisa login, kirim, maupun melihat daftar usulannya.
- **Sakelar BKAP:** admin bisa mematikan user BKAP (tab Kode Grup). Sesi BKAP yang sedang terbuka ikut ditolak. Admin diperingatkan bila `GROUP_SECRET` belum diisi.
- **Tes otomatis:** jalankan server lokal dengan data kosong lalu `node scripts/audit-test.mjs` (65 pemeriksaan: akses tanpa login, lintas peran, IDOR, cookie palsu, Origin, kunci login, sakelar BKAP, header, tanggal lahir mustahil).
- **Audit 10 Des:** tanggal lahir yang tidak ada di kalender (bulan 13, 30 Februari, dst.) kini ditolak; detail error GitHub hanya masuk log server, klien menerima pesan umum (uji: jalankan server dengan `GITHUB_TOKEN=salah GITHUB_REPO=tidak/ada` di port 3112 lalu `BASE=http://localhost:3112 node scripts/audit-error-test.mjs`).
- **Terjadwal:** Next.js merilis perbaikan keamanan 15 Des 2026 (jalur 16.5.x); naikkan versi `next` setelah rilis.

## Tampilan kolom wajib

Kolom wajib diberi label **WAJIB**, garis oranye di kiri, dan huruf tebal; kolom lain diberi label "opsional". Bar progres di atas tombol Kirim menunjukkan jumlah kolom wajib yang sudah terisi. Saat Kirim ditekan dengan kolom wajib kosong, semua kolom yang kosong disorot merah dengan tulisan "Wajib diisi", bagian formulirnya otomatis terbuka, halaman menggulir ke kolom pertama yang kosong, dan sorotan hilang begitu kolom diisi.

## Paket lengkap (ZIP)

Admin, tab **Ekspor Dokumen**, tombol **Unduh paket lengkap (.zip)**: satu ZIP berisi Rekap (.xlsx), semua FJ-1 (.docx, di folder `FJ-1`), dan BAJ-1 (.docx), sesuai pilihan **Usulan dari** dan **Tingkat**. Isian BAJ-1 (nama DPD, provinsi, tempat, tanggal) memakai pengaturan yang sama. Maksimal 150 usulan per paket. ZIP dialirkan (stream) supaya tidak kena batas respons 4,5 MB Vercel.
