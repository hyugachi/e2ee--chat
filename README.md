# GhostWire E2EE Chat

Web chat berbasis room dengan end-to-end encryption (E2EE). Pesan dienkripsi di browser memakai AES-GCM, lalu server hanya meneruskan ciphertext antar client.

## Fitur

- Landing page anonim dengan alur 2 langkah
- Generate room hash dari Nama Room + Password
- Masuk ke room menggunakan room hash yang sudah ada
- Enkripsi dan dekripsi pesan terjadi di browser
- Lampiran foto/dokumen maksimal 20MB
- Nama file dan isi file lampiran terenkripsi end-to-end
- Auto purge data room saat semua member keluar
- Server hanya melihat ciphertext, IV, dan metadata minimum

## Prasyarat

- Node.js 18 atau lebih baru
- npm

## Inisialisasi Awal

Jika ingin membuat repo baru dari folder ini:

```bash
git init
git add .
git commit -m "Initial commit"
```

Jika ingin push ke GitHub untuk pertama kali:

```bash
git remote add origin https://github.com/USERNAME/REPO.git
git branch -M main
git push -u origin main
```

## Instalasi

Kalau dependency belum terpasang:

```bash
npm install
```

## Menjalankan Aplikasi

```bash
npm start
```

Lalu buka:

```text
http://localhost:3000
```

## Cara Pakai

### Membuat Room Baru

1. Isi **Nama Room**.
2. Isi **Password**.
3. Klik **Generate Hash**.
4. Simpan hash yang muncul dan bagikan ke peserta room.
5. Klik **Masuk Room Chat**.

### Masuk ke Room yang Sudah Ada

1. Centang **Have a room hash?**.
2. Tempelkan room hash yang sudah dibagikan.
3. Klik **Masuk Room Chat**.

## Catatan Keamanan

- Key enkripsi diturunkan dari room hash.
- Server tidak menyimpan plaintext pesan.
- Saat room kosong, cache sesi terenkripsi di memori server dihapus otomatis.
- Semua pesan diproses end-to-end di browser masing-masing client.
- Untuk production, sebaiknya tambahkan autentikasi yang lebih kuat, rate limiting, dan forward secrecy.

## Struktur Proyek

- `server.js` - server Express dan WebSocket
- `public/index.html` - UI utama
- `public/app.js` - logika client, hash room, dan E2EE
- `public/style.css` - tampilan

## Lisensi

Belum ditentukan.
