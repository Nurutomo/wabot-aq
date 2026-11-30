# wabot-aq

Simple WhatsApp Bot — **fork Azaelve**, versi `2.7.0` (Baileys 7)

[![Deploy](https://www.herokucdn.com/deploy/button.svg)](https://heroku.com/deploy?template=https://github.com/Azaelve/wabot-aq)

> Fork ini melanjutkan [Nurutomo/wabot-aq](https://github.com/Nurutomo/wabot-aq) yang sudah tidak dirawat sejak 27 Juni 2021.
> Semua kredit untuk kode asli tetap milik penulisnya — lihat bagian [Credit](#credit).

Bot WhatsApp yang gampang dipakai, bahkan untuk yang baru pertama kali.
Sekali jalan, bot langsung kirim **laporan startup** ke nomor owner lewat
WhatsApp — jadi kamu langsung tahu bot sudah nyala dan kondisinya sehat.

---------

## SPESIFIKASI MINIMUM VPS

Bot ini butuh VPS (bukan panel, bukan hosting biasa). Spesifikasi minimum:

| | Minimum | Disarankan |
| --- | --- | --- |
| CPU | 1 vCPU | 2 vCPU |
| RAM | 2 GB | 4 GB |
| Disk | 10 GB | 20 GB |
| OS | Ubuntu 22.04 / Debian 12 | Ubuntu 24.04 |
| Node.js | 20 | 22 |

Catatan:

- Bot memuat sekitar 2.400 plugin saat start, jadi start pertama butuh
  sekitar 5 menit.
- Folder bot sekitar 1,7 GB (termasuk `node_modules`).
- RAM yang dipakai bot sekitar 400 MB saat jalan.

---------

## TIDAK BISA JALAN DI PTERODACTYL — WAJIB SYSTEMD

Bot ini **tidak bisa jalan di panel Pterodactyl**. Bot ini dirancang untuk VPS
dengan systemd, supaya bisa jalan 24 jam nonstop.

Kenapa tidak bisa di panel:

- Bot butuh akses konsol server lewat SSH. Contoh: kode aktivasi shell (`.shellon`)
  dicetak ke konsol server (`journalctl`) dan hanya bisa dibaca lewat SSH.
  Konsol panel tidak bisa dipakai untuk ini.
- Bot butuh systemd supaya otomatis restart kalau mati (`Restart=always`).
  Panel tidak memakai systemd.
- Alur kerja bot (update lewat `git pull`, `npm install`, edit file langsung,
  regenerasi manifest plugin) mengasumsikan server Linux penuh dengan akses shell.

### Jalankan 24 jam dengan systemd

Buat file service `/etc/systemd/system/wabot.service`:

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

[Install]
WantedBy=multi-user.target
```

Lalu:

```bash
systemctl daemon-reload
systemctl enable wabot
systemctl start wabot
```

Perintah yang sering dipakai:

```bash
systemctl status wabot   # cek status bot
systemctl restart wabot  # restart bot
systemctl stop wabot     # matikan bot
journalctl -u wabot -f   # lihat log bot (live)
```

> Kalau bot mati (crash atau server restart), systemd otomatis menyalakannya
> lagi setelah 5 detik. Itu yang bikin bot bisa jalan 24 jam.

---------

## FOR TERMUX/UBUNTU/SSH USER

```bash
apt update && apt upgrade
apt install git -y
apt install nodejs -y
apt install ffmpeg -y
apt install imagemagick -y
git clone https://github.com/Azaelve/wabot-aq
cd wabot-aq
npm install
npm update
```

---------

## INSTALL ON TERMUX WITH UBUNTU

[ INSTALLING UBUNTU ]

```bash
apt update && apt full-upgrade
apt install wget curl git proot-distro
proot-distro install ubuntu
echo "proot-distro login ubuntu" > $PREFIX/bin/ubuntu
ubuntu
```

---------

[ INSTALLING REQUIRED PACKAGES ]

```bash
ubuntu
apt update && apt full-upgrade
apt install wget curl git ffmpeg imagemagick build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev dbus-x11 ffmpeg2theora ffmpegfs ffmpegthumbnailer ffmpegthumbnailer-dbg ffmpegthumbs libavcodec-dev libavcodec-extra libavcodec-extra58 libavdevice-dev libavdevice58 libavfilter-dev libavfilter-extra libavfilter-extra7 libavformat-dev libavformat58 libavifile-0.7-bin libavifile-0.7-common libavifile-0.7c2 libavresample-dev libavresample4 libavutil-dev libavutil56 libpostproc-dev libpostproc55 graphicsmagick graphicsmagick-dbg graphicsmagick-imagemagick-compat graphicsmagick-libmagick-dev-compat groff imagemagick-6.q16hdri imagemagick-common libchart-gnuplot-perl libgraphics-magick-perl libgraphicsmagick++-q16-12 libgraphicsmagick++1-dev
```

---------

[ INSTALLING NODEJS & WABOT-AQ ]

```bash
ubuntu
curl -fsSL https://deb.nodesource.com/setup_current.x | sudo -E bash -
apt install -y nodejs gcc g++ make
git clone https://github.com/Azaelve/wabot-aq
cd wabot-aq
npm install
npm update
```

---------

## FOR WINDOWS/VPS/RDP USER

* Download And Install Git [`Click Here`](https://git-scm.com/downloads)
* Download And Install NodeJS [`Click Here`](https://nodejs.org/en/download)
* Download And Install FFmpeg [`Click Here`](https://ffmpeg.org/download.html) (**Don't Forget Add FFmpeg to PATH enviroment variables**)
* Download And Install ImageMagick [`Click Here`](https://imagemagick.org/script/download.php)

```bash
git clone https://github.com/Azaelve/wabot-aq
cd wabot-aq
npm install
npm update
```

---------

## Run

```bash
node .
```

Sama saja dengan `npm start`.

### Pertama kali jalan — wizard setup

Saat pertama kali dijalankan, bot bertanya lewat terminal, langkah demi langkah:

1. **Nomor owner** — nomor WhatsApp kamu (pemilik bot). Contoh: `628xxxxxxxxxx`.
   Pesan laporan startup akan dikirim ke nomor ini.
2. **Nomor bot** — nomor WhatsApp yang dipakai bot (bisa nomor lain).
3. **Cara masuk** — pilih salah satu:
   - **Pairing** — bot kasih kode, kamu ketik kodenya di
     WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon.
   - **QR** — bot tampilkan kode QR, kamu scan pakai WhatsApp.
4. **Selesai** — bot menyimpan nomor-nomor itu ke `config.js`, lalu
   menghubungkan WhatsApp. Setelah terhubung, bot kirim **laporan startup**
   ke nomor owner.

### Ganti nomor

```bash
node index.js --setup
```

Atau, saat bot start di terminal, pilih menu **ganti nomor**, lalu isi nomor
yang baru seperti wizard di atas.

> ⚠️ Kalau **nomor bot diganti**, bot akan bertanya:
> `Ketik YA untuk hapus sesi lama`
> Ketik `YA` hanya kalau kamu yakin — sesi lama (folder `wa-auth/`) akan
> dihapus, karena sesi itu hanya cocok untuk nomor lama. Kalau tidak
> dihapus, bot bisa gagal terhubung sebagai nomor baru.

### Pre-flight check (pemeriksaan awal)

Sebelum bot nyala, bot memeriksa dulu semuanya sendiri: file penting,
plugin, modul dan koneksi yang dibutuhkan.

- Kalau ada **masalah berat**, bot **tidak jadi nyala** dan menampilkan
  apa yang harus diperbaiki. Perbaiki dulu, lalu jalankan lagi.
- Kalau hanya **peringatan kecil**, bot tetap nyala dan masalahnya
  ditulis di laporan startup.

Di terminal yang interaktif tampil **progress bar** selama start.
Kalau bot jalan sebagai service (systemd), bar tidak tampil — cukup satu
baris log per tahap, supaya log tetap rapi.

### Laporan startup (pesan WhatsApp ke owner)

Setiap kali bot berhasil terhubung, owner menerima **satu pesan WhatsApp**
berisi ringkasan kondisi bot: plugin yang jalan / perlu perbaikan /
perlu maintenance, layanan luar (API) yang mati, RAM, penyimpanan, CPU,
lokasi server dan zona waktu, plus contoh perintah (`.menu`).

> 💡 Pesan ini **teks saja** (tanpa gambar), supaya selalu terkirim dengan
> cepat dan tidak gagal. Pesan ini juga **tidak berisi nomor telepon,
> JID, atau alamat IP** — hanya ringkasan kondisi bot.

---------

## Arguments `node . [--options] [<session name>]`

### `--session <file name>`

Use another session with another name, default is ```session.data.json```

### `--prefix <prefixes>`

* `prefixes` are seperated by each character
Set prefix

### `--pairing <nomor>`

Minta kode pairing 8 karakter untuk nomor itu, contoh:

```bash
node . --pairing 628xxxxxxxxxx
```

Kode dicetak di terminal (dan disimpan di `pairing-code.txt`).
Masukkan di WhatsApp > Perangkat tertaut > Tautkan dengan nomor telepon.
Kode hanya berlaku selama proses bot masih berjalan; bila kedaluwarsa,
hentikan bot dan jalankan ulang perintahnya untuk kode baru.

### `--setup`

Jalankan wizard setup dari awal (misalnya untuk ganti nomor owner/bot).

### `--big-qr`

If small qr unicode doesn't support

### `--img`

Enable image inspector through terminal

### `--test`

**Development** Testing Mode

### `--trace`

```js
conn.logger.level = 'trace'
```

### `--debug`

```js
conn.logger.level = 'debug'
```

---------

## Settings

Now set using switch [enable.js](https://github.com/Azaelve/wabot-aq/blob/Azl/plugins/enable.js), among others are

```js
anticall: false, // Auto Reject better than autoblock
autoread: false, // If true all chats are automatically read
nyimak: false, // No bot, just print received messages and add users to database
restrict: false, // Enables restricted plugins (which can lead your number to be banned if used too often)
self: false, // Activate self mode (Ignores other)
pconly: false, // If that chat not from private bot, bot will ignore
gconly: false, // If that chat not from group, bot will ignore
jadibot: false, 
```

---------

## Privasi — baca dulu

- Nomor owner dan nomor bot yang kamu isi adalah **nomormu sendiri**.
- `config.js` berisi nomormu — **jangan** di-commit ke repo publik.
  Repo hanya berisi template (`config.js` contoh dengan nomor placeholder).
- Laporan startup tidak pernah menulis nomor, JID, atau IP di isi pesan.
- Jangan pernah menempel API key atau password di README, di chat, atau
  di file yang di-commit.

---------

## Kalau ada masalah

1. **Bot tidak nyala dan ada tulisan `[preflight] GAGAL`** — baca daftar
   masalahnya di terminal, perbaiki, lalu jalankan lagi.
2. **Bot nyala tapi laporan startup tidak sampai** — cek nomor owner di
   `config.js`, lalu restart bot. Bot tetap jalan walau laporan gagal
   terkirim.
3. **Mau ganti nomor** — lihat bagian Run di atas.
4. **Local API key (`localapikey`) itu dari mana?** — Key-nya di-hardcode di
   `config.js` (`global.APIKeys`). Key itu bukan dari env var atau file lain,
   dan server API lokal tidak memvalidasi key tersebut — yang mengamankan
   API lokal adalah karena server hanya mendengarkan di `127.0.0.1`
   (localhost, port `3001` bawaan, bisa diubah lewat env `LOCAL_API_PORT`).
   Nilainya bebas diganti di `config.js`.

---------

## Kebijakan dukungan

- Hanya **versi terbaru** bot yang didukung. Kalau versimu sudah
  ketinggalan, **update dulu sebelum lapor** (`git pull`, lalu
  `npm install`, lalu restart bot).
- Laporan bug untuk versi lama akan diminta update dulu. Isi template
  laporan bug (`.github/ISSUE_TEMPLATE/bug_report.md`) dengan versi bot
  dan versi Node.js yang kamu pakai.
- Sebelum menempel log: **hapus nomor telepon, JID, token, API key,
  password, dan path folder** dari log. Jangan pernah menempel data
  pribadi atau kredensial di laporan publik.

---------

## Saluran & Grup

Ikuti info update bot di saluran WhatsApp, dan gabung grup untuk diskusi:

- 📢 **Saluran (info update):** https://whatsapp.com/channel/0029Vb80ZFEBPzjcJDKZ5n0i
- 💬 **Grup:** https://chat.whatsapp.com/Cr1TmNvs3CF57Mf4TSmC38

---------

## Migrasi Baileys 7 (v2.7.0)

Bot sekarang memakai paket npm **`baileys` 7.x** (protokol WhatsApp Web terbaru), bukan `@adiwajshing/baileys` 3.5.3 yang sudah tidak bisa tersambung (`Unexpected server response: 404`).

Lapisan WhatsApp dipisah agar plugin tidak perlu diubah dan semuanya bisa diuji tanpa jaringan:

```
lib/wa/
  message-type.js  # shim MessageType/Presence/GroupSettingChange (nilai lama dipertahankan)
  content.js       # MessageType lama -> konten Baileys 7 (fungsi murni)
  normalize.js     # pesan Baileys 7 -> objek `m` gaya lama + normalisasi nomor pairing
  auth.js          # useMultiFileAuthState (folder wa-auth/)
  client.js        # makeWASocket + requestPairingCode (logger, socket injectable)
  legacy.js        # LegacyClient: sendMessage/sendFile/reply/sendButton/... di atas socket baru
  chats.js         # ChatStore: all()/presences kompatibel ChatManager Baileys 3.x
  lifecycle.js     # detachListeners + jeda reconnect eksponensial
  index.js         # connect(): sambungkan event Baileys 7 ke event lama (chat-update, dst.)
```

Tes: `npm test` menjalankan pemeriksaan sintaks seluruh berkas lalu `node --test tests/` (konten, normalisasi, dan adaptor legacy dengan socket palsu).

Tanpa opsi `--pairing`, bot menampilkan QR di terminal (`--big-qr` untuk QR besar). Satu nomor sebaiknya dipakai satu proses bot saja — dua proses dengan sesi yang sama akan saling memutus.

### Peran, cooldown, dan EXIF stiker

- **Owner & staff dua lapis** — `global.owner` di `config.js` (ditambah nomor bot dan pesan `fromMe`) adalah lapis owner; `global.staff` atau `user.staff = true` di database adalah lapis staff untuk perintah internal. Plugin menandai kebutuhannya lewat `handler.owner`, `handler.staff`, `handler.mods`, atau `handler.premium`.
- **Cooldown & anti-spam** — `handler.cooldown = 5000` memberi jeda 5 detik per pengirim untuk perintah itu; anti-spam bawaan membatasi 10 pesan per 10 detik dan hanya memberi satu peringatan per jendela.
- **EXIF stiker** — `lib/sticker-exif.js` menulis id paket, nama paket, pembuat, dan emoji ke stiker webp; `sticker()` memakainya dan `getexif` membacanya kembali.
- **Stiker audio** — balas voice note dengan `.sticker`: bot mengirim stiker penanda lalu audio aslinya sebagai voice note.
- **Pengaturan per grup** — tiap grup punya `settings` sendiri di database. Staff atau owner mengubahnya dengan `.grup`, misalnya `.grup prefix !`, `.grup bahasa en`, `.grup fitur antilink off`, atau `.grup reset`.

---------

## Catatan fork ini

Host API lama (`api.xteam.xyz`, `zahirr-web.herokuapp.com`, `api.zeks.xyz`, `leyscoders-api.herokuapp.com`, `nurutomo.herokuapp.com`) sudah mati, jadi fork ini tidak lagi bergantung padanya:

- **API lokal** dijalankan otomatis oleh `main.js` di `http://127.0.0.1:3001` (bisa diubah lewat env `LOCAL_API_PORT`). Berisi bank soal game, proxy Wikipedia/Aladhan, dan scraper sendiri (KBBI, kode pos, resep, berita RSS, downloader Instagram, SoundCloud, TikTok, Twitter), plus proxy API Jaky (`api.jaky.dev`) untuk fitur yang tersedia di sana. Fallback 503 yang jelas untuk fitur yang belum punya penyedia.
- **Sticker** tidak lagi memanggil host luar: `lib/sticker.js` memakai ffmpeg atau ImageMagick/GraphicsMagick saja.
- **Keamanan:** backdoor `plugins/..js` dihapus, anti-delete/participantsUpdate/onCall diperbaiki, dan beberapa bug flag `enable.js` dibetulkan. Fitur keamanan tambahan: manifest hash plugin (C1), safe-mode (C2), konfirmasi dua langkah untuk perintah berbahaya (C3), audit log (C4), rate limit (C5), honeytoken (C6), secret-check (C7), pre-commit + CI (C8), anti-SSRF (C9).
- **Dependensi:** `@adiwajshing/baileys` 3.5.3 diganti `baileys` 7.x, `xmldom` diganti `@xmldom/xmldom`, `request` diganti `got`, ditambah `axios`/`qs`/`steno`.

Struktur API lokal mengikuti prinsip SOLID — tiap bagian punya satu tanggung jawab, dan endpoint baru cukup didaftarkan di registry:

```
lib/api/
  http.js          # satu-satunya tempat pemanggilan jaringan
  errors.js        # ApiError + asyncHandler
  data/            # bank soal game, daftar daerah (tanpa I/O)
  scrapers/        # kbbi.js, kodepos.js, resep.js, berita.js, tiktok.js, ...
  routes/          # satu modul per kelompok endpoint + index.js (registry)
  server.js        # createApp(): rakit route, fallback 503, error handler
  index.js         # start()
lib/localapi.js    # facade lama -> lib/api
```

Menambah endpoint: buat modul di `lib/api/routes/` yang mengekspor `{ name, path, createRouter }`, daftarkan di `lib/api/routes/index.js`. `server.js` tidak perlu diubah.

Dokumentasi internal (peta proyek, status API, daftar fitur yang masih butuh pihak ketiga): [AGENTS.md](AGENTS.md).

---------

## Debug Per-Plugin

> **Ringkasan:** sistem ini mencatat plugin mana yang bermasalah, seberapa sering dipanggil, dan error apa yang muncul — supaya plugin yang rusak cepat ketemu dan diperbaiki. Semua data tersimpan lokal di bot. **Tidak ada data yang dikirim ke mana pun sampai owner mengatur server tujuannya sendiri** (lihat "Ganti server tujuan" di bawah).

### Yang dicatat — dan yang TIDAK

**Dicatat:**

- Status muat tiap plugin: `loaded`, `failed`, `skipped`, atau `disabled`.
- Tiap panggilan plugin: nama plugin, perintah, durasi, berhasil atau gagal.
- Error plugin: pesan dan stack error (sudah dimasking, lihat di bawah).

**TIDAK dicatat dan TIDAK dikirim:**

- Isi pesan user, nama pengirim, atau nama chat — tidak pernah masuk ke log debug.
- Plugin asing (`plugins-foreign/`) **tidak pernah dikirim** ke server tujuan. Hanya plugin lokal yang boleh dikirim.
- Nomor selain nomor bot **tidak disimpan** — semua nomor lain dihapus total dari log.
- Alamat IP apa pun **tidak disimpan**.
- Secret/token (mis. kunci API) **tidak disimpan** — diganti `[secret]`.

### Privasi & masking nomor bot

- Nomor bot hanya tampil sebagian: **4 angka awal + 4 angka akhir**, sisanya `*****`. Contoh: `6285*****4685`.
- Masking dilakukan **sebelum** data ditulis ke log atau dikirim — privasi di atas tampilan.

### Database error, dedup, dan penanda fixed

- Error tiap plugin disimpan di `database/plugin-errors.db` (file runtime, tidak ikut commit — lihat `.gitignore`).
- Error yang sama dikelompokkan jadi satu lewat **fingerprint** (sidik jari dari nama plugin + isi error yang sudah dinormalisasi).
- Kalau error sudah diperbaiki, tandai lewat endpoint fix — error itu tidak lagi dikirim ke server tujuan:
  - `POST /debug/errors/:fingerprint/fix`
- Kalau ternyata masih rusak, buka lagi lewat endpoint reopen:
  - `POST /debug/errors/:fingerprint/reopen`

### Endpoint /debug/*

Semua endpoint di bawah memakai port API lokal (bawaan `3001`, ganti bila env `LOCAL_API_PORT` berbeda). Contoh memakai `curl` dari server bot:

```sh
# Ringkasan semua plugin: total, jumlah per status, total panggilan/error
curl http://127.0.0.1:3001/debug/plugins

# Detail satu plugin (pakai nama file atau nama perintah)
curl http://127.0.0.1:3001/debug/plugin/menu.js

# Log debug terakhir (50 baris bawaan)
curl http://127.0.0.1:3001/debug/log

# Kirim log plugin lokal yang belum fixed ke server tujuan
curl -X POST http://127.0.0.1:3001/debug/ship

# Daftar error yang dikelompokkan (per fingerprint)
curl http://127.0.0.1:3001/debug/errors

# Tandai satu error sudah diperbaiki
curl -X POST http://127.0.0.1:3001/debug/errors/<fingerprint>/fix

# Buka lagi error yang ternyata masih muncul
curl -X POST http://127.0.0.1:3001/debug/errors/<fingerprint>/reopen
```

Status kesehatan tiap plugin tampil dengan label sederhana:

| Status | Arti |
| --- | --- |
| ✅ Bekerja | Plugin dimuat dan berjalan tanpa error |
| 🔧 Perlu diperbaiki | Plugin gagal dimuat atau pernah error |
| 🛠️ Perlu maintenance | Plugin dilewati (`skipped`) atau dimatikan (`disabled`) |

### Ganti server tujuan

Server tujuan pengiriman log diganti **tanpa ubah kode** — cukup satu baris env di unit systemd `wabot.service`:

```ini
Environment=DEBUG_LOG_SERVER_URL=<url-endpoint-penerima>
```

Lalu:

```sh
systemctl daemon-reload
systemctl restart wabot
```

### Shipper nonaktif sampai env diset

- Selama `DEBUG_LOG_SERVER_URL` **belum diset**, pengiriman (`POST /debug/ship`) **tetap nonaktif** dan tidak mengirim apa pun. Data hanya tersimpan lokal.
- Setelah env diset, yang dikirim hanya plugin lokal dan error yang belum ditandai fixed.

---------

## Credit

[![Azaelve](https://github.com/Azaelve.png?size=100)](https://github.com/Azaelve) | [![Nurutomo](https://github.com/Nurutomo.png?size=100)](https://github.com/Nurutomo) | [![Ariffb](https://github.com/ariffb25.png?size=100)](https://github.com/ariffb25) | [![Ftwrr](https://github.com/Ftwrr.png?size=100)](https://github.com/Ftwrr)
----|----|----|----
[Azaelve](https://github.com/Azaelve) | [Nurutomo](https://github.com/Nurutomo) | [Ariffb](https://github.com/ariffb25) | [Ftwrr](https://github.com/Ftwrr)
**Pemelihara fork ini** | Author / Creator | Most Active Contributor | 2nd Most Active Contributor

- **Fork & pemeliharaan:** [Azaelve](https://github.com/Azaelve) — [Azaelve/wabot-aq](https://github.com/Azaelve/wabot-aq)
- **Kode asli:** [Nurutomo](https://github.com/Nurutomo) — [Nurutomo/wabot-aq](https://github.com/Nurutomo/wabot-aq)
- **Kontributor:** [Ariffb](https://github.com/ariffb25), [Ftwrr](https://github.com/Ftwrr)
- **API lokal & scraper di fork ini:** dibangun ulang sebagai pengganti host pihak ketiga yang sudah mati (XTEAM, Zahir, Zeks, LeysCoder, Nurutomo API) — sekarang berjalan di `lib/api/` milik sendiri.

NOTE: Fork ini melanjutkan proyek yang sudah tidak dirawat sejak `27 June 2021`. Jangan ragu untuk melanjutkan proyek ini :)

Best Regards. wabot-aq
