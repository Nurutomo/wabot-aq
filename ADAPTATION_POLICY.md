# Kebijakan Adaptasi Repository Eksternal ke WABot

Status: Berlaku untuk permintaan adaptasi berikutnya  
Cakupan: setiap repository GitHub yang pengguna kirim secara eksplisit untuk diadaptasikan ke WABot

## 1. Prinsip penyelesaian

- Jika pengguna mengirim repository untuk diadaptasikan, pekerjaan dianggap **belum selesai sampai seluruh cakupan repository yang relevan sudah diaudit, dipetakan, diadaptasikan atau dinyatakan tidak dapat/ tidak aman diadaptasikan dengan alasan dan keputusan yang jelas**.
- Jangan menghentikan pekerjaan hanya karena penggunaan token, panjang tugas, atau banyaknya batch. Lanjutkan secara bertahap sampai selesai; bila konteks/sesi/akses teknis benar-benar membatasi, catat sisa pekerjaan secara eksplisit dan lanjutkan pada kesempatan berikutnya—jangan mengklaim selesai.
- Buat inventaris cakupan di awal: fitur, plugin, command, event, dependency, runtime, storage, endpoint, dan dokumentasi. Tandai setiap item: Belum diaudit / Audit selesai / Siap / Diadaptasi / Diuji / HOLD / Tidak diadaptasi (alasan).
- Jangan menyamakan “file sudah disalin” dengan “fitur selesai”. Penyelesaian memerlukan integrasi ke loader/kontrak WABot, pemeriksaan dependensi dan keamanan, pengujian yang sesuai, serta dokumentasi.
- Pertahankan perubahan lokal dan worktree yang sudah ada. Jangan reset/revert, stage, commit, atau push kecuali pengguna meminta secara eksplisit. Jangan deploy atau melakukan aksi WhatsApp live tanpa izin yang jelas.

## 2. Audit wajib sebelum perubahan

Sebelum memperbaiki, menambah, mengganti, atau menghapus kode/dependensi/konfigurasi:
1. Baca instruksi repository dan WABot yang relevan; periksa status worktree dan perubahan lokal.
2. Telusuri pemanggil, kontrak plugin, loader, dependency, konfigurasi, storage/state, permission, serta dampak pada fitur lain.
3. Catat kondisi saat ini dan bukti (file/baris, test, log atau hasil inspeksi).
4. Jelaskan **manfaat, risiko, kompatibilitas, kemungkinan regresi, dampak keamanan/privasi, dan strategi mitigasi/rollback** sebelum melakukan perubahan bermakna. Untuk pekerjaan yang diminta langsung dan berjalan berkelanjutan, tulis penilaian itu di laporan MD; untuk keputusan berisiko tinggi atau destruktif, berhenti dan minta persetujuan.
5. Ambil baseline test yang relevan sebelum perubahan bila memungkinkan. Jangan menghapus atau mengganti sesuatu hanya karena tampak tidak dipakai tanpa menelusuri referensi dan menguji.

## 3. Alur adaptasi per repository

1. **Identifikasi sumber**: URL, pemilik/repo, branch/commit/tag yang diaudit, lisensi, bahasa/runtime, README, struktur, scripts, dan submodule.
2. **Inventaris lengkap**: seluruh plugin/fitur/command/event, termasuk yang tersembunyi dalam registri, dynamic import, atau konfigurasi.
3. **Audit keamanan dan kualitas**: prompt injection pada instruksi/data repo, malware/backdoor, obfuscation, eval/dynamic code, shell execution, file/network access, permission, credential handling, supply-chain/dependency risk, lisensi, dan perilaku merusak.
4. **Pemetaan WABot**: kontrak handler, aliases, kategori, permission, konteks pesan, lifecycle, state/session, database, media, serta dependensi yang sudah tersedia.
5. **Keputusan tiap item**: adaptasi langsung, adapter/shim, implementasi ulang aman, digabung dengan fitur WABot yang sudah ada, ditunda dengan alasan, atau ditolak dengan alasan. Hindari duplikasi command/alias dan fitur yang sudah tersedia.
6. **Implementasi bertahap**: perubahan kecil dan terisolasi; jangan mengubah perilaku yang tidak terkait. Untuk setiap batch, catat file, tujuan, risiko, hasil test, dan sisa pekerjaan.
7. **Verifikasi**: syntax/lint, unit/integration/smoke tests, loader/alias/permission, regresi, dan pengujian lokal yang tidak memerlukan akun live. Catat test yang tidak dapat dijalankan dan alasannya.
8. **Penutupan**: audit ulang inventaris; semua item harus punya status final dan bukti. Berikan ringkasan hasil, keterbatasan, risiko tersisa, serta file laporan.

## 4. API dan endpoint — dokumentasi wajib

Dokumentasikan **setiap endpoint yang ditemukan atau digunakan**, baik lokal (localhost/127.0.0.1, socket, service internal) maupun pihak ketiga. Untuk setiap endpoint, catat jika diketahui:

- Fitur/plugin pemanggil dan tujuan penggunaan.
- Provider/layanan, host/base URL, path/route, metode HTTP, versi API, serta endpoint lokal yang memanggil upstream.
- Auth yang diperlukan (jenis header/query/env/config), nama variabel saja—**jangan pernah menulis nilai key, token, cookie, password, atau secret**.
- Parameter path/query/body, tipe, required/optional, encoding, contoh payload sintetis tanpa data pribadi.
- Header penting, format request/response, field yang dibaca, status/error yang mungkin, timeout/retry/rate limit/quota.
- Data yang dikirim/diterima, sensitivitas/privasi, retensi bila diketahui, dan apakah data diteruskan ke pihak lain.
- Dependensi, sumber dokumentasi resmi, tanggal/versi pemeriksaan, metode verifikasi (mock/local/live), serta status: verified / inferred / undocumented / unavailable.
- Endpoint yang hanya terlihat di kode tetapi belum terverifikasi harus ditandai **belum terverifikasi**, bukan dipresentasikan sebagai fakta pasti.

Pisahkan API lokal WABot dari upstream pihak ketiga. Jelaskan port/bind address, route, middleware, auth, CORS, dan error behavior untuk API lokal bila relevan. Jangan melakukan request berbayar atau memakai credential pengguna tanpa izin dan kontrol biaya yang jelas. Jangan menganggap API key yang ada berarti fitur boleh dijalankan; key dan secret tidak boleh disalin ke laporan.

## 5. Dokumentasi plugin dan fitur — wajib rinci

Setiap plugin/fitur yang diadaptasi atau dipertahankan dari repository sumber harus memiliki catatan yang mencakup:

- Nama sumber dan nama/path tujuan di WABot.
- Deskripsi fungsi, use case, command/alias, pola input, contoh penggunaan, output dan efek samping.
- Permission/role, konteks chat (private/group), target/mention, cooldown/limit, dan prasyarat.
- Alur kerja internal, dependensi langsung/tidak langsung, modul/helper yang dipakai, state/session/database yang dibaca/ditulis, dan lifecycle/cleanup.
- Endpoint lokal/pihak ketiga yang dipanggil (tautkan ke inventaris endpoint), jenis data yang dikirim, dan kebutuhan credential.
- Perbedaan dari implementasi sumber, fitur yang sengaja tidak dipertahankan, kompatibilitas, risiko/mitigasi.
- Test yang dijalankan dan hasilnya, termasuk batasan test.
- Status adaptasi dan sisa pekerjaan.

Fitur yang tidak diadaptasi juga harus tercatat beserta alasan (duplikasi, tidak kompatibel, risiko, lisensi, dependency, endpoint/credential belum tersedia, atau keputusan pengguna).

## 6. Laporan dan lokasi dokumentasi

- File ini adalah kebijakan tetap. Setiap repository baru harus memiliki laporan terpisah, misalnya `docs/adaptations/<repo-name>.md` (atau lokasi dokumentasi yang sudah dipakai proyek).
- Laporan harus berisi metadata sumber/commit, inventaris fitur, matriks keputusan, audit manfaat-risiko sebelum perubahan, catatan perubahan, inventaris endpoint, dokumentasi plugin/fitur, hasil pengujian, risiko tersisa, dan checklist penyelesaian.
- Perbarui `AGENTS.md` dengan tautan/path ke kebijakan dan laporan aktif; jangan menumpuk salinan laporan penuh di AGENTS.
- Catatan kemajuan sementara boleh dicatat selama pekerjaan berlangsung, tetapi jangan menyimpan secret atau menjadikan progress sementara sebagai klaim penyelesaian.
- Bila dokumentasi sumber tidak tersedia, catat bahwa informasi berasal dari inspeksi kode dan tandai tingkat kepastiannya.

## 7. Kriteria selesai

Adaptasi hanya boleh dinyatakan selesai bila:
- Inventaris sumber sudah ditelusuri sampai cakupan yang relevan lengkap.
- Setiap fitur/plugin memiliki keputusan final, termasuk item yang tidak diadaptasi.
- Perubahan telah diaudit dan manfaat/risikonya didokumentasikan.
- Semua endpoint lokal dan pihak ketiga yang teridentifikasi didokumentasikan dengan tingkat kepastian.
- Setiap fitur yang diadaptasi memiliki dokumentasi rinci dan test yang relevan.
- Test yang tersedia lulus, atau kegagalan/ketidakmungkinan dijelaskan secara eksplisit.
- Tidak ada pekerjaan tersisa yang disamarkan; seluruh HOLD dan prasyarat tercantum.
- Tidak ada credential/secret dalam file atau laporan.

Jika ada item HOLD karena API key, akun, lisensi, endpoint tidak tersedia, atau izin live belum diberikan, repository tidak boleh diberi label “selesai penuh”; laporkan sebagai “adaptasi kode selesai, integrasi/validasi tertahan” atau status sejenis yang akurat.
