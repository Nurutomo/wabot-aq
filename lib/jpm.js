// lib/jpm.js — Penyimpanan + helper bersama keluarga JPM (Jasa Pesan Massal).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari:
//   - HITOSHIMD-V4 (© Kureza MD): library/jpm.js, library/jpmScheduler.js,
//     library/jpmUtils.js — store JSON job Auto JPM + scheduler + parser durasi.
//   - xorizn-bot (ISC): src/engine/aurora/src/lib/jpmHelper.js — fetchGroupsSafe
//     (cache 60 detik + retry 3x dengan jeda 3/6/12 detik).
// Perbedaan dari sumber:
//   - Satu store JSON (lib/jpm.json) untuk SEMUA fitur JPM target: jobs Auto JPM,
//     blacklist JPM manual, blacklist Auto JPM, dan delay antar grup — supaya
//     blacklistjpm/blautojpm/setdelayjpm yang terpisah benar-benar dipakai oleh
//     pengirim (jpm/autojpm/runjpm), bukan sekadar tersimpan.
//   - sendJPMJob sumber (HITOSHI) tidak punya jeda antar grup dan tidak
//     memfilter blacklist; di sini jeda (default 5000 ms, dari setdelayjpm)
//     dan filter blacklist diterapkan di setiap pengiriman.
//   - Scheduler tetap pola sumber: setInterval 20 detik, dijaga sekali jalan,
//     hanya kirim bila enabled && running; dimulai saat owner menjalankan
//     perintah autojpm (bot tidak me-restart sendiri).
//   - Tanpa dependensi baru, tanpa API key. Owner-only (rowner) di semua plugin.
// RISIKO: broadcast massal ke banyak grup bisa membuat nomor bot dibatasi oleh
// WhatsApp. Delay default 5 detik/grup dan blacklist ada untuk menguranginya;
// owner tetap bertanggung jawab atas isi dan frekuensi broadcast.
const fs = require('fs')
const path = require('path')

const DB_PATH = path.join(__dirname, 'jpm.json')

function defaultData() {
  return {
    enabled: false,
    running: false,
    target: 'all', // 'all' atau array JID grup
    interval: 60 * 60 * 1000,
    intervalLabel: '1 jam',
    jobs: [],
    blacklist: [], // grup yang dikecualikan dari JPM manual (jpm/jpmht/jpmupdate)
    autoBlacklist: [], // grup yang dikecualikan dari Auto JPM (autojpm/runjpm)
    delay: 5000 // jeda antar grup (ms), diatur .setdelayjpm, range 1000-30000
  }
}

function loadJPM() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = defaultData()
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2))
      return initial
    }
    const data = JSON.parse(fs.readFileSync(DB_PATH))
    if (!Array.isArray(data.jobs)) data.jobs = []
    if (typeof data.enabled !== 'boolean') data.enabled = false
    if (typeof data.running !== 'boolean') data.running = false
    if (!data.target) data.target = 'all'
    if (typeof data.interval !== 'number' || data.interval <= 0) data.interval = 60 * 60 * 1000
    if (!data.intervalLabel) data.intervalLabel = '1 jam'
    if (!Array.isArray(data.blacklist)) data.blacklist = []
    if (!Array.isArray(data.autoBlacklist)) data.autoBlacklist = []
    if (typeof data.delay !== 'number' || data.delay < 0) data.delay = 5000
    return data
  } catch (e) {
    return defaultData()
  }
}

function saveJPM(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2))
  return data
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
}

function addJob(text, createdBy, media) {
  const db = loadJPM()
  const job = {
    id: genId(),
    text,
    createdAt: Date.now(),
    createdBy: createdBy || null,
    lastRun: null,
    nextRun: Date.now() + db.interval,
    image: media && media.data ? media.data : null,
    mimetype: media && media.mimetype ? media.mimetype : null
  }
  db.jobs.push(job)
  if (!db.target) db.target = 'all'
  saveJPM(db)
  return job
}

function getJob(id) {
  const db = loadJPM()
  return db.jobs.find(j => j.id === id)
}

function deleteJob(id) {
  const db = loadJPM()
  const before = db.jobs.length
  db.jobs = db.jobs.filter(j => j.id !== id)
  saveJPM(db)
  return db.jobs.length < before
}

function deleteAllJobs() {
  const db = loadJPM()
  db.jobs = []
  saveJPM(db)
  return db
}

function setEnabled(value) {
  const db = loadJPM()
  db.enabled = !!value
  if (!db.enabled) db.running = false
  saveJPM(db)
  return db
}

function setRunning(value) {
  const db = loadJPM()
  db.running = !!value
  saveJPM(db)
  return db
}

function setTarget(target) {
  const db = loadJPM()
  db.target = target
  saveJPM(db)
  return db
}

function setJPMInterval(ms, label) {
  const db = loadJPM()
  db.interval = ms
  db.intervalLabel = label
  db.jobs.forEach(job => { job.nextRun = (job.lastRun || Date.now()) + ms })
  saveJPM(db)
  return db
}

function addTargetGroup(groupId) {
  const db = loadJPM()
  if (!Array.isArray(db.target)) db.target = []
  if (!db.target.includes(groupId)) db.target.push(groupId)
  saveJPM(db)
  return db
}

function delTargetGroup(groupId) {
  const db = loadJPM()
  if (Array.isArray(db.target)) db.target = db.target.filter(g => g !== groupId)
  saveJPM(db)
  return db
}

function touchJobRun(id, nextRun) {
  const db = loadJPM()
  const job = db.jobs.find(j => j.id === id)
  if (job) {
    job.lastRun = Date.now()
    job.nextRun = nextRun
  }
  saveJPM(db)
  return db
}

// --- Blacklist & delay (dipakai plugin blacklistjpm / blautojpm / setdelayjpm) ---
function getBlacklist() { return loadJPM().blacklist || [] }
function setBlacklist(list) {
  const db = loadJPM()
  db.blacklist = list
  saveJPM(db)
  return db
}
function getAutoBlacklist() { return loadJPM().autoBlacklist || [] }
function setAutoBlacklist(list) {
  const db = loadJPM()
  db.autoBlacklist = list
  saveJPM(db)
  return db
}
function getDelay() { return loadJPM().delay ?? 5000 }
function setDelay(ms) {
  const db = loadJPM()
  db.delay = ms
  saveJPM(db)
  return db
}

// --- Parser durasi & humanize (HITOSHI jpmUtils, verbatim kecuali label) ---
const UNIT_MS = {
  detik: 1000, dtk: 1000, second: 1000, sec: 1000, s: 1000,
  menit: 60 * 1000, mnt: 60 * 1000, minute: 60 * 1000, min: 60 * 1000, mn: 60 * 1000, m: 60 * 1000,
  jam: 60 * 60 * 1000, jm: 60 * 60 * 1000, hour: 60 * 60 * 1000, hr: 60 * 60 * 1000, h: 60 * 60 * 1000, j: 60 * 60 * 1000,
  hari: 24 * 60 * 60 * 1000, day: 24 * 60 * 60 * 1000, d: 24 * 60 * 60 * 1000
}

function parseDurationToken(args) {
  if (!args || args.length === 0) return null
  const first = args[0]
  const combined = first.match(/^(\d+(?:\.\d+)?)([a-zA-Z]+)$/)
  if (combined) {
    const num = parseFloat(combined[1])
    const unitRaw = combined[2].toLowerCase()
    const unitMs = UNIT_MS[unitRaw]
    if (unitMs && num > 0) return { ms: Math.round(num * unitMs), label: `${num} ${unitRaw}`, consumed: 1 }
  }
  const onlyNum = first.match(/^(\d+(?:\.\d+)?)$/)
  if (onlyNum && args.length >= 2) {
    const num = parseFloat(onlyNum[1])
    const unitRaw = args[1].toLowerCase()
    const unitMs = UNIT_MS[unitRaw]
    if (unitMs && num > 0) return { ms: Math.round(num * unitMs), label: `${num} ${unitRaw}`, consumed: 2 }
  }
  return null
}

function humanizeMs(ms) {
  if (ms <= 0) return '0 detik'
  if (ms < 60 * 1000) return `${Math.round(ms / 1000)} detik`
  if (ms < 60 * 60 * 1000) return `${Math.round(ms / (60 * 1000))} menit`
  if (ms < 24 * 60 * 60 * 1000) return `${(ms / (60 * 60 * 1000)).toFixed(1)} jam`
  return `${(ms / (24 * 60 * 60 * 1000)).toFixed(1)} hari`
}

// --- Ambil daftar grup (xorizn jpmHelper, verbatim) ---
const CACHE_TTL = 60000
const MAX_RETRIES = 3
const RETRY_DELAYS = [3000, 6000, 12000]

let cachedGroups = null
let cacheTimestamp = 0

async function fetchGroupsSafe(sock) {
  const now = Date.now()
  if (cachedGroups && (now - cacheTimestamp) < CACHE_TTL) return cachedGroups
  global.isFetchingGroups = true
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const result = await sock.groupFetchAllParticipating()
      cachedGroups = result
      cacheTimestamp = Date.now()
      global.isFetchingGroups = false
      return result
    } catch (err) {
      const isRateLimit = err.message?.includes('rate') ||
        err.message?.includes('limit') ||
        err.message?.includes('429') ||
        err.output?.statusCode === 429
      if (isRateLimit && attempt < MAX_RETRIES - 1) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS[attempt]))
        continue
      }
      global.isFetchingGroups = false
      throw err
    }
  }
  global.isFetchingGroups = false
  throw new Error('Gagal fetch groups setelah beberapa percobaan')
}

function clearGroupCache() {
  cachedGroups = null
  cacheTimestamp = 0
}

// Daftar grup target setelah filter: target 'all'/array + blacklist.
// opts.blacklist: array JID yang dikecualikan (default: blacklist JPM manual).
async function resolveTargetGroups(sock, target, opts = {}) {
  const allGroups = await fetchGroupsSafe(sock)
  const groupIds = Object.keys(allGroups || {})
  const blacklist = opts.blacklist || []
  let ids
  if (!Array.isArray(target) || target.length === 0) {
    if (target === 'all' || !Array.isArray(target)) ids = groupIds
    else ids = []
  } else {
    ids = groupIds.filter(id => target.includes(id))
  }
  return ids.filter(id => !blacklist.includes(id))
}

// Kirim satu job Auto JPM ke grup target, dengan jeda antar grup + filter
// autoBlacklist. Dipakai .runjpm dan scheduler. Mengembalikan {sukses, gagal, total}.
async function sendJPMJob(sock, job, target, opts = {}) {
  const db = loadJPM()
  const delay = opts.delay ?? db.delay ?? 5000
  const blacklist = opts.blacklist ?? db.autoBlacklist ?? []
  const groupIds = await resolveTargetGroups(sock, target, { blacklist })
  let sukses = 0
  let gagal = 0
  for (const groupId of groupIds) {
    try {
      if (job.image) {
        await sock.sendMessage(groupId, {
          image: Buffer.from(job.image, 'base64'),
          mimetype: job.mimetype || 'image/jpeg',
          caption: job.text
        })
      } else {
        await sock.sendMessage(groupId, { text: job.text })
      }
      sukses++
    } catch (e) {
      gagal++
    }
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay))
  }
  return { sukses, gagal, total: groupIds.length }
}

let intervalStarted = false

function startJPMScheduler(sock) {
  if (intervalStarted) return
  intervalStarted = true
  setInterval(async () => {
    try {
      const db = loadJPM()
      if (!db.enabled || !db.running) return
      if (!Array.isArray(db.jobs) || db.jobs.length === 0) return
      const now = Date.now()
      for (const job of db.jobs) {
        if (now >= job.nextRun) {
          const nextRun = now + (db.interval || 60 * 60 * 1000)
          touchJobRun(job.id, nextRun)
          sendJPMJob(sock, job, db.target).catch(() => {})
        }
      }
    } catch (e) {
      console.log('[AUTO JPM] Scheduler error:', e.message)
    }
  }, 20 * 1000)
}

module.exports = {
  loadJPM, saveJPM, genId, addJob, getJob, deleteJob, deleteAllJobs,
  setEnabled, setRunning, setTarget, setJPMInterval,
  addTargetGroup, delTargetGroup, touchJobRun,
  getBlacklist, setBlacklist, getAutoBlacklist, setAutoBlacklist,
  getDelay, setDelay,
  parseDurationToken, humanizeMs,
  fetchGroupsSafe, clearGroupCache, resolveTargetGroups,
  sendJPMJob, startJPMScheduler
}
