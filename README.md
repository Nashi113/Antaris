# Antaris · Milestone 1

Arena latihan Three.js + Vite. Ruangan, kamera, dan pencahayaan berasal dari prototipe Antaris. Karakter pemain memakai Knight KayKit. Skeleton Minion adalah target latihan dengan 3 HP.

## Main di browser

1. Ekstrak proyek. Buka terminal di folder yang berisi `package.json`.
2. Gunakan Node.js 22.12 atau lebih baru. Jalankan:

   ```bash
   npm ci
   npm run dev
   ```

3. Buka alamat **Local** yang tampil di terminal, biasanya `http://localhost:5173`.

| Kontrol | Aksi |
| --- | --- |
| **WASD** atau tombol panah | Gerak dan arah hadap Knight |
| **J** | Satu tebasan |
| **R** atau tombol Ulang arena | Mulai ulang |

Dekati skeleton, hadap ke arahnya, lalu tekan J. Tiga tebasan yang kena membersihkan ruangan. Buka **Performa** di panel kanan untuk melihat p95 interval frame, draw calls, dan resolusi render.

## Kode dan aset

- `src/main.js` memuat aset, mengikat input, dan menjalankan render loop.
- `src/dungeon.js` menyusun ruangan dan pencahayaan dari benchmark awal.
- `src/trial.js` mengatur arena, posisi, HP, dan reset.
- `src/sword-attack.js` menyusun pose tebasan Knight dan menentukan jarak, sudut, serta momen damage. Klip idle, lari, kena hit, dan mati menggunakan animasi KayKit.
- `public/models/` berisi Knight, skeleton, pedang, animasi, dan potongan dungeon yang dipakai.

Model dan tekstur KayKit dibuat oleh Kay Lousberg. Lisensi asli disertakan di `licenses/`.

## Cek Milestone 1

1. Gerakkan Knight dengan WASD. Periksa animasi lari, idle, batas lantai, dan arah hadap saat berhenti.
2. Tebas dari jauh dan sambil membelakangi skeleton. HP tetap 3.
3. Dekatkan Knight dan hadapkan pedangnya ke target. Satu tebasan mengurangi 1 HP dan menahan J tidak mengulangnya.
4. Setelah tiga hit, layar menampilkan **Ruangan bersih**. Tekan R untuk mengembalikan arena. Ulangi tiga putaran tanpa refresh browser.
5. `npm run build` membuat build di folder `dist/`. Coba build itu dengan `npm run preview`.

Target diam selama latihan. Duel lawan yang aktif dan dash masuk Milestone 2.
