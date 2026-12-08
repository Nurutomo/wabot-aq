# WABot Repository Adaptation Guide

## Tujuan
Panduan ini digunakan untuk mengadaptasi fitur dari repository sumber ke WABot. Repository sumber dan daftar fitur yang akan diambil harus ditentukan oleh pengguna sebelum implementasi.

## Target
- Path target: `/root/wabot`
- Module system: CommonJS (`require` / `module.exports`) — jangan migrasikan ke ESM.
- WhatsApp layer: `baileys@7.0.0-rc14` (ESM) lewat lapisan kompat `lib/wa/` (`client`, `normalize`, `legacy`, `content`, `chats`, `jid`, `lifecycle`) — bukan `@adiwajshing/baileys`/WAConnection lama lagi. Node minimum 20 (runtime: Node 22).
- Database: lowdb (`database.json`) lewat vendored CJS `lib/lowdb/`.

## Tahap 1 — Audit
1. Periksa struktur repository target dan sumber.
2. Baca `AGENTS.md`/`AGENTS.md` di subdirektori, README, dokumentasi, konfigurasi, dan instruksi agent yang relevan.
3. Petakan entry point, command handler, modul, dependency, database, serta alur fitur.
4. Inventarisasi semua penggunaan API key, token, base URL, dan metode autentikasi.
5. Identifikasi fitur yang sudah ada di WABot, fitur sumber yang akan diadaptasi, dan konflik potensial.
6. Periksa lisensi dan batasan penggunaan repository sumber.
7. Buat rencana perubahan sebelum mengedit kode.

Jangan mulai implementasi sebelum audit selesai. Jangan mengarang fitur atau mengasumsikan repository sumber.

## Tahap 2 — API key dan endpoint lokal
Untuk setiap integrasi yang memakai API key:
1. Identifikasi provider, endpoint, format request/response, autentikasi, dan dukungan streaming.
2. Tentukan apakah layanan lokal/gateway yang dituju benar-benar kompatibel dengan API sumber.
3. Jika kompatibel, pindahkan konfigurasi base URL dan API key ke environment/config lokal yang tidak dilacak Git.
4. Jika tidak kompatibel, buat adapter terpisah dengan pemetaan request/response dan error yang jelas.
5. Jangan sekadar mengganti API key jika protokol atau autentikasinya berbeda.

Contoh variabel konfigurasi (placeholder; isi hanya setelah endpoint dikonfirmasi):
```env
AI_API_BASE_URL=http://127.0.0.1:3000/v1
AI_API_KEY=local-api-key
AI_MODEL=model-id
```

Ketentuan keamanan:
- Jangan hardcode atau commit API key/token.
- Jangan tampilkan kredensial di log, pesan error, atau laporan.
- Jangan meneruskan kredensial lokal ke host eksternal yang tidak disetujui.
- Jangan menonaktifkan autentikasi/validasi untuk membuat integrasi berhasil.
- Dokumentasikan kebutuhan autentikasi, host, dan konfigurasi tanpa menuliskan secret.
- API key lokal tidak berarti layanan provider gratis atau tanpa batas.

## Tahap 3 — Kompatibilitas
- Pertahankan CommonJS.
- Pertahankan library WhatsApp dan database yang digunakan target.
- Ikuti struktur command, handler, penamaan, dan pola error WABot.
- Adaptasikan kode sumber ke arsitektur target; jangan melakukan migrasi besar tanpa persetujuan.
- Hindari perubahan atau penghapusan fitur WABot yang tidak terkait.
- Tambahkan dependency hanya jika diperlukan dan periksa kompatibilitas versinya.

## Tahap 4 — Implementasi
Implementasikan secara bertahap:
1. konfigurasi dan client API;
2. adapter bila diperlukan;
3. modul fitur;
4. integrasi command/handler;
5. penyimpanan lowdb hanya jika memang diperlukan;
6. validasi input, timeout, retry yang wajar, dan error handling;
7. dokumentasi konfigurasi.

Jaga perubahan tetap terfokus. Jika ada keputusan destruktif, migrasi data, atau perubahan arsitektur inti, minta persetujuan terlebih dahulu.

## Tahap 5 — Verifikasi
- Periksa sintaks dan pemuatan modul CommonJS.
- Pastikan dependency dapat diinstal tanpa konflik yang tidak terselesaikan.
- Uji konfigurasi endpoint dan autentikasi menggunakan kredensial yang tidak dicetak ke log.
- Uji sukses, kegagalan autentikasi, timeout, respons tidak valid, dan provider tidak tersedia.
- Uji fitur melalui alur WhatsApp yang relevan.
- Pastikan database dan fitur lama tetap berfungsi.
- Laporkan hanya pengujian yang benar-benar dijalankan beserta hasilnya.

## Laporan akhir
Sampaikan:
1. fitur yang diadaptasi dan yang tidak;
2. file baru/diubah;
3. dependency dan konfigurasi yang berubah;
4. cara mengatur API key lokal tanpa membocorkan secret;
5. hasil pengujian dan bukti verifikasi;
6. kendala atau keputusan yang masih memerlukan input pengguna.

## Informasi yang harus dilengkapi sebelum adaptasi
- Repository sumber: belum ditentukan.
- Fitur yang akan diambil: belum ditentukan.
- Endpoint/gateway lokal: belum ditentukan.
- Model dan format API: belum ditentukan.

**Aturan utama:** audit dahulu, adaptasi berdasarkan bukti kode, pertahankan kompatibilitas WABot, dan jangan mengklaim berhasil tanpa verifikasi.