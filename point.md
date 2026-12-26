# Point Diskusi: Perbaikan Panel
Update: 26 Des 2026

## Permintaan
1. Resource gratis (2 GB RAM, 1 core, 5 GB disk) hanya sekali per akun.
2. Form buat server pakai slider. Minimal RAM 256 MB (step 256), CPU 1 core, disk 512 MB (step 512).
3. Allocation di shop dibatasi 5.
4. Resource gratis ikut dihitung dalam batas (contoh: 32 GB sudah termasuk 2 GB gratis).

## Sudah dikerjakan (webapp/index.js, webapp/public/dashboard.html)
1. Penyebab: akun admin dapat jatah gratis di tiap server. Pengecualian admin dihapus.
2. Slider dipasang, minimal server diubah.
3. Batas port 5 (termasuk 1 gratis).
4. Cek beli, "Your limit", dan "My pool" menghitung gratis + beli.

## Status
- Cek sintaks lolos dan uji hitung kuota lolos. Belum diuji di panel asli.
- Tiap server tetap dapat 1 port utama gratis.

## Cara lanjut di akun lain
Upload panel_fix.zip dan point.md ini.

## Keputusan
- Minimal RAM tetap 256 MB, hanya sebagai batas bawah (sudah diterapkan).

## Revisi 2
- Perbaikan pertama sudah dicoba dan berjalan baik.
- Permintaan: tampilan Kelola Store & Kelola Wallet lebih modern dan mudah; batas allocation default 10.
- Dikerjakan: file baru public/adm-tabs.js (tab, tombol Tambah/Kurangi, jumlah cepat, konfirmasi Reset), admin-store.html, admin-wallet.html, index.js (port 10).
- Status: menunggu dicoba.

## Revisi 3
- Kelola Store & Wallet (revisi 2) sudah berjalan baik.
- Permintaan: tampilan Manajemen User dan isi Daftar User & Server lebih modern, profesional, mudah.
- Dikerjakan: file baru public/adm-users.js (kartu user, filter, urutkan, daftar server per user), admin-manajemenuser.html.
- Status: menunggu dicoba. Halaman detail "Kelola user" (manageuser.html) belum diubah.

## Revisi 4
- Permintaan: seluruh isi Manajemen User dan halaman Kelola User ikut dirapikan; angka berwarna jadi putih; Kelola Store & Wallet lebih modern, profesional, mudah.
- Dikerjakan: public/adm-pro.css dan adm-pro.js (gaya seragam di 4 halaman, angka putih, tombol pilih jenis paket + contoh paket), adm-tabs.js (tab tanpa emoji), 4 file HTML.
- Status: menunggu dicoba.

## Revisi 5
- Revisi 4 sudah berjalan baik.
- Permintaan: hapus server lewat titik tiga (tombol sampah atas dihapus); tahan server untuk mode pilih dengan popup Hapus/Batal di bawah; tahan lagi lalu geser untuk mengurutkan; path file manager ikut bergeser; popup aksi file & editor diperbesar.
- Dikerjakan: public/srv-ux.js, public/fm-ux.js, lease.js, dashboard.html, panel.html, index.js (/api/reorder-servers).
- Status: menunggu dicoba di HP.

## Revisi 6
- Permintaan: geser server harus mengikuti jari, sedikit mengecil, animasi angkat dan taruh; tampilan 80% jadi ukuran normal di zoom 100% untuk semua halaman.
- Dikerjakan: public/srv-ux.js (animasi baru), meta viewport 0.8 di 12 file HTML.
- Catatan: zoom Chrome harus dikembalikan ke 100%. Berlaku di HP, tidak di desktop.
- Status: menunggu dicoba.

## Revisi 7
- Masalah: titik tiga file hilang saat zoom diperkecil; ketuk 2x nge-zoom; pilih file lewat ikon delay; geser server malah refresh dan harus tahan dua kali.
- Dikerjakan: titik tiga selalu tampil, zoom ketuk dua kali dimatikan (semua halaman), transisi baris file dikurangi, tahan server langsung bisa digeser (tahan lalu lepas = pilih), tarik-untuk-refresh dimatikan di dashboard.
- Status: menunggu dicoba.

## Revisi 8 (APK)
- Revisi 7 sudah oke. Permintaan: semua perubahan web dimasukkan juga ke script pembuatan APK (custom-webview-template-main).
- Dikerjakan: public/ disamakan dengan web, build-apk.py (file baru ikut digabung), index.html APK dirakit ulang, skala UI_SCALE=0.8, tarik-refresh APK tidak aktif saat menggeser server.
- APK memakai alamat server dari config.sh di GitHub (sg-sgp10:26270).
- Status: menunggu build di GitHub dan dicoba. Jika pengaturan zoom di aplikasi pernah diubah, kembalikan ke 100%.

## Revisi 9 (APK)
- Permintaan: fitur jendela mengambang agar panel bisa dibuka sambil main Minecraft.
- Dikerjakan: FloatService.java (geser, ubah ukuran, kecilkan jadi gelembung, tutup), AndroidManifest.xml, MainActivity.java, apk/update-tab.html (menu "Jendela mengambang"), index.html dirakit ulang.
- Status: kode Android belum di-build; menunggu hasil GitHub Actions dan uji di HP.

## Revisi 10 (APK)
- Permintaan: popup bulat di pinggir layar untuk buka/tutup panel.
- Dikerjakan (FloatService.java): gelembung selalu tampil dan menempel di pinggir; ketuk = buka/tutup; tahan = matikan; ukuran menyesuaikan layar miring.
- Status: belum di-build.

## Revisi 11
- Sudah diberi perintah Codespaces untuk ekstrak zip APK, hapus zip, commit, push.
- Pertanyaan: agar perubahan web ikut ke APK. Opsi: (1) salin public/ ke repo APK lalu push & build; (2) APK memuat panel web langsung (otomatis). Menunggu pilihan.

## Revisi 12 (APK)
- Masalah: isi jendela mengambang tidak ikut ukuran; layar gelap sebagian setelah refresh.
- Dikerjakan: skala 80% di APK dipindah ke viewport asli (bukan transform), tinggi isi jendela mengambang tidak dikunci lagi, ukuran baru dipasang saat jari dilepas (ada garis bantu).
- Status: belum di-build/diuji.

## Revisi 13 (APK)
- Gelembung mengambang memakai logo panel (ikon aplikasi). Belum di-build.
