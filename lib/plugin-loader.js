/**
 * Pemuat plugin: menemukan berkas `.js`/`.mjs` di folder plugin secara rekursif
 * dan mengubahnya menjadi peta `{ kunci: hasil require }`.
 *
 * Kunci plugin adalah path relatif dengan pemisah `/`, jadi
 * `plugins/rpg/adventure.js` menjadi `rpg/adventure.js`. Berkas yang langsung
 * berada di folder plugin tetap memakai nama berkasnya saja (`template.js`),
 * sehingga kunci plugin lama tidak berubah dan statistik/cooldown yang sudah
 * tersimpan tetap menunjuk perintah yang sama.
 *
 * Plugin ESM (mis. dari repo lain) dimuat lewat `require()` yang sama — Node
 * 22.12+ bisa `require()` modul ESM dan mengembalikan namespace-nya; fungsi
 * `normalizePlugin` di bawah membuka bungkus `default` itu supaya handler
 * yang diterima pemanggil sama bentuknya dengan plugin CommonJS lama.
 *
 * Modul ini tidak menyentuh WhatsApp atau database; pemanggil (`main.js`) yang
 * menaruh hasilnya di `global.plugins`. Karena itu loader bisa diuji memakai
 * folder sementara tanpa membuka koneksi.
 */
const fs = require('fs')
const path = require('path')

const PLUGIN_FILE = /\.m?js$/

/**
 * @param {String} filename nama berkas
 * @returns {Boolean} true bila berkas plugin (berakhiran `.js` atau `.mjs`)
 */
function isPluginFile(filename) {
  return PLUGIN_FILE.test(filename || '')
}

/**
 * Samakan bentuk hasil muat plugin.
 *
 * `require()` modul ESM mengembalikan namespace `{ __esModule: true, default }`;
 * plugin asing umumnya mengekspor handler lewat `export default`, jadi yang
 * dipakai adalah `.default`-nya. Modul CommonJS dikembalikan apa adanya.
 *
 * @param {*} mod hasil `require()`
 * @returns {*} handler plugin
 */
function normalizePlugin(mod) {
  if (mod && mod.__esModule === true && typeof mod.default === 'function') return mod.default
  return mod
}

/**
 * Ubah nama berkas dari `fs.watch` menjadi kunci plugin.
 *
 * `fs.watch` bisa mengirim path relatif ke folder yang dipantau
 * (`rpg/adventure.js`) atau `null` saat event tidak informatif. Berkas di
 * subfolder tersembunyi dan berkas bukan `.js` diabaikan.
 *
 * @param {String} filename
 * @returns {String|null} kunci plugin, atau null bila tidak relevan
 */
function toPluginKey(filename) {
  if (typeof filename !== 'string' || !filename) return null
  let key = filename.split(path.sep).join('/').replace(/^\.\//, '')
  if (key.split('/').some(part => part === '' || part.startsWith('.'))) return null
  return isPluginFile(key) ? key : null
}

/**
 * Kumpulkan kunci plugin secara rekursif, terurut supaya urutan muat stabil
 * (dulu `fs.readdirSync` mengembalikan urutan direktori apa adanya).
 *
 * @param {String} dir folder plugin
 * @param {String} [prefix] awalan relatif, mis. `rpg/`
 * @returns {String[]} daftar kunci plugin
 */
function collectPluginKeys(dir, prefix = '') {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (e) {
    return []
  }
  let keys = []
  for (let entry of entries) {
    if (entry.name.startsWith('.')) continue
    if (entry.isDirectory()) {
      keys = keys.concat(collectPluginKeys(path.join(dir, entry.name), prefix + entry.name + '/'))
      continue
    }
    if (!entry.isFile() || !isPluginFile(entry.name)) continue
    keys.push(prefix + entry.name)
  }
  return keys.sort((a, b) => a.localeCompare(b))
}

/**
 * Muat semua plugin di folder (rekursif).
 *
 * @param {String} dir folder plugin
 * @param {Object} [options]
 * @param {Function} [options.require] pengganti `require` (untuk tes)
 * @param {Function} [options.onError] dipanggil `(error, key)` bila satu plugin gagal
 * @param {Function} [options.onPlugin] dipanggil `(key, plugin)` untuk tiap plugin
 *   yang berhasil dimuat; bila mengembalikan `false`, plugin itu dilewati
 *   (dipakai penjaga bentrok di lib/plugin-compat.js)
 * @param {Function} [options.ignore] dipanggil `(key)`; bila mengembalikan
 *   `true`, berkas itu dilewati sebelum di-require (mis. folder infrastruktur)
 * @returns {Object} peta kunci plugin ke handler
 */
function loadPlugins(dir, { require: req = require, onError, onPlugin, ignore } = {}) {
  let plugins = {}
  for (let key of collectPluginKeys(dir)) {
    if (typeof ignore === 'function' && ignore(key)) continue
    let plugin
    try {
      plugin = normalizePlugin(req(path.join(dir, key)))
    } catch (e) {
      if (typeof onError === 'function') onError(e, key)
      else console.error(e)
      continue
    }
    if (typeof onPlugin === 'function') {
      const decision = onPlugin(key, plugin)
      if (decision === false) continue
      // A callback may return a replacement handler; true/undefined preserve the original.
      if (decision !== undefined && decision !== true) plugin = decision
    }
    plugins[key] = plugin
  }
  return normalizeHelpMetadata(plugins)
}

/**
 * Pantau folder plugin beserta subfoldernya.
 *
 * `{ recursive: true }` dicoba lebih dulu; bila platform menolaknya, setiap
 * folder dipantau terpisah dan nama berkas dari `fs.watch` diberi awalan path
 * relatifnya supaya kuncinya tetap sama.
 *
 * @param {String} dir folder plugin
 * @param {Function} onChange dipanggil `(event, key)` untuk setiap perubahan
 * @param {Object} [options]
 * @param {Function} [options.watch] pengganti `fs.watch` (untuk tes)
 * @returns {{ recursive: Boolean, close: Function }}
 */
function watchPlugins(dir, onChange, { watch = fs.watch } = {}) {
  const closers = []

  function closeAll() {
    for (let watcher of closers) {
      try {
        watcher.close()
      } catch (e) { }
    }
    closers.length = 0
  }

  try {
    closers.push(watch(dir, { recursive: true }, onChange))
    return { recursive: true, close: closeAll }
  } catch (e) {
    console.warn('[plugins] pemantauan rekursif tidak didukung:', e.message)
  }

  const walk = (current, prefix) => {
    try {
      closers.push(watch(current, (event, filename) => onChange(event, filename ? prefix + filename : null)))
    } catch (e) {
      console.error(e)
    }
    for (let entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        walk(path.join(current, entry.name), prefix + entry.name + '/')
      }
    }
  }
  if (fs.existsSync(dir)) walk(dir, '')
  return { recursive: false, close: closeAll }
}

// --- Normalisasi metadata help (audit 2026-12-05) -------------------------
// Banyak plugin mewarisi `handler.help` dari repo lain sementara
// `handler.command` sudah diubah (mis. .tembak -> .propose). Akibatnya menu
// menampilkan perintah yang handler-nya sendiri tolak. Di sini help
// diselaraskan sekali saat muat: token yang tidak diterima diganti nama
// perintah yang benar, atau perintahnya diperluas bila token itu tidak
// dipakai plugin lain (supaya menu tetap jujur dan bisa dipakai).
function helpTokenOf (entry) {
  return String(entry == null ? '' : entry).trim().split(/\s+/)[0]
    .replace(/^[.!#/]+/, '').replace(/[$^]/g, '').toLowerCase()
}

function commandAccepts (command, cmd) {
  if (!cmd) return false
  if (command instanceof RegExp) {
    command.lastIndex = 0
    return command.test(cmd)
  }
  if (Array.isArray(command)) return command.some(c => commandAccepts(c, cmd))
  if (typeof command === 'string') return command.toLowerCase() === cmd
  return false
}

function commandNames (command) {
  const out = []
  const add = (s) => {
    const t = String(s == null ? '' : s).trim().toLowerCase()
    if (/^[a-z0-9_-]{2,}$/.test(t) && !out.includes(t)) out.push(t)
  }
  const walk = (c) => {
    if (typeof c === 'string') return add(c)
    if (Array.isArray(c)) return c.forEach(walk)
    if (c instanceof RegExp) {
      for (const part of c.source.split('|')) {
        const m = part.replace(/\^\(\)\?|\(\?:|\)\$|\^|\$|\\/g, '').match(/[a-z0-9_-]{2,}/gi)
        if (m) add(m[0])
      }
    }
  }
  walk(command)
  return out
}

function normalizeHelpMetadata (plugins) {
  const owners = new Map() // token help -> plugin yang mengiklankannya
  for (const plugin of Object.values(plugins)) {
    if (!plugin || typeof plugin !== 'function' || plugin.customPrefix) continue
    const list = Array.isArray(plugin.help) ? plugin.help : (plugin.help ? [plugin.help] : [])
    for (const entry of list) {
      const t = helpTokenOf(entry)
      if (t && !owners.has(t)) owners.set(t, plugin)
    }
  }
  for (const plugin of Object.values(plugins)) {
    if (!plugin || typeof plugin !== 'function' || plugin.customPrefix) continue
    if (!Array.isArray(plugin.help) || !plugin.command) continue
    const ownAccepted = plugin.help.map(helpTokenOf).filter(t => t && commandAccepts(plugin.command, t))
    const primary = ownAccepted[0]
    const seen = new Set()
    const out = []
    for (const entry of plugin.help) {
      let t = helpTokenOf(entry)
      if (!t) continue
      if (commandAccepts(plugin.command, t)) {
        if (seen.has(t)) continue
        seen.add(t); out.push(entry); continue
      }
      // Token diiklankan plugin lain -> jangan perluas (bisa bentrok).
      if (owners.has(t) && owners.get(t) !== plugin) {
        if (primary && !seen.has(primary)) {
          seen.add(primary)
          out.push(String(entry).replace(new RegExp('(^|\\s)' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '$1' + primary))
        }
        continue
      }
      // Token tidak diterima & tidak punya nama pengganti -> jangan tampilkan
      // (lebih baik tidak diiklankan daripada menu menjanjikan perintah mati).
      if (primary && !seen.has(primary)) {
        seen.add(primary)
        out.push(String(entry).replace(new RegExp('(^|\\s)' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '$1' + primary))
      }
    }
    if (out.length) plugin.help = out
    else {
      // Semua help lama salah dan tidak ada pengganti dari help itu sendiri:
      // pakai nama perintah yang benar-benar diterima agar plugin tetap
      // ditemukan di menu (tanpa mengubah command / menambah bentrok).
      const p = commandNames(plugin.command).find(t => commandAccepts(plugin.command, t))
      if (p) plugin.help = [p]
    }
  }
  return plugins
}

module.exports = { isPluginFile, toPluginKey, collectPluginKeys, loadPlugins, watchPlugins, normalizePlugin, normalizeHelpMetadata }
