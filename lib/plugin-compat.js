/**
 * Adapter plugin asing (lib/plugin-compat.js).
 *
 * Tujuan: plugin dari repo lain (mis. RTXZY-MD: ESM + zapo-js + SQLite) bisa
 * jalan BERDAMPINGAN dengan plugin CommonJS bot ini (Baileys 7 + lowdb),
 * tanpa menimpa atau merusak plugin yang sudah ada.
 *
 * Cara kerja:
 * 1. Plugin asing tinggal di `plugins-foreign/<repo>/` — DI LUAR `plugins/`,
 *    jadi loader lama tidak pernah menyentuhnya. Satu `package.json`
 *    `{"type":"module"}` di akar `plugins-foreign/` membuat seluruh berkas
 *    `.js` di bawahnya dibaca sebagai ESM, sehingga nama berkas upstream
 *    bisa disalin apa adanya (mudah di-diff/di-update).
 * 2. Impor asing dipetakan lewat BERKAS SHIM FISIK di jalur yang sama dengan
 *    yang diharapkan plugin itu (tanpa hook loader Node):
 *    - impor relatif `../lib/simple.js` dsb. -> `plugins-foreign/lib/*.js`
 *      (shim yang memetakan API repo asal ke lib setara bot ini)
 *    - bare specifier `zapo-js` -> `plugins-foreign/node_modules/zapo-js/`
 *      (paket shim lokal; Node menemukannya saat menelusuri node_modules
 *      dari folder plugin asing ke atas)
 *    - `node-fetch`, `axios`, `fs`, `path`, dsb. -> sudah ada di
 *      `node_modules` bot, langsung ter-resolve.
 * 3. Pemuatan memakai `lib/plugin-loader.js` yang sama (Node 22.12+ bisa
 *    `require()` modul ESM; `normalizePlugin` membuka `export default`).
 * 4. Penjaga bentrok: plugin asing yang perintahnya sudah dipakai plugin
 *    lama (atau plugin asing yang dimuat lebih dulu) DILEWATI dengan log
 *    peringatan — plugin lama tidak pernah ditimpa. Plugin asing yang
 *    memasang hook global (`all`/`before`, jalan di setiap pesan) juga
 *    dilewati, karena risikonya dobel-jalan dengan hook lokal — KECUALI
 *    yang namanya ada di GAME_HOOK_ALLOWLIST di bawah: penjawab game
 *    (mis. `game-bomb_ans.js`) yang hook-nya hanya bereaksi bila ada sesi
 *    game aktif, dan diam untuk pesan lain.
 * 5. Allowlist manifest (lib/plugin-compat-manifest.js): hanya plugin yang
 *    kuncinya ada di manifest yang dimuat. Berkas di luar manifest dilewati
 *    SEBELUM di-require (alasan 'tidak ada di manifest allowlist'), jadi
 *    menambah berkas baru ke `plugins-foreign/` tidak otomatis membuatnya
 *    jalan — tambahkan dulu kuncinya ke manifest.
 *
 * Menambah repo baru: salin pluginnya ke `plugins-foreign/<repo>/`, lalu
 * bila ada impor baru yang belum terpetakan, tambahkan shim di
 * `plugins-foreign/lib/` (relatif) atau `plugins-foreign/node_modules/`
 * (bare specifier), dan catat di registry SHIMS di bawah. JANGAN install
 * paket asli repo asal bila itu modul native (mis. `sharp`,
 * `better-sqlite3` — tidak bisa jalan di Android-arm64) atau bila butuh
 * sesi WhatsApp sendiri (mis. `zapo-js` asli).
 */
const fs = require('fs')
const path = require('path')
const pluginLoader = require('./plugin-loader')
const { FOREIGN_PLUGIN_ALLOWLIST, isManifestAllowed } = require('./plugin-compat-manifest')

/**
 * Registry shim: specifier yang dipakai plugin asing -> pemetaan di bot ini.
 * Hanya dokumentasi + acuan saat menambah repo; resolusi sebenarnya terjadi
 * lewat berkas fisik (lihat penjelasan di atas), bukan lewat tabel ini.
 */
const SHIMS = Object.freeze({
  // Bare specifier -> paket shim lokal di plugins-foreign/node_modules/
  'zapo-js': { target: 'plugins-foreign/node_modules/zapo-js/', status: 'shim', catatan: 'proto + writeRandomPadMax16 dari paket baileys 7; subpath zapo-js/media hanya stub penjelas' },
  // Impor relatif ../lib/*.js (dari plugins-foreign/<repo>/) -> plugins-foreign/lib/
  '../lib/simple.js': { target: 'plugins-foreign/lib/simple.js', status: 'shim', catatan: 'smsg + konstanta/proto/helper JID dari Baileys 7 dan lib bot' },
  '../lib/uploadImage.js': { target: 'plugins-foreign/lib/uploadImage.js', status: 'penuh', catatan: 'teruskan ke lib/uploadImage.js bot (telegra.ph)' },
  '../lib/uploadFile.js': { target: 'plugins-foreign/lib/uploadFile.js', status: 'penuh', catatan: 'teruskan ke lib/uploadFile.js bot (RESTfulAPI + file.io)' },
  '../lib/canvasApi.js': { target: 'plugins-foreign/lib/canvasApi.js', status: 'sebagian', catatan: 'helper murni (parts/clock/imageUrl/guard) jalan; canvas() butuh API key BOTCAHX, dilempar sebagai error jelas' },
})

/**
 * Folder infrastruktur di akar folder asing — BUKAN plugin, jangan dimuat:
 * `lib/` berisi shim impor relatif, `node_modules/` berisi paket shim lokal.
 * (Subfolder `lib/` di dalam folder repo, mis. `rtxzy/lib/`, tetap dimuat
 * normal karena itu bagian dari repo asal.)
 */
const INFRA_DIRS = Object.freeze(['lib/', 'node_modules/'])

function isInfraKey(key) {
  return INFRA_DIRS.some(dir => key === dir.slice(0, -1) || key.startsWith(dir))
}

/**
 * Kunci perintah yang sebanding, untuk deteksi bentrok.
 * - string -> `s:<perintah>`
 * - RegExp -> `re:<source>/<flags>`, plus `s:<kata>` bila polanya persis
 *   `^<kata>$` (supaya string 'apakah' bentrok dengan /^apakah$/i).
 * @param {*} plugin
 * @returns {String[]} kunci perintah (kosong bila plugin tidak punya command)
 */
function commandKeys(plugin) {
  const cmd = plugin && plugin.command
  const keys = []
  const add = c => {
    if (typeof c === 'string') {
      keys.push('s:' + c.toLowerCase())
    } else if (c instanceof RegExp) {
      keys.push('re:' + c.source + '/' + c.flags)
      const m = /^\^([A-Za-z0-9_\\-]+)\$$/.exec(c.source)
      if (m) keys.push('s:' + m[1].toLowerCase())
    }
  }
  if (Array.isArray(cmd)) cmd.forEach(add)
  else if (cmd !== undefined && cmd !== null) add(cmd)
  return keys
}

/**
 * Allowlist hook game: plugin asing yang BOLEH memasang hook global
 * (`before`) meski penjaga di bawah biasanya melewati hook semacam itu.
 *
 * Syarat masuk daftar ini (dicek per file sebelum menambah):
 * - hook-nya penjawab game: hanya bereaksi bila ada sesi game aktif
 *   (mis. `conn.bomb[id]`), dan diam untuk semua pesan lain — jadi tidak
 *   dobel-jalan dengan hook lokal;
 * - hook-nya TIDAK punya perintah sendiri (tidak ada `command`), supaya
 *   tidak ada bentrok perintah yang perlu dijaga;
 * - file-nya sudah diadaptasi bila perlu (mis. `game-bomb_ans.js` memakai
 *   `conn` dari parameter dispatcher, bukan global telanjang — lihat
 *   catatan adaptasi di berkasnya).
 *
 * Tambah entri baru ke sini hanya setelah cek di atas lolos. Entri yang
 * tidak ada di sini tetap dilewati seperti biasa.
 */
const GAME_HOOK_ALLOWLIST = Object.freeze([
  'rtxzy/game-bomb_ans.js',
])

/**
 * @param {String} key kunci plugin asing (mis. 'rtxzy/game-bomb_ans.js')
 * @returns {Boolean} true bila hook global plugin itu diizinkan
 */
function isGameHookAllowed(key) {
  return GAME_HOOK_ALLOWLIST.includes(key)
}

/**
 * @param {*} plugin
 * @returns {Boolean} true bila plugin memasang hook global (all/before)
 */
function hasGlobalHook(plugin) {
  return !!plugin && (typeof plugin.all === 'function' || typeof plugin.before === 'function')
}

/**
 * Cari bentrok perintah plugin asing dengan plugin yang sudah ada.
 * @param {*} plugin plugin asing
 * @param {Object} existing peta kunci plugin -> handler yang sudah dimuat
 * @returns {{ key: String, plugin: String }[]} daftar bentrok (kosong bila aman)
 */
function findConflicts(plugin, existing) {
  const taken = {}
  for (const name in existing) {
    for (const key of commandKeys(existing[name])) {
      if (!(key in taken)) taken[key] = name
    }
  }
  const conflicts = []
  for (const key of commandKeys(plugin)) {
    if (key in taken) conflicts.push({ key, plugin: taken[key] })
  }
  return conflicts
}

/**
 * Muat plugin asing dari satu folder (rekursif, per repo di subfolder).
 *
 * Plugin lama TIDAK PERNAH ditimpa: bila perintah sudah dipakai, atau plugin
 * memasang hook global, atau hasilnya bukan fungsi handler, plugin itu
 * dilewati dan dicatat di `skipped` + log peringatan.
 *
 * Allowlist manifest: hanya plugin yang kuncinya ada di manifest
 * (lib/plugin-compat-manifest.js, atau `options.manifest` bila diberikan)
 * yang dimuat. Berkas di luar manifest dilewati SEBELUM di-require —
 * tidak pernah dieksekusi — dan dicatat di `skipped` dengan alasan
 * 'tidak ada di manifest allowlist'.
 *
 * @param {String} dir folder plugin asing (mis. `<bot>/plugins-foreign`)
 * @param {Object} existingPlugins peta plugin yang sudah dimuat (plugin lama)
 * @param {Object} [options]
 * @param {Function} [options.onError] dipanggil `(error, key)` bila satu plugin gagal dimuat
 * @param {Function} [options.onSkip] dipanggil `({ key, reason })` untuk tiap plugin yang dilewati
 * @param {Object} [options.logger] default `console`
 * @param {String[]|Set<String>} [options.manifest] daftar kunci yang diizinkan
 *   (untuk tes); default daftar bawaan dari lib/plugin-compat-manifest.js
 * @returns {{ loaded: Object, skipped: { key: String, reason: String }[] }}
 */
function normalizeRichbotModule(mod) {
  // Richbot ESM command contract: { config, handler }. This bridge intentionally
  // supports only message/context fields; Richbot-specific DB/runtime APIs are not fabricated.
  if (!mod || typeof mod.handler !== 'function' || !mod.config || typeof mod.config !== 'object') return mod
  const cfg = mod.config
  const commands = [...new Set([].concat(cfg.name || [], cfg.alias || []).filter(x => typeof x === 'string').map(x => x.toLowerCase()))]
  if (!commands.length) return mod
  const wrapped = async function (m, ctx = {}) {
    const body = String(m.body || m.text || '')
    const text = String(ctx.text ?? '')
    const prefix = String(ctx.usedPrefix || ctx.prefix || '.')
    const enhanced = new Proxy(m, {
      get(target, prop) {
        if (prop === 'body') return body
        if (prop === 'text') return text
        if (prop === 'prefix') return prefix
        if (prop === 'args') return ctx.args || []
        const value = Reflect.get(target, prop)
        return typeof value === 'function' ? value.bind(target) : value
      }
    })
    return mod.handler(enhanced, { ...ctx, sock: ctx.sock || ctx.conn, text, prefix, command: ctx.command })
  }
  wrapped.command = commands
  wrapped.help = [String(cfg.usage || commands[0]).replace(/^\.+/, '')]
  wrapped.tags = [cfg.category || 'tools']
  wrapped.owner = Boolean(cfg.isOwner)
  wrapped.premium = Boolean(cfg.isPremium)
  wrapped.group = Boolean(cfg.isGroup)
  wrapped.admin = Boolean(cfg.isAdmin)
  wrapped.register = Boolean(cfg.isRegistered)
  return wrapped
}

function loadForeignPlugins(dir, existingPlugins, { onError, onSkip, logger = console, manifest } = {}) {
  const loaded = {}
  const skipped = []
  if (!dir || !fs.existsSync(dir)) return { loaded, skipped }
  // Allowlist manifest: `manifest` (opsi, untuk tes) mengganti daftar bawaan.
  // Bentuknya array kunci atau Set — `new Set(...)` menerima keduanya.
  // Tanpa opsi, dipakai isManifestAllowed (daftar bawaan, tanpa salin Set).
  const allowed = manifest == null ? null : new Set(manifest)
  const isAllowed = key => (allowed === null ? isManifestAllowed(key) : allowed.has(key))
  const seen = Object.assign({}, existingPlugins)
  const skip = (key, reason) => {
    const info = { key, reason }
    skipped.push(info)
    if (typeof onSkip === 'function') onSkip(info)
    else if (logger && typeof logger.warn === 'function') logger.warn(`[compat] lewati plugin asing '${key}': ${reason}`)
  }
  const plugins = pluginLoader.loadPlugins(dir, {
    onError,
    ignore: key => {
      if (isInfraKey(key)) return true
      if (!isAllowed(key)) {
        skip(key, 'tidak ada di manifest allowlist (lib/plugin-compat-manifest.js)')
        return true
      }
      return false
    },
    onPlugin: (key, rawPlugin) => {
      const plugin = normalizeRichbotModule(rawPlugin)
      if (typeof plugin !== 'function') {
        skip(key, 'bukan fungsi handler')
        return false
      }
      if (hasGlobalHook(plugin) && !isGameHookAllowed(key)) {
        skip(key, 'memasang hook global (all/before) — dilewati supaya tidak dobel-jalan dengan hook lokal')
        return false
      }
      if (hasGlobalHook(plugin) && isGameHookAllowed(key)) {
        if (logger && typeof logger.info === 'function') logger.info(`[compat] hook game diizinkan '${key}' (allowlist)`)
        else if (logger && typeof logger.log === 'function') logger.log(`[compat] hook game diizinkan '${key}' (allowlist)`)
      }
      const conflicts = findConflicts(plugin, seen)
      if (conflicts.length) {
        const detail = conflicts.map(c => `'${c.key}' sudah dipakai '${c.plugin}'`).join(', ')
        skip(key, `bentrok perintah (${detail}) — plugin lama dipertahankan`)
        return false
      }
      seen[key] = plugin
      return plugin
    },
  })
  Object.assign(loaded, plugins)
  return { loaded, skipped }
}

module.exports = { SHIMS, INFRA_DIRS, GAME_HOOK_ALLOWLIST, FOREIGN_PLUGIN_ALLOWLIST, isInfraKey, isManifestAllowed, commandKeys, hasGlobalHook, isGameHookAllowed, findConflicts, normalizeRichbotModule, loadForeignPlugins }
