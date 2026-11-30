# Tema Higanbana — Dokumentasi Visual Bot

Tema visual pusat wabot-aq. Satu tema untuk menu dan output plugin, supaya
tampilan bot menyatu di semua perintah.

## Estetika

Gelap merah/hitam, anime gaya **Tokyo Ghoul** — higanbana (bunga lili
laba-laba merah), mata ghoul merah, darah. Kotak teks digambar dengan
karakter garis (`╭─「 」`, `│`, `╰────`), judul dibungkus emoji 🥀.

## Palet emoji

| Emoji | Nama | Dipakai untuk |
|-------|------|---------------|
| 🥀 | higanbana | Penanda utama tema — header kotak & brand footer |
| 🌹 | mawar | Aksen merah |
| 🩸 | darah | Aksen merah / peringatan |
| 🔴 | merah | Aksen / penanda |
| ⚫ | hitam | Aksen / penanda |
| 👁️ | mata ghoul | Identitas bot (mis. judul `👁️ MENU`) |
| 🌑 | bulan | Aksen gelap |
| 🖤 | hati hitam | Aksen gelap |
| ✨ | kilau | Aksen |

Ikon status (dipakai juga oleh sistem debug per-plugin, jadi jangan diubah
sembarangan):

| Status | Ikon | Label |
|--------|------|-------|
| `work` | ✅ | Bekerja |
| `fix` | 🔧 | Perlu diperbaiki |
| `maintenance` | ⚠️ | Perlu maintenance |
| `error` | ❌ | Error |
| `loading` | ⏳ | Proses |
| `info` | ℹ️ | Info |
| `ok` | ✅ | OK |

## Prinsip

1. **Interaktif** — output mengajak pengguna bertindak (contoh perintah,
   langkah berikutnya), bukan sekadar info.
2. **Mudah dibaca** — satu kotak, satu topik; baris pendek; seksi dipisah
   `divider()` / `section()`.
3. **Colorful** — emoji palet dipakai konsisten, bukan acak.
4. **Privasi di atas tampilan** — modul tema TIDAK pernah menyentuh nomor,
   JID, IP, atau secret. Tema hanya memformat teks yang diberikan pemanggil.
   Masking nomor/JID tetap urusan plugin, bukan tema.

## File

| File | Isi |
|------|-----|
| `lib/theme.js` | Modul tema pusat (CommonJS, tanpa dependensi). Semua plugin me-require file ini. |
| `docs/THEME.md` | Dokumen ini. |
| `plugins/menu.js` | Menu utama bertema + banner gambar (lihat bawah). |
| `~/workspace/bot-design/` | Gambar desain tema (di luar repo, bukan di VPS). |

## API `lib/theme.js`

Semua fungsi adalah *pure function* tanpa efek samping, dan aman dipanggil
dengan input kosong/`undefined` (tidak throw — menghasilkan string kosong /
fallback). `THEME` diekspor apa adanya (nama, versi, palet emoji, ikon &
label status).

### Struktur kotak

| Fungsi | Contoh pakai | Hasil |
|--------|--------------|-------|
| `header(title)` | `theme.header('MENU')` | `╭─「 🥀 MENU 」` |
| `footer()` | `theme.footer()` | `╰────` |
| `divider()` | `theme.divider()` | `┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄` |
| `line(text)` | `theme.line('Uptime : 2 jam')` | `│ Uptime : 2 jam` |
| `bullet(text)` | `theme.bullet('.menu tools')` | `│  ◦ .menu tools` |
| `section(title)` | `theme.section('STATUS')` | `┌  ◦ *STATUS*` |
| `box(title, lines)` | `theme.box('Judul', ['baris 1', 'baris 2'])` | Kotak lengkap: header + baris + footer |
| `boxList(title, items)` | `theme.boxList('Daftar', ['a', 'b'])` | Kotak lengkap dengan baris bullet |
| `brandFooter()` | `theme.brandFooter()` | `🥀 *wabot-aq*` |

`box()` juga menerima satu string saja sebagai `lines`:
`theme.box('Judul', 'satu baris saja')`.

### Status & pesan singkat

| Fungsi | Contoh pakai | Hasil |
|--------|--------------|-------|
| `statusLine(status, label?)` | `theme.statusLine('work', 'speed')` | `✅ *Bekerja* — speed` |
| `statusIcon(status)` | `theme.statusIcon('fix')` | `🔧` |
| `statusLabel(status)` | `theme.statusLabel('fix')` | `Perlu diperbaiki` |
| `success(text)` | `theme.success('Berhasil!')` | `✅ Berhasil!` |
| `error(text)` | `theme.error('Gagal dimuat')` | `❌ Gagal dimuat` |
| `info(text)` | `theme.info('Catatan: ...')` | `ℹ️ Catatan: ...` |
| `loading(text)` | `theme.loading('Testing speed...')` | `⏳ Testing speed...` |

Status yang tidak dikenal jatuh ke `info` (`ℹ️ Info`) — tidak throw.
`statusLine()` tanpa `label` menghasilkan ikon + label saja, mis.
`theme.statusLine('error')` → `❌ *Error*`.

## Cara menerapkan tema ke sebuah plugin

1. Require modul tema di atas file. Perhatikan jumlah `../` — dihitung dari
   posisi file plugin terhadap `lib/`:
   - Plugin langsung di `plugins/` (mis. `menu.js`): `require('../lib/theme')`
   - Plugin di subfolder `plugins/*/` (mis. `plugins/tools/speed.js`):
     `require('../../lib/theme')`
   - File ESM (mis. `plugins-foreign/...`): muat via `createRequire` dulu,
     lalu `require('../../lib/theme')` seperti biasa.
2. Bungkus balasan dengan `theme.box()` / `theme.boxList()`, atau susun
   manual dengan `header()` + `line()`/`bullet()`/`section()` + `footer()`.
3. Tutup pesan bertema dengan `theme.brandFooter()`.
4. Untuk error ke pengguna, pakai `theme.error(...)`; untuk proses yang
   makan waktu, kirim dulu `theme.loading(...)`.

Contoh sebelum/sesudah (ringkas):

```js
// SEBELUM — teks polos
m.reply(`*SPEED*\nMerespon dalam ${speed} ms`)

// SESUDAH — bertema higanbana
await m.reply(theme.loading('Testing speed...'))
m.reply([
  theme.header('SPEED'),
  theme.line(`Merespon dalam ${speed} millidetik`),
  theme.divider(),
  theme.section('Status'),
  theme.bullet(`*${groups.length}* Group Chats`),
  theme.footer(),
  theme.brandFooter(),
].join('\n'))
```

Aturan perubahan API: jangan ubah `lib/theme.js` tanpa memperbarui dokumen
ini + tesnya (`tests/theme.test.js`, `tests/menu-theme.test.js`,
`tests/core-plugins-theme.test.js`, total 30 tes — jalankan
`node --test tests/theme.test.js tests/menu-theme.test.js tests/core-plugins-theme.test.js`
dari folder kerja tema).

## Plugin yang sudah bertema

| Plugin | Perintah | Pemakaian tema |
|--------|----------|----------------|
| `plugins/menu.js` | `.menu`, `.help`, `?` | Indeks + menu kategori penuh (`header`, `section`, `bullet`, `footer`, `brandFooter`); banner gambar (lihat bawah) |
| `plugins/tools/speed.js` | `.ping`, `.speed`, `.info` | `loading`, `header`, `divider`, `section`, `bullet` |
| `plugins/tools/creator.js` | `.owner`, `.creator`, `.cre` | `box('OWNER', [...])` |
| `plugins/rpg/profile.js` | `.profile`, `.prof` | `header('PROFILE')`, `footer`, `brandFooter` |
| `plugins/xp/my.js` | `.my`, `.me`, `.profil` | `error` + `header('PROFILE')`, `line` |
| `plugins/search/runtime.js` | `.runtime`, `.uptime`, `.runt` | `box('RUNTIME ...', [...])` + `brandFooter` |
| `plugins-foreign/rara-rewrite/rara-ownerB-sewa.js` | `.buysewa`, `.sewa` (publik saja) | `header('SEWA BOT')`, `footer`, `brandFooter` — perintah owner (approve/reject/setsewa/dashboard) sengaja tidak diubah |

## Banner menu

- File: `assets/readme/kaneki-shibo.jpg` (di VPS, diurus koordinator wizard —
  jangan diubah dari pekerjaan tema).
- Banner hanya dikirim untuk **indeks `.menu` tanpa argumen** (`.menu tools`
  dan sejenisnya tetap teks biasa), dan hanya kalau tidak ada override
  `conn.menu` berupa string.
- Gambar dikirim sebagai pesan gambar dengan caption berisi teks indeks
  LENGKAP — supaya tidak ada info hilang kalau gambar gagal tampil.
- Fallback: file hilang, `sendMessage` tidak ada, atau kirim gagal → jatuh
  ke `conn.reply` teks biasa. Bot tidak pernah gagal hanya karena banner.

## Gambar desain

Gambar-gambar desain tema (mis. `kaneki-shibo.jpg`, `kaneki-flowers.jpg`,
`higanbana-silhouette.jpg`, `chains-red.jpg`, `glitch-red-face.jpg`) ada di
`~/workspace/bot-design/` — **bukan di repo**, hanya dipakai sebagai referensi
desain / sumber banner. Banner README adalah urusan koordinator wizard.
