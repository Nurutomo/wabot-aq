require('./config.js')
const cloudDBAdapter = require('./lib/cloudDBAdapter')
const { generate } = require('qrcode-terminal')
const syntaxerror = require('syntax-error')
const wa = require('./lib/wa')
const { detachListeners, reconnectDelay } = require('./lib/wa/lifecycle')
const { promisify } = require('util')
const yargs = require('yargs/yargs')
const Readline = require('readline')
const cp = require('child_process')
const _ = require('lodash')
const path = require('path')
const fs = require('fs')
const pluginLoader = require('./lib/plugin-loader')
// Onboarding (wizard + pre-flight + laporan startup + progress bar) — lib/setup-wizard.js,
// lib/preflight.js, lib/startup-report.js, lib/progress-bar.js. Dipakai wiring di bawah.
const { parseSetupFlag, isFirstRun, runWizard, finishSetup, chooseStartAction } = require('./lib/setup-wizard')
const { runPreflight, summarizePreflight } = require('./lib/preflight')
const { collectSystemInfo, buildStartupMessage, sendStartupReport } = require('./lib/startup-report')
const { createProgressBar } = require('./lib/progress-bar')
// Fitur C + wiring A: lib/update-check.js (agen A) dibungkus try/catch —
// kalau file belum ada, wiring dilewati diam-diam, bot tetap jalan.
let updateCheck = null
try { updateCheck = require('./lib/update-check') } catch (e) { updateCheck = null }
var low
try {
  low = require('lowdb')
} catch (e) {
  low = require('./lib/lowdb')
}
const { Low, JSONFile } = low

const rl = Readline.createInterface(process.stdin, process.stdout)

global.API = (name, path = '/', query = {}, apikeyqueryname) => (name in global.APIs ? global.APIs[name] : name) + path + (query || apikeyqueryname ? '?' + new URLSearchParams(Object.entries({ ...query, ...(apikeyqueryname ? { [apikeyqueryname]: global.APIKeys[name in global.APIs ? global.APIs[name] : name] } : {}) })) : '')
global.timestamp = {
  start: new Date
}
const PORT = process.env.PORT || 3000
global.opts = new Object(yargs(process.argv.slice(2)).exitProcess(false).parse())

global.prefix = new RegExp('^[' + (opts['prefix'] || 'xzXZ/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-').replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']')

global.db = new Low(
  /https?:\/\//.test(opts['db'] || '') ?
    new cloudDBAdapter(opts['db']) :
    new JSONFile(`${opts._[0] ? opts._[0] + '_' : ''}database.json`)
)
global.DATABASE = global.db // Backwards Compatibility

// === Onboarding: first-run wizard + pre-flight check (wiring v1) ===
// Berjalan sebelum API lokal dimulai dan sebelum connect. Hasilnya disimpan
// di global.__onboarding (Promise); startConnection() menunggu promise ini.
// Mode --test dilewati: tidak ada wizard, preflight, bar, atau laporan.
// NOTE: blok ini memakai `pairingPhone` (let) dan `authDir` — keduanya baru
// dideklarasi di bawah, tapi hanya dipakai SETELAH await, jadi aman.
global.__onboarding = null
global.__preflightResult = null
global.__pendingFinishSetup = null
global.__startupReportSent = false
global.__pluginsLoaded = false
global.__updateCheck = null // Wiring A: hasil checkForUpdate (diisi startUpdateCheck bila outdated)
global.__integrity = null // Fitur C1: hasil verifyManifest saat boot
global.__safeMode = { active: false, reason: '', at: null } // Fitur C2: mode aman
global.__secretCheck = null // Fitur C7: hasil checkSecrets saat start
if (opts['test']) {
  global.__onboarding = Promise.resolve()
} else {
  // Progress bar dibuat di sini (sebelum preflight) supaya onProgress
  // preflight bisa menggerakkan bar. Bar TIDAK menggambar apa-apa selama
  // wizard (tidak ada advance/update saat prompt). Di service (bukan TTY)
  // bar berubah jadi log satu baris per tahap.
  global.__startupBar = createProgressBar({ total: 5 })
  global.__onboarding = (async () => {
    const configPath = path.join(__dirname, 'config.js')
    const setupFlag = parseSetupFlag(process.argv)
    const firstRun = isFirstRun(configPath)
    const interactive = !!process.stdin.isTTY
    const askLine = (q) => new Promise((resolve) => rl.question(q, resolve))
    const fmtIssue = (it) => {
      if (typeof it === 'string') return it
      if (it && typeof it === 'object') {
        const name = it.name || it.item || it.plugin || it.check || it.title || it.id || ''
        const reason = it.reason || it.detail || it.message || it.error || ''
        return name ? (reason ? name + ' — ' + reason : name) : JSON.stringify(it)
      }
      return String(it)
    }
    const readStoredBotNumber = () => {
      try {
        if (global.botNumber) return String(global.botNumber)
        const src = fs.readFileSync(configPath, 'utf8')
        const m = src.match(/botNumber\s*[:=]\s*['"](\d+)['"]/)
        return m ? m[1] : null
      } catch (e) { return null }
    }
    if (setupFlag || firstRun) {
      if (!interactive) {
        console.error('[setup] Bot belum di-setup dan terminal tidak interaktif. Jalankan `node index.js --setup` di terminal, lalu restart bot.')
        process.exit(1)
      }
      const result = await runWizard({ configPath, rl })
      if (result.method === 'pairing' && result.botNumber) {
        opts['pairing'] = result.botNumber
        pairingPhone = result.botNumber
      }
      global.__pendingFinishSetup = { owner: result.owner, botNumber: result.botNumber || null }
    } else if (interactive) {
      // Sudah ter-setup: tawarkan lanjut atau ganti nomor (hanya di terminal).
      // Di service (systemd, bukan TTY) menu dilewati supaya bot tidak menggantung.
      const action = await chooseStartAction(rl, { configured: true })
      if (action === 'change') {
        const oldBot = readStoredBotNumber()
        const result = await runWizard({ configPath, rl })
        if (result.method === 'pairing' && result.botNumber) {
          opts['pairing'] = result.botNumber
          pairingPhone = result.botNumber
        }
        if (result.botNumber && oldBot && result.botNumber !== oldBot) {
          console.log('')
          console.log('Nomor bot diganti. Sesi WhatsApp lama (folder ' + authDir + '/) hanya cocok untuk nomor lama.')
          console.log('Kalau sesi lama tidak dihapus, bot bisa gagal terhubung sebagai nomor baru.')
          const answer = await askLine('Ketik YA untuk hapus sesi lama: ')
          if (String(answer).trim().toUpperCase() === 'YA') {
            try {
              fs.rmSync(path.join(__dirname, authDir), { recursive: true, force: true })
              console.log('[setup] sesi lama (' + authDir + '/) dihapus.')
            } catch (e) {
              console.error('[setup] gagal menghapus sesi lama:', e.message)
            }
          } else {
            console.log('[setup] sesi lama dipertahankan. Kalau bot gagal terhubung, hapus folder ' + authDir + '/ lalu restart.')
          }
        }
        global.__pendingFinishSetup = { owner: result.owner, botNumber: result.botNumber || null }
      }
    }
    // Pre-flight check: error kritis -> jangan start bot rusak.
    // onProgress menggerakkan progress bar per unit yang dicek (progres nyata).
    const preflightResult = runPreflight(__dirname, (info) => {
      if (global.__startupBar && info) {
        global.__startupBar.update('Pre-flight ' + (info.done || 0) + '/' + (info.total || 0))
      }
    })
    global.__preflightResult = preflightResult
    let summary = { work: [], needFix: [], needMaintenance: [] }
    try { summary = summarizePreflight(preflightResult) || summary } catch (e) { /* pakai ringkasan kosong */ }
    if (!preflightResult.ok) {
      console.error('[preflight] GAGAL — bot tidak dijalankan. Perbaiki dulu masalah ini:')
      ;(summary.needFix || []).forEach((it) => console.error('  - ' + fmtIssue(it)))
      console.error('[preflight] Setelah diperbaiki, restart bot.')
      process.exit(1)
    }
    if ((summary.needFix && summary.needFix.length) || (summary.needMaintenance && summary.needMaintenance.length)) {
      console.warn('[preflight] Peringatan: ada plugin yang perlu perbaikan/maintenance. Bot tetap jalan; detail ada di laporan startup.')
    }
    // Fitur C7: pemeriksa rahasia (config.js/.env ter-track, wa-auth/ di
    // .gitignore). Hanya peringatan tersamar ke terminal, tidak memblokir.
    try {
      const { checkSecrets, formatWarning } = require('./lib/secret-check')
      global.__secretCheck = checkSecrets({ rootDir: __dirname })
      for (const w of global.__secretCheck.warnings || []) console.warn(formatWarning(w))
    } catch (e) { /* secret-check tidak boleh menggagalkan start */ }
    // Fitur C2: status preflight dibaca main.js (severe = error kritis).
    // severe -> proses sudah exit(1) di atas; di sini hanya dicatat.
    global.__preflightSevere = !!preflightResult.severe
  })()
}

/**
 * Nomor untuk metode pairing code, mis. `node . --pairing 628xxxxxxxxxx`.
 * Tanpa opsi ini bot memakai QR seperti biasa.
 */
// `let` (bukan const): wizard bisa mengganti nomor bot sebelum connect.
let pairingPhone = opts['pairing'] || opts['pairing-code'] || process.env.WA_PAIRING_NUMBER || ''
const authDir = opts['session'] || process.env.WA_AUTH_DIR || 'wa-auth'

global.conn = null
let conn = null

if (opts['test']) {
  // Mode uji tanpa koneksi WhatsApp: socket palsu agar plugin tetap termuat.
  const { LegacyClient } = require('./lib/wa/legacy')
  const fakeSocket = { ev: { on() { } }, sendMessage: async () => ({ key: { id: 'TEST' } }) }
  conn = new LegacyClient(fakeSocket)
  conn.user = { jid: '2219191@s.whatsapp.net', name: 'test', phone: {} }
  global.conn = conn
  rl.on('line', line => {
    conn.emit('chat-update', {
      jid: conn.user.jid,
      hasNewMessage: true,
      count: 1,
      messages: { all: () => [{ chat: conn.user.jid, sender: conn.user.jid, text: line.trim(), mtype: 'conversation', msg: {}, key: { remoteJid: conn.user.jid, fromMe: false }, reply: () => { } }] }
    })
  })
} else {
  rl.on('line', line => {
    if (process.send) process.send(line.trim())
  })
}

if (!opts['test']) setInterval(async () => {
  await global.db.write()
}, 60 * 1000) // Save every minute

// Reset limit harian (00:00 WIB): isi ulang limit semua user ke 10.
// Yang sudah di atas 100 (beli limit pakai XP) tidak dikurangi.
// WIB = UTC+7; server ini UTC, jadi dihitung dari offset eksplisit.
const DAILY_LIMIT = 10
function msUntilNextMidnightWIB() {
  const now = new Date()
  const wibNow = new Date(now.getTime() + (7 * 60 + now.getTimezoneOffset()) * 60000)
  const next = new Date(wibNow)
  next.setHours(24, 0, 0, 0)
  return next - wibNow
}
function resetDailyLimit() {
  if (!global.db || !global.db.data || !global.db.data.users) return
  let n = 0
  for (const jid in global.db.data.users) {
    const u = global.db.data.users[jid]
    if (!u || typeof u !== "object") continue
    if (typeof u.limit !== "number" || u.limit < DAILY_LIMIT) { u.limit = DAILY_LIMIT; n++ }
  }
  console.log(`[limit] reset harian 00:00 WIB: ${n} user diisi ke ${DAILY_LIMIT}`)
  if (global.db.write) global.db.write().catch(console.error)
}
if (!opts["test"]) {
  const firstInMs = msUntilNextMidnightWIB()
  const firstAt = new Date(Date.now() + firstInMs)
  console.log(`[limit] reset harian berikutnya: ${firstAt.toISOString()} (00:00 WIB)`)
  setTimeout(() => { resetDailyLimit(); setInterval(resetDailyLimit, 24 * 60 * 60 * 1000) }, firstInMs)
}
if (opts['server']) require('./server')(global.conn, PORT)
// API lokal dimulai setelah onboarding (lihat lanjutan __onboarding di bawah).
// Di mode --test onboarding dilewati, jadi API lokal tetap dimulai di sini.
if (opts['test']) require('./lib/localapi').start(global.localAPIPort)

process.on('uncaughtException', console.error)

loadDatabase()
async function loadDatabase() {
  await global.db.read()
  global.db.data = {
    users: {},
    chats: {},
    stats: {},
    msgs: {},
    sticker: {},
    settings: {},
    ...(global.db.data || {})
  }
  global.db.chain = _.chain(global.db.data)
}

let isInit = true
global.reloadHandler = function () {
  let handler = require('./handler')
  if (!isInit) {
    // Setelah reconnect `conn` adalah socket baru yang belum punya handler,
    // jadi listener lama hanya dilepas bila memang pernah terpasang.
    detachListeners(conn, [
      ['chat-update', conn.handler],
      ['message-delete', conn.onDelete],
      ['group-participants-update', conn.onParticipantsUpdate],
      ['CB:action,,call', conn.onCall],
    ])
  }
  conn.welcome = 'Hai, @user!\nSelamat datang di grup @subject\n\n@desc'
  conn.bye = 'Selamat tinggal @user!'
  conn.spromote = '@user sekarang admin!'
  conn.sdemote = '@user sekarang bukan admin!'
  conn.handler = handler.handler
  conn.onDelete = handler.delete
  conn.onParticipantsUpdate = handler.participantsUpdate
  conn.onCall = handler.onCall
  conn.on('chat-update', conn.handler)
  conn.on('message-delete', conn.onDelete)
  conn.on('group-participants-update', conn.onParticipantsUpdate)
  conn.on('CB:action,,call', conn.onCall)
  isInit = false
  console.log('[wa] handler terpasang (chat-update, message-delete, participants, call)')
  return true
}

let reconnectAttempt = 0
let reconnectTimer = null
/**
 * Jadwalkan reconnect dengan jeda eksponensial. Hanya satu jadwal aktif, dan
 * listener `close` dipasang pada setiap socket baru di startConnection().
 */
function scheduleReconnect() {
  if (opts['test'] || reconnectTimer) return
  const delay = reconnectDelay(reconnectAttempt++)
  console.warn(`[wa] koneksi tertutup, mencoba lagi dalam ${delay} ms`)
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null
    try {
      await startConnection()
      reconnectAttempt = 0
    } catch (e) {
      console.error('[wa] reconnect gagal:', e.message)
      scheduleReconnect()
    }
  }, delay)
  return delay
}

/**
 * Buka koneksi WhatsApp (pairing code atau QR) lalu pasang handler.
 */
async function startConnection() {
  conn = await wa.connect({
    phone: pairingPhone,
    customPairingCode: (process.env.WA_PAIRING_CODE || opts['pairing-code-value'] || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || undefined,
    authDir,
    logger: console,
    onQR: qr => {
      generate(qr, { small: false })
      try {
        // [Audit 2026-12-05] kredensial pairing: mode 0600, hanya owner.
        const fq = path.join(__dirname, 'qr.txt')
        const fp = path.join(__dirname, 'qr.png')
        fs.writeFileSync(fq, qr, { mode: 0o600 })
        try { fs.chmodSync(fq, 0o600) } catch (e) { }
        require('qrcode').toFile(fp, qr, { width: 400, margin: 2 }, () => { try { fs.chmodSync(fp, 0o600) } catch (e) { } })
      } catch (e) { }
    },
    onPairingCode: (code, phone) => {
      console.log('\n==================================================')
      console.log('  KODE PAIRING WHATSAPP untuk +' + phone)
      console.log('  ' + code)
      console.log('  Masukkan di WhatsApp > Perangkat tertaut >')
      console.log('  Tautkan dengan nomor telepon.')
      console.log('==================================================\n')
      try {
        const fp = path.join(__dirname, 'pairing-code.txt')
        fs.writeFileSync(fp, code + '\n', { mode: 0o600 })
        try { fs.chmodSync(fp, 0o600) } catch (e) { }
      } catch (e) { }
    },
  })
  global.conn = conn
  if (opts['server']) require('./server')(global.conn, PORT)
  // Siklus hidup dipasang per socket: tanpa ini, socket hasil reconnect tidak
  // pernah punya listener `close` dan bot berhenti menyambung ulang.
  conn.on('error', console.error)
  conn.on('close', status => {
    console.warn('[wa] koneksi ditutup', status === undefined ? '' : `(status ${status})`)
    scheduleReconnect()
  })
  conn.on('open', async () => {
    global.timestamp.connect = new Date
    reconnectAttempt = 0
    // [Audit 2026-12-05] Kredensial pairing (QR + kode) tidak diperlukan lagi
    // setelah nomor tertaut; hapus supaya tidak tertinggal di disk.
    try {
      for (const f of ['qr.txt', 'qr.png', 'pairing-code.txt']) {
        const fp = path.join(__dirname, f)
        if (fs.existsSync(fp)) fs.unlinkSync(fp)
      }
    } catch (e) { }
    console.log('[wa] terhubung sebagai', conn.user.jid)
    // Debug per-plugin: simpan JID bot untuk masking nomor bot.
    try { require('./lib/plugin-debug').setBotJid(conn.user && conn.user.jid) } catch {}
    if (global.__startupReportSent) return
    global.__startupReportSent = true
    // Setup dicatat selesai setelah koneksi pertama berhasil.
    if (global.__pendingFinishSetup) {
      try {
        finishSetup(path.join(__dirname, 'config.js'), global.__pendingFinishSetup)
      } catch (e) {
        console.error('[setup] finishSetup gagal:', e.message)
      }
      global.__pendingFinishSetup = null
    }
    if (global.__startupBar) global.__startupBar.advance('Menghubungkan WA')
    // Laporan startup (sekali saja; gagal kirim tidak boleh mematikan bot).
    try {
      const preflightResult = global.__preflightResult
      const summary = preflightResult ? summarizePreflight(preflightResult) : { work: [], needFix: [], needMaintenance: [] }
      const system = collectSystemInfo()
      const ownerJid = (global.owner && global.owner[0] ? String(global.owner[0]) : '') + '@s.whatsapp.net'
      const message = buildStartupMessage({
        preflight: preflightResult,
        summary,
        system,
        botJid: conn.user && conn.user.jid ? conn.user.jid : '',
        ownerJid,
        deadApis: global.__deadApis || [],
        workPlugins: Object.keys(global.plugins || {}),
        // Wiring A: teruskan hasil cek update (kalau sudah ada + outdated,
        // laporan menampilkan seksi versi baru; kalau belum ada, tidak berubah).
        updateNotice: global.__updateCheck || undefined,
      })
      const sent = await sendStartupReport(conn, ownerJid, message)
      console.log(sent ? '[startup-report] laporan terkirim ke owner' : '[startup-report] laporan gagal terkirim (bot tetap jalan)')
    } catch (e) {
      console.error('[startup-report] gagal:', e.message)
    }
    if (global.__startupBar) global.__startupBar.finish('Siap — bot sudah online')
  })
  global.reloadHandler()
}

if (!opts['test']) {
  // Tunggu onboarding (wizard + pre-flight) sebelum API lokal & connect.
  global.__onboarding.then(() => {
    // Bar sudah dibuat sebelum preflight (supaya onProgress bisa menggerakkannya).
    const bar = global.__startupBar || createProgressBar({ total: 5 })
    global.__startupBar = bar
    bar.advance('Pre-flight check')
    if (global.__pluginsLoaded) bar.advance('Memuat plugin')
    else bar.log('[startup] peringatan: plugin belum termuat saat lanjut ke API lokal')
    require('./lib/localapi').start(global.localAPIPort)
    bar.advance('API lokal')
    // Wiring A (Fitur A): cek versi terbaru — sekali saat start, lalu
    // tiap 24 jam. Hanya GET publik ke GitHub Releases, tanpa data user.
    // Gagal (offline/timeout) -> diam, bot tetap jalan.
    try {
      if (updateCheck && typeof updateCheck.startUpdateCheck === 'function') {
        updateCheck.startUpdateCheck({
          onOutdated: (result) => {
            global.__updateCheck = result
            console.warn('[update] Versi baru tersedia: ' + result.current + ' -> ' + result.latest + '. Owner bisa menjalankan .update untuk memperbarui.')
          },
        })
      }
    } catch (e) { /* update-check tidak boleh menggagalkan start */ }
    return startConnection()
  }).catch(e => {
    if (global.__startupBar) global.__startupBar.log('[wa] gagal memulai koneksi: ' + (e && e.message ? e.message : e))
    console.error('[wa] gagal memulai koneksi:', e)
  })
}

// Fitur C1+C2: verifikasi integritas plugin SEBELUM dimuat.
// Manifest tidak ada -> peringatan jelas + lanjut MODE AMAN (bukan crash).
// Hash tidak cocok / berkas hilang / berkas baru tanpa manifest -> plugin
// itu TIDAK dimuat + bot masuk mode aman (plugin owner diblokir sampai
// owner menyetujui lewat .safemode off ya). Nama file dilaporkan, tanpa isi.
let __blockedLocal = new Set()
let __blockedForeign = new Set()
try {
  const { verifyManifest, loadManifest } = require('./lib/plugin-integrity')
  const { enterSafeMode } = require('./lib/safe-mode')
  const result = verifyManifest({ rootDir: __dirname })
  global.__integrity = result
  global.__integrityManifest = loadManifest({ manifestPath: path.join(__dirname, 'manifests', 'plugins.sha256') })
  if (!result.ok) {
    if (result.reason === 'manifest-missing') {
      console.warn('[integritas] PERINGATAN: manifests/plugins.sha256 tidak ditemukan — lanjut dengan MODE AMAN (perintah owner diblokir). Jalankan `node scripts/gen-manifest.js` lalu restart, atau keluar lewat .safemode off ya.')
      enterSafeMode({ rootDir: __dirname, reason: 'manifest integritas plugin tidak ditemukan' })
    } else {
      const shown = [...result.mismatched, ...result.missing, ...result.extra].slice(0, 10)
      console.warn('[integritas] PERINGATAN: ' + result.mismatched.length + ' hash tidak cocok, ' + result.missing.length + ' hilang, ' + result.extra.length + ' tidak ada di manifest. Plugin berikut TIDAK dimuat: ' + shown.join(', ') + ' — bot masuk MODE AMAN.')
      enterSafeMode({ rootDir: __dirname, reason: 'integritas plugin gagal (' + result.reason + ')' })
    }
  }
  __blockedLocal = new Set(result.blockedLocal || [])
  __blockedForeign = new Set(result.blockedForeign || [])
} catch (e) {
  console.warn('[integritas] pemeriksaan gagal (' + (e && e.message ? e.message : e) + ') — lanjut tanpa pemblokiran.')
}
// Penanda mode aman dibaca (juga dari jalan sebelumnya — mode aman hanya
// berakhir lewat persetujuan owner, bukan karena restart).
try { global.__safeMode = require('./lib/safe-mode').readSafeMode({ rootDir: __dirname }) } catch {}

// Plugin Loader (lib/plugin-loader.js) — rekursif, kunci = path relatif
let pluginFolder = path.join(__dirname, 'plugins')
global.plugins = pluginLoader.loadPlugins(pluginFolder, {
  ignore: (key) => {
    if (__blockedLocal.has(key)) {
      console.warn(`[integritas] plugin lokal '${key}' TIDAK dimuat (tidak ada di manifest / hash tidak cocok)`)
      return true
    }
    return false
  },
  onError: (e, key) => { console.error(`gagal memuat plugin '${key}':`, e); try { require('./lib/plugin-debug').recordLoad({ file: key, source: 'local', status: 'failed' }) } catch {} }
})
// Plugin asing (ESM dari repo lain, mis. RTXZY-MD) — lib/plugin-compat.js.
// Tinggal di plugins-foreign/ (di luar plugins/), dimuat berdampingan dan
// TIDAK PERNAH menimpa plugin lama: yang bentrok perintah dilewati dengan
// log peringatan. Folder ini tidak dipantau watcher; ubah plugin asing lalu
// restart bot. Lihat handoff ~/workspace/wabot-adapter-handoff.md.
const pluginCompat = require('./lib/plugin-compat')
const foreignFolder = path.join(__dirname, 'plugins-foreign')
// Fitur C1: plugin asing yang diblokir integritas dikeluarkan dari
// allowlist yang diteruskan ke loader (memakai opsi `manifest` yang
// sudah ada — tidak mengubah lib/plugin-compat.js).
let foreignManifest
try {
  foreignManifest = __blockedForeign.size
    ? [...require('./lib/plugin-compat-manifest').FOREIGN_PLUGIN_ALLOWLIST].filter((k) => !__blockedForeign.has(k))
    : undefined
} catch (e) { foreignManifest = undefined }
const foreign = pluginCompat.loadForeignPlugins(foreignFolder, global.plugins, {
  manifest: foreignManifest,
  onError: (e, key) => { console.error(`gagal memuat plugin asing '${key}':`, e); try { require('./lib/plugin-debug').recordLoad({ file: key, source: 'foreign', status: 'failed' }) } catch {} },
  onSkip: info => { console.warn(`[compat] lewati plugin asing '${info.key}': ${info.reason}`); try { require('./lib/plugin-debug').recordLoad({ file: info.key, source: 'foreign', status: 'skipped' }) } catch {} },
})
Object.assign(global.plugins, foreign.loaded)
console.log(`[compat] plugin asing: ${Object.keys(foreign.loaded).length} dimuat, ${foreign.skipped.length} dilewati`)
// Debug per-plugin: catat status muat awal semua plugin (lokal + asing).
// Kunci = path relatif; source ditentukan dari kunci (isLocal).
for (const [key, plugin] of Object.entries(global.plugins)) {
  try {
    const _dbg = require('./lib/plugin-debug')
    _dbg.recordLoad({ file: key, command: plugin && plugin.command != null ? String(plugin.command) : key, source: _dbg.isLocal(key) ? 'local' : 'foreign', status: plugin && plugin.disabled ? 'disabled' : 'loaded' })
  } catch {}
}
console.log(Object.keys(global.plugins))
global.__pluginsLoaded = true
global.reload = (_event, filename) => {
  let key = pluginLoader.toPluginKey(filename)
  if (!key) return
  let dir = path.join(pluginFolder, key)
  // Fitur C1: tolak muat ulang (watcher) kalau hash file tidak cocok
  // dengan manifest — plugin lama tetap jalan, bot masuk mode aman.
  // File yang dihapus tetap ditangani alur lama di bawah (bukan di sini).
  try {
    const _man = global.__integrityManifest
    if (_man && fs.existsSync(dir)) {
      const _want = _man.get('plugins/' + key)
      const _fail = (why) => {
        console.error(`[integritas] muat ulang '${key}' DITOLAK: ${why}. Jalankan node scripts/gen-manifest.js lalu restart.`)
        try {
          require('./lib/safe-mode').enterSafeMode({ rootDir: __dirname, reason: 'plugin ' + key + ' berubah tanpa manifest baru' })
          global.__safeMode = require('./lib/safe-mode').readSafeMode({ rootDir: __dirname })
        } catch {}
      }
      if (!_want) { _fail('tidak ada di manifest'); return }
      const _hash = require('crypto').createHash('sha256').update(fs.readFileSync(dir)).digest('hex')
      if (_hash !== _want) { _fail('hash tidak cocok dengan manifest'); return }
    }
  } catch (e) {
    // Cek gagal (mis. file sudah dihapus): lanjut ke alur lama di bawah.
  }
  if (dir in require.cache) {
    delete require.cache[dir]
    if (fs.existsSync(dir)) console.info(`re - require plugin '${key}'`)
    else {
      console.warn(`deleted plugin '${key}'`)
      try { require('./lib/plugin-debug').removePlugin(key) } catch {}
      return delete global.plugins[key]
    }
  } else console.info(`requiring new plugin '${key}'`)
  let err = syntaxerror(fs.readFileSync(dir), key)
  if (err) {
    console.error(`syntax error while loading '${key}'\n${err}`)
    try { require('./lib/plugin-debug').recordLoad({ file: key, source: 'local', status: 'failed' }) } catch {}
  }
  else try {
    global.plugins[key] = pluginLoader.normalizePlugin(require(dir))
    // Debug per-plugin: catat muat ulang berhasil.
    try { const _dbg = require('./lib/plugin-debug'); const _p = global.plugins[key]; _dbg.recordLoad({ file: key, command: _p && _p.command != null ? String(_p.command) : key, source: _dbg.isLocal(key) ? 'local' : 'foreign', status: _p && _p.disabled ? 'disabled' : 'loaded' }) } catch {}
  } catch (e) {
    console.error(e)
    try { require('./lib/plugin-debug').recordLoad({ file: key, source: 'local', status: 'failed' }) } catch {}
  } finally {
    global.plugins = Object.fromEntries(Object.entries(global.plugins).sort(([a], [b]) => a.localeCompare(b)))
  }
}
Object.freeze(global.reload)
pluginLoader.watchPlugins(pluginFolder, global.reload)
if (opts['test']) global.reloadHandler()



// Quick Test
async function _quickTest() {
  let test = await Promise.all([
    cp.spawn('ffmpeg', ['-version']),
    cp.spawn('ffprobe', ['-version']),
    cp.spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-filter_complex', 'color', '-frames:v', '1', '-f', 'webp', '-']),
    cp.spawn('convert', ['-version']),
    cp.spawn('magick', ['-version']),
    cp.spawn('gm', ['-version']),
  ].map(p => {
    return Promise.race([
      new Promise(resolve => {
        p.on('close', code => {
          resolve(code !== 127)
        })
      }),
      new Promise(resolve => {
        p.on('error', _ => resolve(false))
      })
    ])
  }))
  let [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm] = test
  console.log(test)
  let s = global.support = {
    ffmpeg,
    ffprobe,
    ffmpegWebp,
    convert,
    magick,
    gm
  }
  require('./lib/sticker').support = s
  Object.freeze(global.support)

  if (!s.ffmpeg) console.warn('Please install ffmpeg for sending videos (pkg install ffmpeg)')
  if (s.ffmpeg && !s.ffmpegWebp) console.warn('Stickers may not animated without libwebp on ffmpeg (--enable-ibwebp while compiling ffmpeg)')
  if (!s.convert && !s.magick && !s.gm) console.warn('Stickers may not work without imagemagick if libwebp on ffmpeg doesnt isntalled (pkg install imagemagick)')
}

_quickTest()
  .then(() => console.info('Quick Test Done'))
  .catch(console.error)
