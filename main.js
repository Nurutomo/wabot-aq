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

global.prefix = new RegExp('^[' + (opts['prefix'] || '‎xzXZ/i!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-').replace(/[|\\{}()[\]^$+*?.\-\^]/g, '\\$&') + ']')

global.db = new Low(
  /https?:\/\//.test(opts['db'] || '') ?
    new cloudDBAdapter(opts['db']) :
    new JSONFile(`${opts._[0] ? opts._[0] + '_' : ''}database.json`)
)
global.DATABASE = global.db // Backwards Compatibility

/**
 * Nomor untuk metode pairing code, mis. `node . --pairing 6285178964685`.
 * Tanpa opsi ini bot memakai QR seperti biasa.
 */
const pairingPhone = opts['pairing'] || opts['pairing-code'] || process.env.WA_PAIRING_NUMBER || ''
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
// API lokal pengganti layanan yang sudah mati (lihat lib/localapi.js)
require('./lib/localapi').start(global.localAPIPort)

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
    authDir,
    logger: console,
    onQR: qr => generate(qr, { small: false }),
    onPairingCode: (code, phone) => {
      console.log('\n==================================================')
      console.log('  KODE PAIRING WHATSAPP untuk +' + phone)
      console.log('  ' + code)
      console.log('  Masukkan di WhatsApp > Perangkat tertaut >')
      console.log('  Tautkan dengan nomor telepon.')
      console.log('==================================================\n')
      try {
        fs.writeFileSync(path.join(__dirname, 'pairing-code.txt'), code + '\n')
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
  conn.on('open', () => {
    global.timestamp.connect = new Date
    reconnectAttempt = 0
    console.log('[wa] terhubung sebagai', conn.user.jid)
  })
  global.reloadHandler()
}

if (!opts['test']) startConnection().catch(e => {
  console.error('[wa] gagal memulai koneksi:', e)
})

// Plugin Loader (lib/plugin-loader.js) — rekursif, kunci = path relatif
let pluginFolder = path.join(__dirname, 'plugins')
global.plugins = pluginLoader.loadPlugins(pluginFolder, {
  onError: (e, key) => console.error(`gagal memuat plugin '${key}':`, e)
})
// Plugin asing (ESM dari repo lain, mis. RTXZY-MD) — lib/plugin-compat.js.
// Tinggal di plugins-foreign/ (di luar plugins/), dimuat berdampingan dan
// TIDAK PERNAH menimpa plugin lama: yang bentrok perintah dilewati dengan
// log peringatan. Folder ini tidak dipantau watcher; ubah plugin asing lalu
// restart bot. Lihat handoff ~/workspace/wabot-adapter-handoff.md.
const pluginCompat = require('./lib/plugin-compat')
const foreignFolder = path.join(__dirname, 'plugins-foreign')
const foreign = pluginCompat.loadForeignPlugins(foreignFolder, global.plugins, {
  onError: (e, key) => console.error(`gagal memuat plugin asing '${key}':`, e),
  onSkip: info => console.warn(`[compat] lewati plugin asing '${info.key}': ${info.reason}`),
})
Object.assign(global.plugins, foreign.loaded)
console.log(`[compat] plugin asing: ${Object.keys(foreign.loaded).length} dimuat, ${foreign.skipped.length} dilewati`)
console.log(Object.keys(global.plugins))
global.reload = (_event, filename) => {
  let key = pluginLoader.toPluginKey(filename)
  if (!key) return
  let dir = path.join(pluginFolder, key)
  if (dir in require.cache) {
    delete require.cache[dir]
    if (fs.existsSync(dir)) console.info(`re - require plugin '${key}'`)
    else {
      console.warn(`deleted plugin '${key}'`)
      return delete global.plugins[key]
    }
  } else console.info(`requiring new plugin '${key}'`)
  let err = syntaxerror(fs.readFileSync(dir), key)
  if (err) console.error(`syntax error while loading '${key}'\n${err}`)
  else try {
    global.plugins[key] = pluginLoader.normalizePlugin(require(dir))
  } catch (e) {
    console.error(e)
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
