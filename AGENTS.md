# Memori Proyek — wabot-aq

Dokumen ini adalah ingatan kerja untuk sesi/agen berikutnya. Terakhir diperbarui: 2026-11-25.

## Peta Proyek

- `index.js` — supervisor: spawn `main.js`, restart saat proses keluar dengan kode != 0, IPC `reset`/`uptime`.
- `main.js` — memuat `config.js`, koneksi Baileys (`WAConnection` via `lib/simple.js`), lowdb (`database.json`), loader plugin dari `plugins/`, `global.reloadHandler()`.
- `handler.js` — router pesan: inisialisasi skema user/chat/setting, plugin `all`/`before`/perintah, statistik, `participantsUpdate`, `delete`, `onCall`.
- `config.js` — `global.owner`, `global.mods`, `global.prems`, `global.APIs`, `global.APIKeys`, nama sticker pack dari `lib/exif.json`.
- `lib/api/` — API lokal (pengganti host mati) dengan struktur modular:
  - `http.js` — helper `request`/`getHTML`/`getJSON`/`clean`/`text` (satu-satunya pemanggil `node-fetch`).
  - `errors.js` — `ApiError` + `asyncHandler`; error handler pusat di `server.js`.
  - `data/` — `games.js` (bank soal + `pick`/`question`/`family`), `regions.js` (daftar daerah).
  - `scrapers/` — `kbbi.js`, `kodepos.js`, `resep.js`, `berita.js`, `index.js`.
  - `routes/` — satu modul per kelompok endpoint (`health`, `games`, `wiki`, `sholat`, `ssweb`, `tiktok`, `kbbi`, `kodepos`, `resep`, `news`) + `index.js` sebagai registry.
  - `server.js` — `createApp()` (rakit registry + fallback 503 + error handler), `index.js` — `start()`.
- `lib/localapi.js` — facade tipis yang meneruskan ke `lib/api/` (dipakai `main.js`). Facade `lib/scrapers.js` sudah dihapus karena tidak ada pemakainya.
- `lib/simple.js` — pembungkus API Baileys (jangan diubah tanpa alasan kuat).
- `plugins/` — 1 file = 1 perintah/fitur; dimuat otomatis dan di-reload oleh `fs.watch`.
- `test.js` — syntax check seluruh file JS (`node --check`); dipakai CI.
- `server.js` — Express + QR PNG untuk argumen `--server`.

## Konvensi

- Command plugin: `handler.command` (regex/array/string), metadata `handler.help`, `handler.tags`, flag `owner`/`admin`/`group`/`limit`/`register`.
- Plugin event: `handler.all` (setiap pesan) dan `handler.before` (sebelum perintah).
- Data persisten: `global.db.data.users`, `.chats`, `.settings`, `.stats`, `.msgs`.
- `chat.delete = true` berarti **anti-delete aktif** (lihat `plugins/enable.js`, kasus `delete` dan `antidelete`).

## Bug yang Sudah Diperbaiki

1. `plugins/..js` — backdoor: menyuntik nomor owner, prefix tak terlihat (U+200E), dan `ReferenceError` palsu. **Dihapus.**
2. `handler.js` `delete()` — kondisi terbalik (`chat.delete` true malah return) + tanpa guard chat. Diperbaiki menjadi `if (!chat.delete) return`.
3. `handler.js` `participantsUpdate()` — memakai `m.reply` padahal `m` tidak ada. Diganti `this.reply(jid, text)`.
4. `handler.js` `onCall()` — `setting` dan `m` tidak terdefinisi. Sekarang membaca `global.db.data.settings[this.user.jid]` dan membalas via `this.reply`.
5. `plugins/enable.js` — `autoread` menulis `setting.anticall`; `gconly`/`grouponly` menulis `setting.jadibot`. Dipisah.
6. `plugins/afk.js` — `conn` tidak diambil dari konteks. Ditambahkan.
7. `plugins/menu.js` — `text` tanpa deklarasi. Menjadi `let text`.
8. `lib/print.js` — `user.level` pada user yang belum ada. Diberi guard.
9. `test.js` — memakai `node -c` (tidak valid) dan assertion asinkron. Ditulis ulang dengan `spawnSync(process.execPath, ['--check', file])` + exit code.
10. `config.js` — watch `lib/exif.json` dengan path relatif dan tidak memperbarui `global.packname`. Diperbaiki dengan `path.join(__dirname, ...)`.

## Status Kredensial (audit 2026-11-25)

Semua API key di `config.js` **tidak berfungsi lagi karena host-nya mati**, bukan karena key salah:

| Key | Host | Hasil |
|---|---|---|
| `d90a9e986e18778b` | api.xteam.xyz | domain parkir (`/lander`), TLS invalid |
| `zahirgans` | zahirr-web.herokuapp.com | Heroku 404 `No such app` |
| `apivinz` | api.zeks.xyz | dialihkan ke browserlingapp.com (403) |
| `pais` | pencarikode.xyz | DNS NXDOMAIN |
| `dappakntlll` | leyscoders-api.herokuapp.com | Heroku 404 `No such app` |
| — | nurutomo.herokuapp.com | Heroku 404 `No such app` |

Kredensial lain:

- Cookie JOOX di `lib/scrape_joox.js` tidak valid: endpoint `web_get_songinfo` membalas 404 (pencarian masih 200).
- `lib/gdrive.js` tidak dapat dipakai: `googleapis` tidak ada di `package.json`, `EventEmitter`/`port` tidak didefinisikan, kredensial tidak ada.
- `global.owner` hanya JID, bukan rahasia; tidak diuji (butuh sesi WhatsApp).
- GitHub Actions memakai `secrets.GITHUB_TOKEN` bawaan — aman.
- `github:melcanz/baileys` masih bisa di-resolve.

Konsekuensi: **51 file plugin** yang memakai `global.API('xteam'|'zahir'|'zeks'|'LeysCoder'|'nrtm', …)` plus `lib/sticker.js` (host langsung) akan gagal saat dipanggil sampai endpoint diganti.

## Pengganti API (dibangun 2026-11-25)

`global.APIs` di `config.js` sekarang menunjuk ke **API lokal** `http://127.0.0.1:3001` (bisa diubah lewat env `LOCAL_API_PORT`), bukan lagi ke host mati. Server dijalankan otomatis oleh `main.js` lewat `require('./lib/localapi').start()`.

Rute yang sudah ada di `lib/localapi.js`:

| Rute | Sumber | Bentuk respons |
|---|---|---|
| `/game/asahotak` | bank soal lokal (22) | `{status, result:{soal,jawaban}}` |
| `/game/tebakkata` | bank soal lokal (20) | idem (jawaban HURUF BESAR) |
| `/game/siapakahaku` | bank soal lokal (20) | idem (jawaban huruf kecil) |
| `/game/family100` | bank soal lokal (10) | `{status, soal, jawaban:[..]}` |
| `/api/wiki` | Wikipedia REST `id.wikipedia.org` | `{status, result:{status, result}}` |
| `/api/jadwalsholat` | Aladhan API | `{status, data:{string}}` |
| `/api/ssweb` | thum.io | PNG |
| `/dl/tiktok` | tikwm.com + tikloapp.com (`scrapers/tiktok.js`) | `{status, result:{name,caption,link_dl1,type,images,live}}` |
| `/dl/ig` | igexport.com (`scrapers/instagram.js`) | `{status, result:{shortcode, data:[{data,type,filename}]}}` |
| `/api/soundcloud` | api-v2.soundcloud.com (`scrapers/soundcloud.js`) | `{status, result:{total,count,tracks:[{title,user,permalink,duration_label,streams}]}}` |
| `/dl/soundcloud` | idem (segmen HLS digabung) | berkas `audio/mp4` + header `X-SoundCloud-Segments` |
| `/kbbi` | scraper `kbbi.web.id` (`lib/api/scrapers/kbbi.js`) | `{status, message:{word, list:[]}}` |
| `/kodepos` | API gratis `carikodepos.id` | `{status, result:[{province,city,subdistrict,urban,postalcode}]}` |
| `/api/resep-masak` | scraper `resepkoki.id` | `{title,thumb,url,tingkat,duration,banyak,bahan,cara}` |
| `/news/:sumber` | RSS `cnn`, `antara`, `republika`, `cnbc` | `{status, judul, tanggal, artikel, thumb, url}` |
| `/health` | — | `{status, uptime}` |

Endpoint lain membalas **503 text/plain** dengan pesan jelas (bukan menggantung ke host mati).

## Rantai Sticker (`lib/sticker.js`)

Tidak ada lagi pemanggilan host pihak ketiga. Ketersediaan alat dideteksi sekali saat modul dimuat (`spawnSync`), jadi `support.ffmpeg`/`convert`/`magick`/`gm` mencerminkan mesin yang sebenarnya.

Rantai `sticker()`:

1. `sticker4` — ffmpeg → webp 512x512 (hanya jika `ffmpeg` ada **dan** encoder webp tersedia).
2. `sticker2` — **ImageMagick/GraphicsMagick saja, tanpa ffmpeg**: `magick` → `gm convert` → `convert`, dengan `-background none -resize 512x512 -gravity center -extent 512x512 webp:-`. Bisa dari buffer maupun URL.

`sticker1` (canvas daring `nurutomo.herokuapp.com`) dan `sticker3` (`api.xteam.xyz/sticker/wm`) dibiarkan sebagai ekspor kompatibilitas tetapi **langsung melempar error** — tidak ada request jaringan. Kalau tidak ada ffmpeg dan tidak ada IM/GM, `sticker()` melempar error yang menyebut alat yang perlu dipasang.

Terverifikasi 2026-11-25 memakai ImageMagick 7.1.1 portabel tanpa ffmpeg: JPEG 300x150 dan PNG 200x400 (transparan) sama-sama menghasilkan WEBP `RIFF/WEBP` 512x512 srgba, baik lewat buffer, URL, maupun `sticker()`; berkas sementara di `tmp/` dibersihkan.

Status host lain: `meme-api.com` hidup; `some-random-api.com` 403 (Cloudflare, domain `.ml` sudah NXDOMAIN); `api.jikan.moe` v3 tidak dipakai lagi (perlu v4 + ubah bentuk data); `covid19.mathdro.id`, `islamic-api-indonesia`, `zekais-api`, `salism3api` mati/tidak dapat dihubungi.

Cara menambah pengganti: buat modul di `lib/api/routes/` yang mengekspor `{ name, path, createRouter }`, daftarkan di `lib/api/routes/index.js`, lalu uji dengan `curl` + `node test.js`. Tidak perlu menyentuh `server.js`.

## Struktur API (prinsip SOLID)

- **SRP**: tiap berkas punya satu alasan untuk berubah — data statis (`data/`), akses jaringan (`http.js`, `scrapers/`), bentuk respons HTTP (`routes/`), perakitan (`server.js`).
- **OCP**: menambah endpoint = tambah modul route + satu baris di registry; `server.js` tidak berubah.
- **LSP/ISP**: setiap modul route memenuhi kontrak yang sama (`name`, `path`, `createRouter()`), dan route hanya menerima dependensi yang dipakainya.
- **DIP**: route bergantung pada interface scraper (`../scrapers`), bukan pada `node-fetch`/`cheerio`; semua akses jaringan lewat `lib/api/http.js`.
- Error seragam: route melempar `ApiError`, satu error handler pusat memetakan status; handler async dibungkus `asyncHandler`.

## Review Setelah Commit 788c4d8 (2026-11-25)

Dibuang karena mati/tidak terpakai:

- `lib/scrapers.js` — facade lama, nol pemakai setelah `lib/api/scrapers/` ada. Dihapus.
- Ekspor `FEEDS` dari `scrapers/berita.js` dan `scrapers/index.js` — hanya dipakai internal `berita()`.
- Ekspor `USER_AGENT`/`TIMEOUT` dari `http.js` dan `port` dari `api/index.js` — tidak ada pemakai.
- Ekspor `pick`/`family100` dari `data/games.js` — internal saja (`question()`/`family()`).
- Selektor durasi spekulatif di `scrapers/resep.js` (`.single-recipe-meta, .recipe-meta, .single-recipe-time`) — selalu kosong; diganti `duration: ''` dengan komentar bahwa field-nya hanya untuk kontrak plugin.

Disatukan untuk menghapus duplikasi:

- `errors.js` menambah `requireParam(value, name)` — menggantikan pola `text(...)` + `if (!x) throw ApiError.badRequest` di 6 route.
- `errors.js` menambah `callUpstream(label, fn)` — menggantikan 7 blok `try/catch` yang semuanya mengubah error menjadi 502 dengan label yang sama.

Hasil: 13 berkas disentuh, 1 berkas dihapus, perilaku tidak berubah (17 kasus rute + 5 kasus plugin diuji ulang). `node test.js` lolos 361 file.

## Batasan / Catatan

- Verifikasi rutin: `npm test` (syntax check + `node --test tests/`) dan uji HTTP langsung ke `createApp()` tanpa membuka port. Bot juga sudah pernah login nyata lewat pairing code, lihat bagian "Uji Login Nyata".
- Baileys sudah pindah ke paket npm `baileys` 7.x; `lib/simple.js` kini hanya re-export `smsg` dan seluruh kode WhatsApp ada di `lib/wa/`, lihat bagian "Lapisan WhatsApp (v2.7.0, Baileys 7)".

## Audit Dependensi WhatsApp (2026-11-25)

### Catatan historis pemilihan paket WhatsApp

`package.json` dulu hanya punya satu pustaka WhatsApp: `"@adiwajshing/baileys": "github:melcanz/baileys"`. Tidak ada `whatsapp-web.js`, `venom-bot`, atau fork lain. Sejak migrasi ke `baileys` 7.x bagian ini hanya sejarah; `node_modules` sudah terpasang (674 paket, `package-lock.json` ada di repo).

Uji nyata (Node v26.13.1):

| Sumber | Versi | Hasil |
|---|---|---|
| `github:melcanz/baileys` | 3.5.3 | `npm install` berhasil (26 dtk, 182 paket, `prepare: tsc` membangun `lib/`), `require` ok, `WAConnection` fungsi |
| `@adiwajshing/baileys@3.5.3` (npm) | 3.5.3 | **Drop-in**: semua 17 ekspor yang dipakai `lib/simple.js` ada, `0.Base` resolve, `new WAConnection()` + `sendMessage` ok — tetapi paket **deprecated** sejak 2023 |
| `baileys` / `@whiskeysockets/baileys` | 7.0.0-rc14 | API baru (`makeWASocket`), **tidak kompatibel** dengan `lib/simple.js` 3.x |
| `@itsukichan/baileys` | 7.3.2 | idem, API baru |
| `whatsapp-web.js` | 1.34.8 | butuh Chromium/Puppeteer, API berbeda total |
| `venom-bot` | 5.3.0 | berbasis Puppeteer, API berbeda |

Kode terikat ke API 3.x: `lib/simple.js` mengimpor `lib/WAConnection/0.Base`, `DEFAULT_ORIGIN`, `MessageTypeProto`, `MediaPathMap`, `Mimetype`, `compressImage`, `getAudioDuration`; 43 file memakai `MessageType`/`WAMessageProto`/`newMessagesDB`.

Temuan tambahan: `lib/simple.js` me-`require('request')` padahal `request` tidak terdaftar di `package.json`. **Sudah diperbaiki** 2026-11-25 — lihat bagian "Perbaikan Dependensi yang Diterapkan".

## Perbaikan Dependensi yang Diterapkan (2026-11-25)

| Berkas | Perubahan |
|---|---|
| `package.json` | `@adiwajshing/baileys` → `"3.5.3"` (npm, bukan fork git; tidak perlu `tsc` saat install), `xmldom` → `@xmldom/xmldom ^0.9.12`, tambah `axios ^1.21.1`, `qs ^6.17.1`, `steno ^3.2.0` (dipakai `lib/scrape_joox.js`, `plugins/yta.js`, `lib/lowdb/adapters/TextFile.js`) |
| `lib/simple.js` | `download()`: `request().pipe()` → `got.stream()` + tunggu `finish` sungguhan, fallback `node-fetch`, berkas sementara dihapus di `finally`; impor `got` ganda dibuang |
| `plugins/artinama.js` | `request.get(cb)` → `await got(...).text()`, ditambah guard bila "arti:" tidak ada, nama di-`encodeURIComponent` |
| `lib/welcome.js` | `require('xmldom')` → `require('@xmldom/xmldom')` (API sama) |
| `lib/gdrive.js` | `EventEmitter` & `port` yang hilang ditambahkan, `googleapis` dimuat lazy dengan pesan jelas; `let` menggantung dihapus |
| `plugins/img2braille.js` | `require('img2braille')` diberi pesan jelas (paket itu butuh `canvas` native) |

`img2braille` **tidak** dimasukkan ke `package.json`: `img2braille@1.0.1` bergantung pada `canvas@^2.6.1` yang gagal dibangun (node-pre-gyp) dan menggagalkan seluruh `npm install`. Plugin memuatnya secara lazy, jadi bot tetap jalan tanpa paket itu.

`README.md` diperbarui: judul menandai fork Azaelve versi 2.6.0, URL clone/Deploy mengarah ke `Azaelve/wabot-aq`, bagian **Credit** menambahkan Azaelve sebagai pemelihara fork (kredit asli Nurutomo/Ariffb/Ftwrr tetap), dan bagian "Catatan fork ini (v2.6.0)" merangkum API lokal, scraper, perbaikan sticker/keamanan, dan perubahan dependensi.

Versi proyek dinaikkan `2.5.1` → **`2.6.0`** (perbaikan bug/keamanan + API lokal, scraper, dan penggantian dependensi). `plugins/gitclone.js` masih menyebut `v2.5.1` hanya di komentar contoh nama zip upstream — tidak perlu diubah.

Verifikasi setelah perubahan: `npm install` bersih (674 paket), `require()` berhasil untuk `lib/simple`, `lib/welcome`, `lib/gdrive`, `lib/scrape_joox`, `lib/localapi`, `lib/lowdb`, `plugins/artinama`, `plugins/img2braille`, `lib/sticker`; `plugins/artinama` diuji nyata dan mengembalikan arti nama dari primbon.com; `require('steno').Writer` menulis berkas; `lib/gdrive` melempar pesan yang jelas tanpa `googleapis`; `node test.js` lolos 327 file (jumlah saat itu; sekarang 362 setelah test.js dibuat rekursif).

## Pengganti Dependensi Usang (2026-11-25)

Dicek ke registry npm (versi terbaru + status deprecated) dan diuji `require()` nyata di Node v26.13.1.

**Wajib diganti (deprecated / tidak dirawat / tidak terdaftar):**

| Paket | Kondisi | Pengganti | Effort |
|---|---|---|---|
| `request` (dipakai `lib/simple.js:1098` sebagai stream, dan `plugins/artinama.js`) | deprecated resmi, tidak ada di `package.json` | `got.stream()` (got@11 sudah jadi dependensi) atau `axios`/`undici` | 2 file, kecil |
| `@adiwajshing/baileys` (fork melcanz) | deprecated, API 3.x | **Selesai**: paket `baileys` 7.x dipakai, kode WhatsApp dipindah ke `lib/wa/` | — |
| `xmldom@0.6.0` (`lib/welcome.js`) | tidak dirawat, ada CVE | `@xmldom/xmldom@0.9.12` — API sama (`DOMImplementation`, `XMLSerializer`), sudah diuji | 1 baris |

**Usang tapi masih CJS dan jalan — jangan asal naik mayor:** `node-fetch@2`, `got@11`, `chalk@4`, `lowdb@2`, `file-type@16`, `yargs@17`, `terminal-image@2`, `jsdom@16`. Versi terbarunya ESM-only (Node 26 bisa `require()` tapi hasilnya namespace, harus `.default`), jadi upgrade = ubah kode.

**Ada pengganti yang terverifikasi `require()`:** `colors`/`chalk` → `picocolors@1.1.1` (CJS); `human-readable` → `pretty-bytes@7` (ESM) atau `filesize` (CJS); `similarity` → `fastest-levenshtein@1.0.16` (CJS, `distance()` diuji); `url-regex` → `url-regex-safe@4.0.0` (CJS); `translate-google-api` → `google-translate-api-x@10.7.3` (CJS); `node-gtts` → `google-tts-api@2.0.2` (CJS); `g-i-s`/`google-it` → `googlethis@1.8.0` (CJS, hasil scraping rapuh); `qrcode-terminal` → `qrcode` (sudah ada) `toString({type:'terminal'})`; `syntax-error` → sudah digantikan `node --check` di `test.js`.

Aman naik mayor (masih CJS): `socket.io` 4.8.4, `cfonts` 3.3.1, `awesome-phonenumber` 7.8.0, `lodash` 4.18.1, `cheerio` 1.2.0, `nodemon` 3.1.14 (hanya dipakai skrip `npm start`). `express` 5.3.0 breaking tapi pemakaian di `server.js`/`lib/localapi.js` kecil.

Belum ada pengganti jelas: `brainly-scraper-v2` (scraper, cepat rusak bila Brainly berubah), `yt-search` (masih jalan, 2.13.1).

## Pihak Ketiga yang Masih Dibutuhkan

Bot **bisa dijalankan** tanpa layanan di bawah ini; yang mati hanya fitur terkait. Endpoint yang belum punya pengganti di `lib/localapi.js` membalas 503:

| Fitur (rute lama) | Yang diperlukan |
|---|---|
| `/videomaker/*`, `/textpro`, `/ephoto`, `/ttp`, `/attp`, `/quotemaker`, `/magernulis`, `/tahta` | Renderer lokal (ffmpeg/ImageMagick + font) **atau** layanan image-generation (Cloudinary, htmlcsstoimage, Bannerbear, APITemplate.io) |
| `/text2img` (salism3api, dipakai `glowing`/`hornycard`) | API image generation berbayar (mis. Workers AI, Stability) |
| `/dl/{igs,igstalk,ighighlight,fb,twitter,smule}`, `/download/*` | API downloader/ scraper (RapidAPI) atau `yt-dlp` dijalankan lokal |
| `/sticker/{stickerly,stickerline}`, `/api/telegram-sticker` | Telegram Bot API (`getStickerSet`) + scraping Stickerly |
| `/api/spotify`, `/game/tebaklagu`, `/api/kuis/tebakgambar` | Spotify Web API (client id/secret) atau preview iTunes; sumber gambar kuis |
| `/api/unsplash`, `/api/pinimg`, `/randomimage/*`, `/asupan/*` | Unsplash access key (gratis) / Pinterest / sumber acak |
| `/search/{grupwa,freefire}`, `/trendingtwitter` | Scraper atau API berkey (SerpAPI); sumber gratisnya tidak stabil |
| `/api/primbonjodoh` | Kalkulator primbon memakai form + JS di browser; tidak ada endpoint hasil. Perlu hitung weton sendiri atau Puppeteer |
| `/news/{detik,kompas,liputan6,tribun,jalantikus}` | Feed RSS-nya tidak bisa diakses dari server ini; yang hidup: `cnn`, `antara`, `republika`, `cnbc` (sudah dipasang) |
| `lib/gdrive.js` | Paket `googleapis` + OAuth Google (credentials.json/token.json) |
| `plugins/img2braille.js` | Paket `img2braille` + `canvas` native |

Catatan: `lib/scrape_joox.js` masih memakai cookie JOOX yang tidak valid.

## Scraper yang Sudah Dibuat (2026-11-25)

`lib/api/scrapers/` berisi empat scraper tanpa API key, dipanggil oleh modul route: `kbbi(kata)`, `kodepos(q)`, `resep(q)`, `berita(sumber)`. Semua memakai helper `lib/api/http.js` (node-fetch + cheerio, User-Agent browser, timeout 25 dtk) dan melempar pesan berbahasa Indonesia.

Situs yang dipakai: `kbbi.web.id/{kata}` (definisi di `#d1`, judul dari `<title>`), `carikodepos.id/api/postal-codes` (JSON, limit 10, diurutkan berdasarkan relevansi), `resepkoki.id` (cari `?s=` lalu halaman `.ingredients-table` + `.recipe-steps-table`), RSS berita (`item` pertama).

`plugins/news.js` sekarang menerima `cnn|antara|republika|cnbc` di samping nama lama; nama lama akan dibalas pesan jelas dari API lokal.

Diuji end-to-end lewat plugin (bukan hanya curl): `kbbi buku`, `kodepos Lamongan`, `masak nasi goreng`, `cnn`, dan `detik` (gagal dengan pesan jelas). `node test.js` lolos 328 file (saat itu); setelah `test.js` dibuat rekursif menjadi 362 file dan ikut memeriksa `lib/api/**`.
- `database.json` dan `session.data.json` dibuat saat runtime, tidak ada di repo.

## Lapisan WhatsApp (v2.7.0, Baileys 7)

`@adiwajshing/baileys` 3.5.3 sudah mati (404); penggantinya paket npm `baileys` 7.x.
Semua kode WhatsApp ada di `lib/wa/` dan tidak ada plugin yang boleh mengimpor `baileys` langsung:

- `message-type.js` — shim `MessageType`/`Presence`/`GroupSettingChange`/`WA_MESSAGE_STUB_TYPES`/`newMessagesDB`/`WAMessageProto` (nilai lama dipertahankan; impor lama sudah dialihkan ke sini).
- `content.js` — `buildContent(type, content, options)` murni: MessageType lama → konten Baileys 7.
- `normalize.js` — `normalizePhone`, `unwrapMessage`, `extractText`, `toLegacyMessage`, `smsg` (murni, diuji).
- `auth.js` — `useMultiFileAuthState` ke folder `wa-auth/` (bukan `session.data.json`).
- `client.js` — `makeWASocket` + `requestPairingCode`; logger pino dan socket injectable.
- `legacy.js` — `LegacyClient`: `sendMessage`/`sendFile`/`reply`/`sendButton`/`send2Button`/`groupMetadata`/`getProfilePicture`/`chatRead`/`relayWAMessage`/`downloadMedia`/`updateMediaMessage`.
- `chats.js` — `ChatStore extends Map`: `all()` dan `get()` yang selalu memberi `{ jid, metadata, presences, read_only }`, pengganti `ChatManager` Baileys 3.x yang dipakai plugin (`speed`, `grouplist`, `broadcast`, `leavegc`, `scan`, `online`).
- `lifecycle.js` — `detachListeners(emitter, entries)` (mengabaikan listener `undefined`) dan `reconnectDelay(attempt)` (5→10→20→…→60 dtk, maksimum 60 dtk).
- `index.js` — `connect()`; memetakan event baru (`messages.upsert`, `group-participants.update`, `messages.update`, `call`, `connection.update`) ke event lama (`chat-update`, `message-delete`, `group-participants-update`, `CB:action,,call`, `close`).

`lib/simple.js` sekarang hanya re-export `smsg`. Jalankan: `node . --pairing 628xxxxxxxxxx` (kode 8 karakter, juga ditulis ke `pairing-code.txt`), atau `node .` untuk QR. Tes: `npm test` = `node test.js` + `node --test tests/`.

## Peran, Cooldown, dan EXIF Stiker (fitur JH-Zapo, 2026-11-25)

Tiga fitur yang belum ada di wabot-aq, ditulis sebagai modul murni yang dapat diuji:

- `lib/permission.js` — `normalizeJid`, `toJidSet`, `resolveRoles`, `checkAccess`. Dua lapis peran: **owner** (`global.owner`, nomor bot, dan `fromMe`) serta **staff** (`global.staff` atau `user.staff` di database); staff mencakup mods. `handler.js` menghitung `roles` sekali per pesan, meneruskannya ke `plugin.before`/`extra` sebagai `isStaff` dan `roles`, lalu memakai `checkAccess()` untuk flag `rowner`/`owner`/`staff`/`mods`/`premium`. Pesan gagal memakai `global.dfail` (kunci baru: `staff`).
- `lib/cooldown.js` — `createCooldown({ now })` (`hit`/`reset`/`clear`) dan `createSpamGuard({ limit, windowMs, now })`. Plugin dapat memasang `handler.cooldown = <ms>` untuk cooldown per pengirim; `plugins/_antispam.js` memakai spam guard 10 pesan / 10 detik, menggantikan versi lama yang memanggil `m.messageTimestamp.toNumber()` (selalu error di Baileys 7 karena timestamp sudah berupa angka).
- `lib/sticker-exif.js` — `buildMeta`, `buildExif`, `parseExif` (murni) serta `addExif`, `readExif` (node-webpmux). `lib/sticker.js` mendelegasikan `addExif` ke modul ini agar hanya ada satu implementasi, dan `plugins/getexif.js` memakai `readExif` dengan pesan error yang jelas.

Tes: `tests/permission.test.js`, `tests/cooldown.test.js`, `tests/sticker-exif.test.js` (termasuk WebP sintetis untuk membuktikan `addExif`/`readExif`). Total `npm test` saat ini **63 tes lolos**.

## Stiker Audio (2026-11-25)

`lib/sticker-audio.js` menangani kasus "balas voice note dengan `.sticker`": bot mengirim **stiker penanda** (dari `src/sticker-audio.jpg`) lalu **audio aslinya**. Modulnya murni supaya bisa diuji tanpa WhatsApp:

- `VOICE_MIME` (`audio/ogg; codecs=opus`) dan `AUDIO_EXTENSIONS` (mimetype → ekstensi).
- `isAudioMedia(media)` — true untuk `mimetype` audio/\*, `mtype: 'audioMessage'`, atau `ptt` tanpa mimetype.
- `audioExtension(mimetype)` — default `ogg`.
- `describeAudio(media)` — `{ mimetype, ptt, seconds, filename }`; PTT selalu memakai `VOICE_MIME` dan nama `voice.ogg`, audio biasa mempertahankan mimetype asal.
- `planStickerAudio({ sticker, audio, media })` — urutan kirim `[{ kind: 'sticker' }, { kind: 'audio', options }]`, menolak buffer kosong.

`plugins/sticker.js` memakai modul itu di cabang audio sebelum cabang gambar/video/URL, jadi `.sticker` pada VN tidak lagi gagal dengan "Conversion failed". Nama paket/pembuat stiker tetap dari konfigurasi lama: `global.packname`/`global.author` yang dibaca `config.js` dari `lib/exif.json` (`spackname`/`sauthor`); tidak ada berkas konfigurasi `.saudio` di repo ini. Tes: `tests/sticker-audio.test.js`.

## Pengaturan per Grup (2026-11-25)

`lib/group-settings.js` adalah satu-satunya pemilik bentuk pengaturan per grup. Data disimpan di `global.db.data.chats[jid].settings`:

```js
{ features: { antilink: false }, prefix: 'multi', language: 'id' }
```

- API modul: `normalizeLanguage`, `normalizePrefix`, `toBoolean`, `createSettings` (idempoten, mengisi bawaan dan membuang isian rusak), `updateSettings` (mengembalikan `{ settings, changed, errors }`; `changed` boolean, `errors` berisi `{ field, value }`; `feature` tanpa `enabled` membalik saklar), `isFeatureEnabled`, `resolvePrefix`, `resolveLanguage`, `translate`, `failMessage`.
- `FEATURES` hanya memuat fitur yang benar-benar dipakai (`handler.feature`) beserta label `id`/`en`: `antilink`, `antisticker`, `antispam`, `antivirus`, `antitroli`, `simi`.
- `handler.js` menormalkan dan menyimpan `chat.settings` sekali per pesan (objek yang sama dipakai sebagai `chatSettings`). Prefix grup dipakai saat mencocokkan perintah (`resolvePrefix(chatSettings, conn.prefix || global.prefix)`, `none` menjadi `/(?!)/`), dan plugin yang punya `handler.feature` dilewati bila grup mematikan fitur itu (`_antilink`, `_antisticker`, `_antispam`, `_antivirus`, `_antitroli`, `_simi`). Flag lama seperti `chat.antiLink` tetap mengatur perilaku di dalam modul, jadi keduanya tidak saling menimpa.
- Bahasa dipakai `global.dfail` lewat `failMessage(type, lang)`, jadi pesan penolakan ikut bahasa grup (`id`/`en`). Daftar fitur yang boleh diubah ada di `FEATURES`.
- Perintahnya `plugins/grup-setting.js` (`.grup`, staff/owner, hanya di grup): `.grup` untuk melihat, lalu `prefix <karakter|none|multi>`, `bahasa <id|en>`, `fitur <nama> [on|off]`, dan `reset`.
- `plugins/_buttonResponse.js` juga memakai prefix grup agar tombol mengikuti perintah teks.

Tes: `tests/group-settings.test.js`. Total suite sekarang **81 tes lolos** (Node v24 di VM ini menjalankan `node --test tests/*.test.js`; `node --test tests/` gagal mengenali direktori pada versi tersebut — bukan karena kode).

## Uji Login Nyata (2026-11-25)

Pairing code dijalankan di VM dengan nomor `628xxxxxxxxxx` dan **berhasil**: `wa-auth/creds.json` menjadi `registered: true`, `me: 628xxxxxxxxxx:3@s.whatsapp.net`, dan bot menyambung sebagai `628xxxxxxxxxx@s.whatsapp.net`. Kode yang dipakai saat uji: `XXXXXXXX` (kode pairing asli sudah tidak berlaku dan tidak disimpan di sini).

Tiga bug yang menghalangi login berfungsi ditemukan saat uji itu dan sudah diperbaiki:

1. **Reconnect mematikan handler** — `main.js` memanggil `conn.off(event, conn.handler)` pada socket baru hasil reconnect, padahal handler-nya belum ada, sehingga muncul `ERR_INVALID_ARG_TYPE` dan handler tidak pernah terpasang lagi. Diperbaiki dengan `lib/wa/lifecycle.js` (`detachListeners`) plus pemasangan listener `error`/`close` per socket di `startConnection()` dan reconnect berjeda eksponensial dengan satu jadwal aktif.
2. **Pesan pertama crash** — `handler.js` menulis default `settings` ke `global.db.data.settings[...]` tetapi variabel `setting` tetap `undefined`, jadi `setting.nyimak` melempar `TypeError`; blok `finally` lalu menutupinya dengan error kedua di `setting.autoread`. Sekarang objek default juga ditugaskan ke `setting` dan blok `finally` dijaga (`if (setting && setting.autoread)`).
3. **`conn.chats.all is not a function`** — plugin lama memakai `ChatManager` Baileys 3.x. Ditambahkan `lib/wa/chats.js` (`ChatStore`) dan `LegacyClient` memakainya.

Verifikasi: kirim `.ping` ke chat bot sendiri → perintah dijalankan dan dibalas, `grep -c TypeError bot-run.log` = 0, `npm test` lolos **39 tes** (termasuk `tests/wa-chats.test.js` dan `tests/wa-lifecycle.test.js`).

## Lanjutan 2026-11-26 — Klien Jaky dan Batas Stiker Audio

### `lib/api/jaky.js` + `lib/api/routes/jaky.js`

Klien tipis untuk `https://api.jaky.dev` (api key dibaca dari env `Zennith`, fallback `ZENNITH`, dikirim sebagai header `x-jaky-key`, timeout 25 dtk). Bagian murni/injectable supaya bisa diuji tanpa jaringan: `apiKey`, `isConfigured`, `buildUrl`, `unwrap`, `request` (menerima `fetchJSON` dan `env` palsu), `requestResult`. Envelope `{ status, code, latency, result }` dibongkar `unwrap`; `status: false` → `Error(msg)`.

Route-nya didaftarkan **paling akhir** di `lib/api/routes/index.js` dengan `path: '/'`, jadi router ini hanya menangkap path yang belum ditangani route lokal lain (tiktok, ig, soundcloud, kbbi, kodepos, resep, news). Dua kelompok endpoint:

- **Alias legacy** — bentuk respons dinormalisasi agar plugin lama tetap cocok: `/dl/twitter`, `/dl/fb`, `/api/spotify`, `/dl/spotify`, `/dl/ig`, `/dl/instagram`, stalker IG, dan seterusnya.
- **Passthrough** — AI (`/ai/removebg`, `/ai/upscale`, `/ai/text2image`), tools (`/tools/qr`, `/tools/shorturl`), canvas (`/canvas/brat`, `/canvas/quote`), internet (`/internet/news|cuaca|gempa`), wildcard `islami`/`lyrics`/`stalker`/`anime`, download tambahan (`threads`, `youtube`, `play`, `pinterest`, `capcut`, `mediafire`, `mega`, `krakenfiles`), pencarian (`/search/youtube`, `/search/kbbi`), plus jaring umum `/jaky/*` → `/v1/*`.

Middleware di router itu memeriksa key sekali; tanpa key **semua** path membalas 503 berisi pesan cara menyetelnya (termasuk path tak dikenal, karena middleware berjalan sebelum fallback 503 server).

### Batas audio stiker

`lib/sticker-audio.js` menambah `DEFAULT_MAX_SECONDS` (10 detik), `DEFAULT_MAX_BYTES` (30 MiB), `createAudioConfig(overrides)` (nilai bukan angka/negatif jatuh ke default, `0` berarti tanpa batas), `checkDuration(seconds, maxSeconds)`, dan `checkSize(bytes, maxBytes)` — semuanya murni. `plugins/sticker.js` kini memakainya di cabang voice note: durasi diperiksa sebelum unduh, ukuran setelah unduh, dan batasnya bisa diubah lewat env `STICKER_AUDIO_MAX_SECONDS` / `STICKER_AUDIO_MAX_BYTES`. Tes: `tests/sticker-audio.test.js`.

### Verifikasi sesi 2026-11-26

- `npm test` lolos **120 tes**; `node test.js` lolos syntax check seluruh berkas JS.
- Uji HTTP langsung ke `createApp()` pada port 3999 (tanpa membuka port lewat `lib/api/index.js`): tanpa key `/health` → 200, lalu `/tools/qr?text=x`, `/dl/twitter?url=x`, dan path tak dikenal → 503 "Secret Zennith belum diset"; dengan key dummy `/tools/qr` → 400 "Parameter text wajib diisi" dan path tak dikenal → 503 fallback "belum punya penyedia pengganti". Jadi urutan registry tidak menelan `/health`.

### Belum dikerjakan (setelah 2026-11-26)

- 83 pemanggilan `global.API(...)` di 79 berkas `plugins/` masih menunjuk ke host mati. Alias Jaky baru menutup sebagian jalur download/stalker; yang belum punya passthrough, mis. `/videomaker/*`, `/attp`, `/ephoto`, `/ttp`, `/textpro`, `/asupan/*`.
- Key `Zennith` belum diset, jadi seluruh rute Jaky masih 503 sampai owner mengisinya.
- Paket deprecated di `package.json` (`colors`, `human-readable`, `similarity`, `url-regex`, `translate-google-api`, `node-gtts`, `g-i-s`, `google-it`, `qrcode-terminal`, `syntax-error`) belum diganti, padahal penggantinya sudah terverifikasi di bagian "Pengganti Dependensi Usang".

## Richbot Adaptasi Bertahap (2026-11-28)

- Richbot ESM plugin berbentuk `{ config, handler }` kini dapat dinormalisasi oleh `lib/plugin-compat.js` menjadi handler WABot: command/alias, kategori, usage, owner/premium/group/admin/register flags, serta konteks dasar `text`, `body`, `prefix`, `args`, dan `sock`.
- `lib/plugin-loader.js` menerima replacement handler dari callback `onPlugin`; `false` tetap berarti skip, `true`/`undefined` mempertahankan plugin asli. Jangan mengubah perilaku callback lama.
- Batch awal yang diadaptasi: 10 plugin mandiri Richbot di `plugins-foreign/richbot-fun/` (`akankah`, `bagaimana`, `berapa`, `bisakah`, `coba`, `dimana`, `haruskah`, `kapan`, `mengapa`, `rate`). Plugin `apakah` ditahan karena command sudah dimiliki `plugins/random/apakah.js`.
- Adaptasi ini sengaja **tidak** menyediakan Richbot database/engine/helper internal. Plugin yang mengimpor `src/`, memerlukan layanan eksternal, API key/credential, atau side effect sensitif harus ditinjau dan diadaptasi terpisah. Fitur ber-API-key berstatus HOLD sampai pengguna menyediakan/menyetujui konfigurasi.
- Verifikasi batch: 10/10 handler berhasil dipanggil dengan fake message (tanpa WhatsApp); `node --test tests/*.test.js` lulus 182/182. Tidak ada deployment atau aksi live WhatsApp.

## Richbot Adaptasi Lanjutan (2026-11-28)

- Adaptasi tambahan: 2 plugin fun (`mimpi`, `soulmatch`); 79 plugin radar `cek` menggunakan engine lokal yang diadaptasi (tanpa animasi delay, tetap menghasilkan teks); 1 plugin group `poll`; 1 menu `rpact`; 1 generator dokumen lokal `docgen.js` (kwitansi/invoice/surat izin/surat lamaran/CV).
- Total plugin Richbot yang berhasil dimuat pada bridge saat ini: 88; satu `cekalay` dilewati karena alias `alay` bentrok dengan `case.js` WABot. Infrastruktur `cek-engine.js` bukan handler dan dilewati normal.
- Tidak diport: fitur yang mengirim pesan anonim/menyentuh state lintas pengguna, perubahan admin/grup/owner, upload media ke hosting pihak ketiga, OCR/TTS/AI pihak ketiga, fitur ber-API-key/credential, serta plugin dengan konten seksual/identitas/serangan personal yang perlu review. Daftar dan alasan hold dicatat dalam audit Notion.
- Smoke invocation: 79 cek-engine handlers lulus, 9 standalone cek handlers lulus, 10 fun handlers lulus, dan 3 plugin tambahan lulus. Test suite penuh WABot lulus 182/182; pemeriksaan sintaks file adaptasi dan `git diff --check` juga lulus.

## Richbot Adaptasi Batch 3 (2026-11-28)

- Tambahan lokal tanpa API key: `text2biner`, `biner2text`, `cekjodoh`, `ceksifat` di folder `plugins-foreign/richbot-tools-local/` dan `plugins-foreign/richbot-cek-extra/`.
- `base64` Richbot ditahan karena command sudah ada di WABot; pakai plugin lokal WABot yang sudah tersedia. Duplikat `cekjodoh`/`ceksifat` di subtree mirror dibersihkan agar tidak ada dua sumber handler.
- Smoke test 4 plugin baru lulus. Full suite WABot tetap 182/182; sintaks file adaptasi dan `git diff --check` lulus.
- Hold lanjutan: kalkulator Richbot menggunakan `Function` untuk evaluasi ekspresi (tidak port); `sulap` melakukan kick member (tidak port); fitur berat/tinggi/umur/estimasi sisa umur dan konten seksual/targeting ditahan; `ringkas`, OCR, TTS, upload/URL hosting dan layanan eksternal perlu review endpoint/key/privasi; QR perlu dependency `qrcode` dan ditinjau terpisah.


## Richbot Audit Batch 4 — Pemetaan Tebak/Game dan Tools (2026-11-28)

Batch ini merupakan audit kompatibilitas dan pemetaan ke fitur WABot yang sudah ada; tidak menambah handler baru karena fitur yang diperiksa sudah tersedia di WABot atau bergantung pada runtime/state Richbot yang belum boleh disalin.

### Tebak: sudah tercakup WABot, jangan daftarkan duplikat

- Richbot `plugins/tebak/asahotak.js` → WABot `plugins/tebak/asahotak.js`.
- `caklontong.js` → `plugins/tebak/caklontong.js`.
- `family100.js` → `plugins/tebak/family100.js`.
- `siapakahaku.js` → `plugins/tebak/siapakahaku.js`.
- `susunkata.js` → `plugins/tebak/tebakkata.js` (perbedaan nama command/alias perlu dipertahankan sebagai keputusan kompatibilitas, bukan menyalin file).
- `tebakbendera.js`, `tebakemoji.js`, `tebakkalimat.js`, `tebakkata.js`, `tebakkimia.js`, `tebaklirik.js`, `tebaktebakan.js`, `tekateki.js` memiliki padanan atau bank permainan terkait di WABot `plugins/tebak/` (termasuk `tebaklagu.js`, `tebakgambar.js` pada WABot yang tidak identik dengan Richbot).
- Richbot `hint.js` dan `nyerah.js` punya padanan pola `*_hint.js`/`*_answer.js` pada WABot. Gunakan state permainan WABot; jangan menjalankan dua engine sesi sekaligus.
- Sumber Richbot memakai `src/lib/features/elysia-tebak.js` dan sesi bersama. Tidak disalin karena WABot sudah memiliki handler/state tersendiri. Sebelum mengklaim kesetaraan 1:1, masih perlu uji perilaku command/alias dan format bank masing-masing.

### Game: ditahan dari port langsung

- Richbot `plugins/game/blackjack.js` dan `slot.js` memanggil `getDatabase()`, `db.getUser/setUser`, `db.updateKoin`, `db.updateExp`; ini mengubah saldo/XP. Tidak diport karena perlu pemetaan ekonomi, transaksi atomik, batas taruhan, dan otorisasi yang cocok dengan DB WABot.
- `suit.js` juga memodifikasi koin/XP; ditahan dengan alasan yang sama.
- `bomb.js`, `hangman.js`, `mathquiz.js`, `tebakangka.js`, `tictactoe.js`, `stopgame.js` menggunakan sesi aktif bersama `src/lib/features/elysia-game.js`, timer, dan pengiriman pesan socket langsung. Tidak disalin melalui bridge generik; perlu desain lifecycle/state khusus WABot dan uji multi-chat/timeout agar sesi tidak bocor atau saling menimpa.
- Tidak ada game Richbot yang dijalankan atau diuji pada WhatsApp live.

### Tools: hasil pemeriksaan

- `plugins/tools/readmore.js` sudah memiliki padanan WABot `plugins/tools/readmore.js`; tidak ditambahkan ulang.
- `plugins/tools/qrcode.js` sudah memiliki padanan WABot `plugins/tools/qrcode.js`; tidak ditambahkan ulang. Richbot memakai URL QuickChart eksternal, jadi penggunaan layanan eksternal tetap perlu kebijakan endpoint/privasi tersendiri.
- `plugins/tools/base64.js` telah dicatat pada Batch 3 sebagai bentrok dengan WABot `plugins/tools/base64.js`.
- `plugins/tools/faktaunik.js` adalah kumpulan fakta statis, tetapi tidak dipindahkan pada batch ini: beberapa klaim dalam bank sumber bersifat meragukan/tidak bersumber (mis. madu “tidak pernah basi”, semut “tidak pernah tidur”, air panas membeku lebih cepat). Jangan mengimpor teks faktual tanpa verifikasi; bila diadaptasi nanti, tulis ulang dan verifikasi klaim, bukan salin mentah.
- `plugins/tools/tes.js` hanya membalas status aktif bot; tidak diport karena bukan kapabilitas pengguna yang substantif dan berpotensi menambah command diagnostik duplikat.
- Tools lain di kategori `convert`/`tools` yang ditemukan memakai bridge `ElysiaRuntime`, dependensi native (Sharp/FFmpeg/archiver), unduhan/upload media, API eksternal, endpoint pihak ketiga, atau operasi file/jaringan. Tidak dianggap aman hanya karena tidak meminta API key; masing-masing perlu tinjauan dependensi, privasi, batas ukuran/durasi, dan keamanan input sebelum adaptasi.

### Status verifikasi batch 4

- Tidak ada source/runtime WABot yang diubah pada batch audit ini; karenanya tidak ada tes baru yang diklaim.
- Inventaris di atas bersifat pemetaan awal berdasarkan file dan dependensi yang diperiksa, bukan klaim bahwa seluruh 1.276 plugin Richbot telah ditinjau baris demi baris.
- Batas tetap berlaku: jangan deploy, jangan melakukan aksi WhatsApp live, jangan mengisi credential/API key, dan jangan mengubah/mereset perubahan WABot yang sudah ada.


## Richbot Adaptasi Batch 5 — Roleplay teks + pemetaan RPG (2026-11-28)

### Adaptasi roleplay yang ditambahkan

Tiga handler dibuat di `plugins-foreign/richbot-roleplay/`:

- `blush.js` berasal dari Richbot `plugins/roleplay/blush.js`. Mempertahankan command `blush`, alias `malu`, cooldown 4, serta teks aksi blush. Target diambil dari mention pertama atau pesan yang direply; tanpa target, aksi self-roleplay. Penyebutan JID diteruskan sebagai `mentions`.
- `dance.js` berasal dari `plugins/roleplay/dance.js`. Mempertahankan command `dance`, alias `joget`, cooldown 4, dan cabang teks target/self. Target dari mention/reply, mentions diteruskan.
- `bonk.js` berasal dari `plugins/roleplay/bonk.js`. Mempertahankan command `bonk`, alias `getok`, cooldown 4, teks aksi target atau self. Target dari mention/reply, mentions diteruskan.

### Perbedaan sengaja dari Richbot

- Adaptasi ini berbasis teks saja. Tidak memanggil `executeRpAction` atau `elysia-roleplay.js`, tidak mengirim GIF/animasi, dan tidak mengubah affection, counter, mood, atau profil RP. Dengan demikian tidak mengklaim kompatibilitas fitur/state penuh.
- Hanya tiga aksi dipilih. `bite`, `kiss`, `cuddle`, `hug`, `pat`, `poke`, `slap` tidak ditambahkan dalam batch ini; beberapa sudah ada di WABot atau perlu review perilaku target/consent serta duplikasi.
- `rpmood` dan `rpprofile` tetap tidak dipindahkan karena bergantung pada penyimpanan state `getRpStats/saveRpStats/getRpTitle/resolveRpTarget` Richbot. `rpact` yang telah ada sebelumnya hanya menu, bukan implementasi engine profil.

### Pemetaan awal RPG

- Richbot `plugins/rpg/` merupakan subsistem ekonomi/RPG besar (bank, inventory, farm/fish, craft, duel, arena, quest, guild/clan, crypto, dan lainnya) dengan dependensi pada `getDatabase()`/user/item/XP/koin serta state bersama. WABot memiliki RPG sendiri (`plugins/rpg/`), tetapi skema dan balance tidak boleh dianggap kompatibel.
- Tidak ada modul RPG yang dipindahkan pada batch ini. Sebelum port, tiap kandidat harus diperiksa terhadap skema user/item, transaksi saldo, cooldown, batas exploit, ownership/permission, dan handler sesi. Fitur crypto-alert/buy/sell/portfolio/watchlist khususnya tidak boleh dianggap bagian RPG lokal dan tetap memerlukan API/provider, credential, serta review finansial.
- Kandidat RPG yang mengubah saldo/XP/item, menjalankan duel/arena/raid, atau menggunakan state lintas pesan tetap HOLD sampai tersedia desain dan tes isolasi/atomisitas WABot.

### Verifikasi batch 5

- Smoke test dengan fake message lulus untuk ketiga handler; validasi mention target dan metadata command.
- `node --test tests/*.test.js`: 182/182 lulus.
- `node --check` ketiga file dan `git diff --check` lulus.
- Tidak ada aksi WhatsApp live, deployment, API key, atau credential. Perubahan hanya pada folder `plugins-foreign/richbot-roleplay/` dan dokumentasi ini.


## Kebijakan Adaptasi Repository Eksternal

Kebijakan wajib untuk setiap repository GitHub yang diminta pengguna agar diadaptasikan ke WABot: `ADAPTATION_POLICY.md`. Audit sebelum setiap perubahan, jangan berhenti karena biaya token, tuntaskan inventaris sampai semua item punya status final, dokumentasikan manfaat/risiko, setiap endpoint lokal/pihak ketiga, detail tiap plugin/fitur, serta hasil verifikasi. Buat laporan MD terpisah per repository dan tautkan dari sini. Jangan mengklaim selesai jika masih ada HOLD atau pekerjaan yang belum diverifikasi.
