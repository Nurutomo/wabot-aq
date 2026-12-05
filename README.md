# wabot-aq

> Bot WhatsApp untuk VPS: Baileys 7, CommonJS, ±2.310 plugin, API lokal sendiri, dan pengaman berlapis.
> Fork aktif dari [Nurutomo/wabot-aq](https://github.com/Nurutomo/wabot-aq) — versi `2.7.0`.

[![Node](https://img.shields.io/badge/Node.js-20%20%7C%2022-339933?logo=node.js&logoColor=white)](https://nodejs.org)
[![Baileys](https://img.shields.io/badge/baileys-7.0.0--rc14-25D366?logo=whatsapp&logoColor=white)](https://github.com/WhiskeySockets/Baileys)
[![Lisensi](https://img.shields.io/badge/lisensi-GPL--3.0-blue)](LICENSE)
[![Tes](https://img.shields.io/badge/tes-2500%2B%20kasus-brightgreen)](#pengujian)
[![Platform](https://img.shields.io/badge/platform-Ubuntu%20%7C%20Debian%20%7C%20Termux-lightgrey)](#instalasi)

Sekali jalan, bot langsung mengirim **laporan startup** ke nomor owner lewat
WhatsApp — jadi kamu tahu bot sudah hidup, plugin mana yang sehat, dan apa yang
perlu diperbaiki, tanpa harus buka SSH.

---

## Daftar isi

1. [Ringkasan](#ringkasan)
2. [Kebutuhan sistem](#kebutuhan-sistem)
3. [Instalasi](#instalasi)
4. [Menjalankan bot](#menjalankan-bot)
5. [Opsi command line](#opsi-command-line)
6. [Konfigurasi](#konfigurasi)
7. [Struktur folder](#struktur-folder)
8. [Perintah bot](#perintah-bot)
9. [API lokal & debug](#api-lokal--debug)
10. [Keamanan & privasi](#keamanan--privasi)
11. [Pengujian](#pengujian)
12. [Update & perawatan](#update--perawatan)
13. [Masalah umum](#masalah-umum)
14. [Saluran & grup](#saluran--grup)
15. [Lisensi & kredit](#lisensi--kredit)

---

## Ringkasan

| | |
|---|---|
| WhatsApp | `baileys@7.0.0-rc14` lewat lapisan kompat `lib/wa/` |
| Modul | CommonJS (`require`) — bukan ESM |
| Plugin | **2.310** berkas di `plugins/` (47 subfolder kategori) |
| Database | lowdb (`database.json`) dengan build CJS lokal di `lib/lowdb/` |
| API pihak ketiga | diganti **API lokal** di `http://127.0.0.1:3001` |
| Tes | `npm test` — pemeriksaan sintaks + ±2.500 kasus, semuanya lulus |

Yang membedakan fork ini dari upstream:

- **Baileys 7 dengan lapisan adaptor** (`lib/wa/`) sehingga plugin lama tetap
  jalan tanpa diubah, dan lapisannya bisa diuji tanpa jaringan.
- **API lokal sendiri** — host lama (`api.xteam.xyz`, `zahirr-web`, `api.zeks.xyz`,
  `LeysCoder`, `nurutomo.herokuapp.com`) sudah mati; penggantinya berjalan di
  proses yang sama (`lib/api/`).
- **Pengaman berlapis**: manifest hash plugin, safe-mode, konfirmasi dua langkah,
  audit log, rate limit, honeytoken, secret-check, dan anti-SSRF.
- **Diagnostik per plugin**: status muat, jumlah panggilan, error ber-fingerprint,
  plus endpoint `/debug/*` di API lokal.
- **Tema visual tunggal** (Higanbana) untuk menu dan output plugin.

---

## Kebutuhan sistem

VPS penuh dengan systemd — **bukan** panel Pterodactyl (bot butuh akses konsol
server untuk kode aktivasi shell dan restart otomatis).

| | Minimum | Disarankan |
|---|---|---|
| CPU | 1 vCPU | 2 vCPU |
| RAM | 2 GB | 4 GB |
| Disk | 10 GB | 20 GB |
| OS | Ubuntu 22.04 / Debian 12 | Ubuntu 24.04 |
| Node.js | 20 | 22 |
| Paket sistem | `ffmpeg`, `imagemagick`, `git` | + `build-essential` |

Catatan ukuran: `node_modules` ±900 MB, start pertama ±5 menit (memuat 2.310
plugin), RAM saat jalan ±400 MB.

---

## Instalasi

```bash
# paket sistem
sudo apt update
sudo apt install -y git ffmpeg imagemagick
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# bot
git clone https://github.com/Azaelve/wabot-aq.git
cd wabot-aq
npm ci
```

`npm ci` memasang versi persis dari `package-lock.json` (yang ikut ter-commit).
Kalau lockfile belum ada di salinanmu, pakai `npm install`.

**Termux**: gunakan proot Ubuntu (`proot-distro install ubuntu`) lalu ikuti
langkah di atas di dalam Ubuntu — `sharp`/`skia-canvas` butuh glibc x86_64/arm64
yang lengkap dan tidak semuanya tersedia di Termux mentah.

**Windows**: bisa untuk uji coba, bukan untuk produksi. Pasang Git, Node 20+,
FFmpeg, dan ImageMagick (FFmpeg harus masuk `PATH`).

---

## Menjalankan bot

```bash
node .            # sama dengan npm start
```

### Start pertama — wizard

Kalau `config.js` belum ada, `index.js` membuatnya dari `.example.config.js`,
lalu wizard bertanya di terminal:

1. **Nomor owner** — nomor WhatsApp kamu (penerima laporan startup).
2. **Nomor bot** — nomor yang dipakai bot (boleh nomor lain).
3. **Cara masuk** — pilih `pairing` (kode 8 karakter) atau `qr` (scan QR).
4. Nomor disimpan ke `config.js`, bot menghubungkan WhatsApp, lalu mengirim
   **laporan startup** ke owner.

### Pairing atau QR

- **Pairing**: bot mencetak kode; masukkan di WhatsApp → *Perangkat tertaut* →
  *Tautkan dengan nomor telepon*. Kode berlaku selama proses bot masih berjalan.
- **QR**: tampil di terminal; scan dari WhatsApp → *Perangkat tertaut*.

`qr.txt`, `qr.png`, dan `pairing-code.txt` (kredensial pairing) ditulis dengan
mode `0600` dan **dihapus otomatis** begitu koneksi berhasil.

### Ganti nomor

```bash
node index.js --setup
```

Kalau nomor bot berubah, bot menawarkan menghapus sesi lama (`wa-auth/`). Hapus
hanya jika kamu yakin — sesi lama hanya berlaku untuk nomor lama.

### Jalankan 24 jam dengan systemd

File `wabot.service` sudah tersedia di repo:

```ini
[Unit]
Description=WABot WhatsApp Bot
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=/root/wabot
ExecStart=/usr/bin/node /root/wabot/index.js
Restart=always
RestartSec=5
Environment=NODE_ENV=production
Environment=NODE_OPTIONS=--max-http-header-size=65536

[Install]
WantedBy=multi-user.target
```

```bash
sudo cp wabot.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now wabot
journalctl -u wabot -f        # log langsung
```

### Pre-flight & laporan startup

Sebelum menyambung, bot memeriksa berkas penting, plugin, modul, dan koneksi.
Masalah berat → bot berhenti dengan daftar yang harus diperbaiki; peringatan
kecil → bot tetap jalan dan dicatat di laporan startup. Di terminal interaktif
muncul progress bar; sebagai service cukup satu baris log per tahap.

---

## Opsi command line

```bash
node . [opsi]
```

| Opsi | Fungsi |
|---|---|
| `--setup`, `--ganti-nomor` | Jalankan wizard untuk mengisi/mengganti nomor owner & bot |
| `--pairing <nomor>` | Minta kode pairing 8 karakter untuk nomor tersebut |
| `--pairing-code-value <8>` | Pakai kode pairing pilihan sendiri (huruf/angka, 8 karakter) |
| `--session <nama>` | Folder sesi WhatsApp lain (default `wa-auth`) |
| `--prefix <karakter>` | Ganti set karakter prefix (mis. `--prefix .!#`) |
| `--server` | Nyalakan server Express + QR PNG di `PORT` (default `3000`) |
| `--db <url>` | Simpan database di cloud lewat `cloudDBAdapter` |
| `--test` | Mode pengembangan: tidak menyambung WhatsApp, API lokal tetap jalan, handler di-reload otomatis |

Contoh:

```bash
node . --pairing 628xxxxxxxxxx     # kode pairing untuk nomor bot
node . --session bot-kedua         # sesi terpisah untuk bot kedua
node . --server                    # buka http://127.0.0.1:3000 untuk QR
```

> Satu nomor = satu proses bot. Dua proses dengan sesi sama akan saling memutus.

---

## Konfigurasi

`config.js` **tidak ikut di-commit** (berisi nomor owner dan key lokal). Berkas
ini dibuat otomatis dari `.example.config.js` pada start pertama, lalu wizard
mengisinya. Untuk mengubah manual, bagian pentingnya:

```js
global.owner = ['628xxxxxxxxxx']        // nomor owner (penerima laporan)
global.mods = []                        // moderator
global.staff = []                       // boleh perintah internal
global.prems = []                       // premium
global.localAPIPort = 3001              // port API lokal (bisa lewat env)
global.packname = '...'                 // watermark stiker (lib/exif.json)
global.author = '...'
```

### Variabel lingkungan

| Variabel | Default | Fungsi |
|---|---|---|
| `LOCAL_API_PORT` | `3001` | Port API lokal (`127.0.0.1` saja) |
| `PORT` | `3000` | Port server QR (`--server`) |
| `WA_AUTH_DIR` | `wa-auth` | Folder sesi WhatsApp |
| `WA_PAIRING_NUMBER` | — | Nomor untuk pairing tanpa `--pairing` |
| `WA_PAIRING_CODE` | — | Kode pairing pilihan sendiri |
| `STICKER_AUDIO_MAX_SECONDS` | `10` | Batas durasi audio pada stiker audio (`0` = tanpa batas) |
| `STICKER_AUDIO_MAX_BYTES` | `31457280` | Batas ukuran audio stiker (byte, 30 MiB) |
| `YTDLP_PATH` | `yt-dlp` | Lokasi binari `yt-dlp` |
| `PIESOCKET_API_KEY` | (key bawaan) | Kunci multiplayer (quoridor, battleship) — **rotasi sendiri** |
| `IG2_API_KEY` | (key bawaan) | Kunci `plugins/downloader/ig2.js` |
| `ZETTAI_API_KEY` | (key bawaan) | Kunci `plugins/ai/aicover.js` |
| `DEBUG_LOG_SERVER_URL` | — | Kalau kosong, pengiriman log debug nonaktif (data tetap lokal) |
| `VPS_REGION` | deteksi otomatis | Nama lokasi di laporan startup |

Key yang punya nilai bawaan adalah key bersama dari source publik — ganti
dengan milikmu sendiri lewat env, jangan andalkan yang bawaan.

---

## Struktur folder

```
index.js              supervisor: spawn main.js, restart dengan backoff
main.js               config, koneksi WhatsApp, lowdb, muat plugin
handler.js            router pesan: plugin all/before/perintah, rate limit, C3
config.js             konfigurasi lokal (tidak di-track; dibuat dari template)
lib/
  wa/                 lapisan Baileys 7 (client, normalize, legacy, chats, jid)
  api/                API lokal: http, routes/, scrapers/, data/, server.js
  localapi.js         facade lib/api untuk main.js
  plugin-loader.js    pemuat plugin .js/.mjs rekursif
  plugin-integrity.js manifest hash + safe-mode
  cooldown.js         cooldown & anti-spam (memangkas entri kedaluwarsa)
  rate-limit.js       pembatas laju + penalti
  theme.js            tema Higanbana (header/footer/box/status)
  sticker.js          stiker (ffmpeg / ImageMagick, tanpa host luar)
  arithmetic.js       parser matematika aman (pengganti eval)
  honeytoken.js       deteksi kebocoran config
plugins/
  tools/ rpg/ owner/ game/ group/ cek/ ai/ fun/ maker/ ...   (47 subfolder)
manifests/plugins.sha256   hash semua plugin (dipakai safe-mode)
tests/                63 berkas uji (node:test)
scripts/              gen-manifest.js, pre-commit.sh, patch-baileys-*.js
database.json         database lowdb (runtime, tidak di-commit)
wa-auth/              sesi WhatsApp (runtime, tidak di-commit)
```

Dokumentasi internal yang lebih dalam (peta proyek, riwayat audit, keputusan
teknis) ada di [AGENTS.md](AGENTS.md); panduan mengadaptasi repo eksternal ada
di [ADAPTATION_POLICY.md](ADAPTATION_POLICY.md).

---

## Perintah bot

Semua perintah berawalan prefix (default: banyak karakter, termasuk `.`).
`.menu` menampilkan indeks; `.menu <kategori>` membuka kategori tertentu.

| Kategori | Berkas | Contoh perintah |
|---|---:|---|
| `tools` | 505 | `.sticker`, `.toimg`, `.tt`, `.ig`, `.calc`, `.translate` |
| `rpg` | 234 | `.profile`, `.kerja`, `.berkebun`, `.petstore`, `.inv` |
| `owner` | 219 | `.update`, `.restart`, `.gantifile`, `.setprefix`, `.webpanel` |
| `game` | 200 | `.tebakangka`, `.suit`, `.math`, `.wordle`, `.catur` |
| `group` | 129 | `.antilink`, `.welcome`, `.promote`, `.poll`, `.grup` |
| `cek` | 112 | `.cekgacha`, `.cekumur`, `.cekjodoh`, `.cekkodam` |
| `ai` | 101 | `.ai`, `.aivoice`, `.rag`, `.imgedit` |
| `fun` | 97 | `.apakah`, `.jodoh`, `.tembak`, `.terima` |
| `maker` | 89 | `.iqc`, `.fakedev`, `.brat`, `.wacall` |
| `search` | 75 | `.cuaca`, `.wiki`, `.kbbi`, `.jadwalbola`, `.resep` |
| `sticker` | 57 | `.sticker`, `.emojimix`, `.attp`, `.stickerwm` |
| `downloader` | 53 | `.play`, `.ytmp4`, `.tiktok`, `.soundcloud`, `.mediafire` |

Total **2.310** plugin. Beberapa perintah sengaja dinonaktifkan (berkas
`.js.disabled`) karena berbahaya atau sumbernya mati — misalnya `.spamcall`
(spam panggilan) dan `.layarkaca`.

---

## API lokal & debug

API lokal berjalan otomatis bersama bot di `http://127.0.0.1:3001` (hanya
localhost — bukan endpoint publik). Isinya pengganti host mati: bank soal game,
proxy Wikipedia/Aladhan, scraper KBBI/kode pos/resep/berita RSS, downloader,
dan proxy fitur Jaky.

Menambah endpoint: buat modul di `lib/api/routes/` yang mengekspor
`{ name, path, createRouter }`, daftarkan di `lib/api/routes/index.js`. Route yang
belum punya penyedia dijawab `503` dengan pesan jelas, bukan error acak.

Endpoint diagnostik:

```bash
curl http://127.0.0.1:3001/debug/plugins          # ringkasan status semua plugin
curl http://127.0.0.1:3001/debug/plugin/menu.js   # detail satu plugin
curl http://127.0.0.1:3001/debug/log              # log debug terakhir
curl http://127.0.0.1:3001/debug/errors           # error ber-fingerprint
curl -X POST http://127.0.0.1:3001/debug/errors/<fingerprint>/fix
```

Pengiriman log ke server sendiri hanya aktif kalau `DEBUG_LOG_SERVER_URL` diisi;
selama kosong, semua data tetap lokal.

---

## Keamanan & privasi

| Lapisan | Fungsi |
|---|---|
| C1 manifest hash | `manifests/plugins.sha256` memastikan berkas plugin tidak diubah diam-diam |
| C2 safe-mode | manifest tidak cocok → plugin berisiko diblokir sampai diperbaiki |
| C3 konfirmasi dua langkah | perintah berbahaya (`exec`, `gantifile`, `restart`, `delplugins`, …) minta kode konfirmasi |
| C4 audit log | perintah owner dicatat dengan JID tersamar |
| C5 rate limit | batas per pengirim/chat + penalti bertingkat |
| C6 honeytoken | string `HONEYTOKEN-…` palsu di config; muncul di log = ada kebocoran |
| C7 secret-check | pemindai nomor/token sebelum commit |
| C8 CI + pre-commit | pemindaian diff dan `npm audit` di GitHub Actions |
| C9 anti-SSRF | unduhan menolak IP privat/metadata, redirect divalidasi tiap hop (fail-closed) |

Tambahan pada audit 2026-12-05:

- `.spamcall` dimatikan; `.menfess` dibatasi 5 kiriman/hari/pengirim.
- `exec` (eval JavaScript) wajib lewat konfirmasi C3.
- `qr.txt`/`qr.png`/`pairing-code.txt` ditulis `0600` dan dihapus setelah terhubung.
- Log error menyamarkan nomor: JID jadi `6281…xxxx`, nomor di dalam teks ikut disamarkan.
- `config.js` tidak lagi di git; `.bak` lama diarsipkan di luar repo.

**Jangan pernah** menempel nomor asli, JID, API key, token, atau isi `config.js`
di issue publik. Sebelum menempel log: hapus nomor telepon, JID, token, dan path
folder pribadi.

---

## Pengujian

```bash
npm test                                   # sintaks semua berkas + seluruh suite
node --test tests/theme.test.js            # satu berkas
node --test --test-force-exit tests/*.test.js
```

Yang diperiksa antara lain: sintaks 2.500+ berkas, kontrak plugin & metadata,
normalisasi pesan Baileys, adaptor legacy, API lokal, tema, cooldown/rate-limit,
integritas manifest, dan regresi tabrakan perintah
(`tests/commands-no-collision.test.js` — gagal kalau ada perintah yang direbut
dua plugin). Jumlah kasus bervariasi antar-run karena sebagian tes membangun
kasus dari isi disk; semua run berakhir 0 gagal.

Setelah mengubah plugin yang sah, perbarui manifest:

```bash
node scripts/gen-manifest.js
```

---

## Update & perawatan

```bash
cd /root/wabot
git pull --ff-only
npm ci
node scripts/gen-manifest.js     # kalau ada plugin yang berubah
sudo systemctl restart wabot
```

- Perubahan `config.js` dan `wa-auth/` tidak akan tertimpa `git pull`.
- Perintah `.update` di WhatsApp melakukan hal serupa dengan verifikasi tanda
  tangan dan rollback bila tes gagal.
- Backup rutin yang cukup: `config.js`, `database.json`, `wa-auth/`,
  dan `lib/exif.json`.

---

## Masalah umum

| Gejala | Penyebab & solusi |
|---|---|
| `[preflight] GAGAL` lalu bot berhenti | Ada berkas/modul hilang. Baca daftarnya, `npm ci`, jalankan lagi |
| Laporan startup tidak sampai | Cek `global.owner` di `config.js`, restart bot |
| `safe-mode` aktif, plugin owner tidak jalan | Manifest tidak cocok: `node scripts/gen-manifest.js`, restart |
| Muncul `Cannot find module '…'` | `node_modules` tidak lengkap: `npm ci` |
| Kode pairing kedaluwarsa | Hentikan bot, jalankan ulang `--pairing <nomor>` |
| Bot putus-putus / reconnect terus | Sesi dipakai proses lain, atau nomor dipakai di HP baru — cek `journalctl -u wabot -f` |
| `npm test` lama / seolah menggantung | Suite memang ±3–5 menit; script sudah memakai `--test-force-exit` agar keluar sendiri |
| Perintah tidak dikenali | Cek `.menu <kategori>`; sebagian plugin berstatus `.disabled` |

---

## Saluran & grup

- Saluran update: <https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i>
- Grup diskusi: <https://chat.whatsapp.com/Cr1TmNvs3CF57Mf4TSmC38>

---

## Lisensi & kredit

Dirilis di bawah **GNU GPL-3.0** — lihat [LICENSE](LICENSE). Kode dari repo sumber
(MIT/ISC/GPL) tetap memakai lisensinya masing-masing; atribusi tercatat di
`AGENTS.md` dan laporan adaptasi.

[![Azaelve](https://github.com/Azaelve.png?size=100)](https://github.com/Azaelve) | [![Nurutomo](https://github.com/Nurutomo.png?size=100)](https://github.com/Nurutomo) | [![Ariffb](https://github.com/ariffb25.png?size=100)](https://github.com/ariffb25) | [![Ftwrr](https://github.com/Ftwrr.png?size=100)](https://github.com/Ftwrr)
:---:|:---:|:---:|:---:
**[Azaelve](https://github.com/Azaelve)** | **[Nurutomo](https://github.com/Nurutomo)** | **[Ariffb](https://github.com/ariffb25)** | **[Ftwrr](https://github.com/Ftwrr)**
Pemelihara fork ini | Penulis asli (upstream) | Kontributor aktif | Kontributor aktif

- **Fork & pemeliharaan:** [Azaelve](https://github.com/Azaelve) — [Azaelve/wabot-aq](https://github.com/Azaelve/wabot-aq)
- **Kode asli:** [Nurutomo](https://github.com/Nurutomo) — [Nurutomo/wabot-aq](https://github.com/Nurutomo/wabot-aq)
- **Kontributor:** [Ariffb](https://github.com/ariffb25), [Ftwrr](https://github.com/Ftwrr)
- **Pustaka inti:** [Baileys](https://github.com/WhiskeySockets/Baileys) (WhatsApp Web), lowdb, sharp
- **API lokal & scraper di fork ini:** dibangun ulang sebagai pengganti host pihak
  ketiga yang sudah mati (XTEAM, Zahir, Zeks, LeysCoder, Nurutomo API) — sekarang
  berjalan sendiri di `lib/api/`

Fork ini melanjutkan proyek yang berhenti dirawat sejak 27 Juni 2021. Pertanyaan,
laporan bug, dan saran fitur dipersilakan lewat issue template di repo.
