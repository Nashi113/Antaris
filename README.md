# Antaris · Milestone 3

Satu run dungeon dengan tiga ruangan tetap di Three.js dan Vite. Knight punya 4 HP.

1. **Gerbang Retak** memiliki satu skeleton dengan 3 HP. Pintu keluar di tengah.
2. **Lorong Penjaga** memiliki penjaga yang lebih cepat dengan 4 HP. Pintu keluar di kanan.
3. **Ruang Komandan** memiliki mini-boss dengan 5 HP dan sapuan yang lebih lebar.

Pintu hanya terbuka setelah penjaga ruangannya kalah. Jalan ke pintu yang ditandai untuk maju. HP Knight terbawa ke ruangan berikutnya. Run selesai setelah Komandan kalah, atau gagal bila HP Knight habis. Ulangi run untuk kembali ke Gerbang Retak dengan HP penuh.

## Jalankan di browser

Pakai Node.js 22.12 atau lebih baru. Di folder yang berisi `package.json`, jalankan:

```bash
npm ci
npm run dev
```

| Kontrol | Aksi |
| --- | --- |
| **WASD** atau tombol panah | Gerak dan arah hadap |
| **Klik kiri di arena** | Tebas ke arah hadap Knight |
| **Shift kiri** | Dash mengikuti input gerak, atau arah hadap saat diam |
| **R** atau **Ulang run** | Ulangi dari ruang pertama |

Baca penanda merah sebelum skeleton menyerang. Knight kebal terhadap serangan selama dash. Tunggu bar dash terisi untuk memakai dash lagi.

## Kode dan aset

- `src/rooms.js` menyimpan tiga konfigurasi ruangan dan profil penjaganya.
- `src/dungeon.js` menyusun lantai, dinding, pintu, dan pencahayaan KayKit.
- `src/trial.js` mengatur Knight, pertarungan, pintu, perpindahan ruangan, dan reset.
- `src/skeleton.js` menangani aksi tiap penjaga. `src/sword-attack.js` menyusun pose serangannya berdasarkan animasi KayKit.
- `src/main.js` memuat aset, menangani input, memperbarui HUD, dan menggambar setiap frame.

Model dan tekstur KayKit dibuat oleh Kay Lousberg. Lisensi asli ada di `licenses/`.

## Cek Milestone 3

1. Gerakkan Knight dan coba tombol Shift kiri serta klik kiri di arena.
2. Pastikan pintu tetap tertutup selama penjaga hidup. Coba sampai ke pintu yang sudah terbuka dan periksa apakah run maju satu ruangan.
3. Terima satu hit sebelum pindah ruangan. Periksa bahwa HP setelah pindah sama dengan HP sebelum melewati pintu.
4. Kalahkan Komandan sampai tampilan **Run selesai** muncul. Ulangi dan biarkan Knight tumbang. Kedua hasil dapat diulang dari ruang pertama.
5. `npm run build` menghasilkan build di `dist/`. `npm run preview` menjalankan build tersebut. Panel **Performa** menampilkan p95 interval frame, draw calls, resolusi, dan pilihan bayangan dinamis.
