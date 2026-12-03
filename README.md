# Antaris · Milestone 2

Satu duel di dungeon Three.js + Vite. Knight KayKit punya 4 HP dan melawan satu Skeleton Minion dengan 3 HP. Ruangan memakai lantai dan dinding KayKit. Kamera melihat arena dari atas dengan dinding belakang sejajar dengan layar.

## Main di browser

Pada folder yang berisi `package.json`, dengan Node.js 22.12 atau lebih baru, jalankan:

```bash
npm ci
npm run dev
```

Buka alamat **Local** yang tampil di terminal. Pakai keyboard untuk memulai duel.

| Kontrol | Aksi |
| --- | --- |
| **WASD** atau tombol panah | Gerak dan arah hadap Knight |
| **J** | Satu tebasan |
| **K** | Dash ke arah input gerak, atau ke arah hadap bila diam |
| **R** atau tombol Ulang arena | Kembalikan kedua karakter ke posisi dan HP awal |

Skeleton mengejar sampai cukup dekat, lalu mengunci arah hadap dan menandai area serangannya dengan warna merah. Dash keluar dari area itu saat persiapan serangan. Knight kebal terhadap serangan selama dash dan harus menunggu bar dash terisi sebelum memakai K lagi. Setelah skeleton menyerang, gunakan jeda sebelum serangan berikutnya untuk membalas.

Tiga tebasan yang kena membersihkan ruangan. Kalau HP Knight habis, layar menampilkan **Knight tumbang**. Kedua hasil bisa diulang dari tombol di arena atau dengan R.

## Kode dan aset

- `src/main.js` memuat aset, mengikat input, dan menampilkan status serta statistik.
- `src/dungeon.js` menyusun ruangan dan pencahayaan dari benchmark awal.
- `src/trial.js` mengatur gerak Knight, duel, dash, HP, dan reset.
- `src/skeleton.js` mengatur kejar, persiapan serangan, hit, dan jeda skeleton.
- `src/sword-attack.js` menyusun pose serangan. Klip idle, lari, kena hit, dan mati menggunakan animasi KayKit.
- `public/models/` berisi Knight, skeleton, pedang, animasi, dan potongan dungeon yang dipakai.

Model dan tekstur KayKit dibuat oleh Kay Lousberg. Lisensi asli disertakan di `licenses/`.

## Cek Milestone 2

1. Coba gerak, tebas, dan dash. Skeleton mulai mengejar setelah input pertama.
2. Diam di dalam penanda merah sampai serangan keluar. HP Knight berkurang 1. Coba lagi dan dash saat skeleton bersiap. HP Knight tetap.
3. Biarkan HP Knight habis, ulang dengan R, lalu kalahkan skeleton. Kedua hasil bisa diulang tanpa refresh.
4. Ulang arena saat penanda merah aktif. HP kembali penuh dan serangan lama dibatalkan.
5. `npm run build` membuat build di folder `dist/`. Coba build itu dengan `npm run preview`. Buka **Performa** di panel kanan untuk melihat p95 interval frame, draw calls, dan resolusi render. **Bayangan dinamis** aktif dari awal dan bisa dimatikan di panel ini untuk membandingkan performa.
