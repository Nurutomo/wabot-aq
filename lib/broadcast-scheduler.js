// lib/broadcast-scheduler.js — Penyimpanan + scheduler broadcast terjadwal (owner).
// Dibuat Stage 15 Batch B (2026-11-29) untuk plugins/owner/schedulebroadcast.js,
// adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/owner/schedulebroadcast.js
// yang lib-nya (broadcastScheduler) tidak ikut dalam batch.
// Pola store JSON + scheduler dijaga-sekali-jalan meniru lib/jpm.js (Stage 8):
// - store: lib/broadcast-schedule.json { tasks: [] }
// - scheduler: setInterval 20 detik, dimulai saat owner menjalankan perintah
//   .scbc apa pun; hanya hidup selama proses bot jalan — setelah restart,
//   jalankan sekali perintah .scbc apa pun untuk menghidupkannya lagi.
// - kirim memakai socket mentah yang diberikan saat start (rawSock(conn)).
// - target: 'grup' (semua grup, kecuali blacklist JPM), 'user' (semua user
//   terdaftar di database), 'all' (grup + user). Jeda antar kirim 4 detik.
// RISIKO: broadcast massal bisa membuat nomor bot dibatasi WhatsApp.
// Owner bertanggung jawab atas isi dan frekuensi broadcast.
const fs = require('fs')
const path = require('path')

const DB_PATH = path.join(__dirname, 'broadcast-schedule.json')
const TICK_MS = 20 * 1000
const SEND_DELAY_MS = 4000

function defaultData() {
  return { tasks: [] }
}

function loadSchedule() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      const initial = defaultData()
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2))
      return initial
    }
    const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'))
    if (!Array.isArray(data.tasks)) data.tasks = []
    return data
  } catch (e) {
    return defaultData()
  }
}

function saveSchedule(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2))
  } catch (e) {
    console.error('[scbc] gagal simpan jadwal:', e.message)
  }
}

function genId() {
  return 'bcsched_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
}

function addScheduledBroadcast({ text, targetType, repeat, hour, minute, runAt, media }) {
  const db = loadSchedule()
  const task = {
    id: genId(),
    text: text || '',
    targetType,
    repeat: !!repeat,
    hour: hour == null ? null : hour,
    minute: minute == null ? null : minute,
    runAt,
    media: media || null,
    runCount: 0,
    createdAt: Date.now(),
  }
  db.tasks.push(task)
  saveSchedule(db)
  return task
}

function cancelScheduledBroadcast(id) {
  const db = loadSchedule()
  const before = db.tasks.length
  db.tasks = db.tasks.filter(t => t.id !== id)
  if (db.tasks.length === before) return false
  saveSchedule(db)
  return true
}

function getScheduledBroadcasts() {
  return loadSchedule().tasks
}

function touchRun(task, nextRunAt) {
  const db = loadSchedule()
  const found = db.tasks.find(t => t.id === task.id)
  if (!found) return
  found.runCount = (found.runCount || 0) + 1
  if (nextRunAt) found.runAt = nextRunAt
  saveSchedule(db)
}

function removeTask(id) {
  const db = loadSchedule()
  db.tasks = db.tasks.filter(t => t.id !== id)
  saveSchedule(db)
}

function jpmBlacklist() {
  try {
    const jpm = JSON.parse(fs.readFileSync(path.join(__dirname, 'jpm.json'), 'utf8'))
    return Array.isArray(jpm.blacklist) ? jpm.blacklist : []
  } catch (e) {
    return []
  }
}

function mediaContent(media) {
  if (!media || !media.data) return { text: '' }
  const buf = Buffer.from(media.data, 'base64')
  const mime = media.mimetype || ''
  if (mime.startsWith('image/')) return { image: buf, mimetype: mime, caption: undefined }
  if (mime.startsWith('video/')) return { video: buf, mimetype: mime, caption: undefined }
  return { document: buf, mimetype: mime || 'application/octet-stream', fileName: media.fileName || 'file' }
}

async function sendBroadcast(sock, task) {
  const text = task.text || ''
  const targets = []
  if (task.targetType === 'grup' || task.targetType === 'all') {
    try {
      const groups = await sock.groupFetchAllParticipating()
      const blacklist = jpmBlacklist()
      for (const id of Object.keys(groups || {})) {
        if (!blacklist.includes(id)) targets.push(id)
      }
    } catch (e) {
      console.error('[scbc] gagal ambil daftar grup:', e.message)
    }
  }
  if (task.targetType === 'user' || task.targetType === 'all') {
    try {
      const users = (global.db && global.db.data && global.db.data.users) || {}
      for (const jid of Object.keys(users)) {
        if (jid.endsWith('@s.whatsapp.net')) targets.push(jid)
      }
    } catch (e) {
      console.error('[scbc] gagal ambil daftar user:', e.message)
    }
  }
  let sent = 0
  let failed = 0
  for (const jid of targets) {
    try {
      const content = mediaContent(task.media)
      if (content.image || content.video || content.document) {
        if (text) content.caption = text
        await sock.sendMessage(jid, content)
      } else if (text) {
        await sock.sendMessage(jid, { text })
      } else {
        failed++
        continue
      }
      sent++
    } catch (e) {
      failed++
    }
    if (SEND_DELAY_MS > 0) await new Promise(resolve => setTimeout(resolve, SEND_DELAY_MS))
  }
  return { sent, failed, total: targets.length }
}

let intervalStarted = false

function startScheduler(sock) {
  if (intervalStarted) return
  intervalStarted = true
  setInterval(async () => {
    try {
      const tasks = getScheduledBroadcasts()
      if (!tasks.length) return
      const now = Date.now()
      for (const task of tasks) {
        if (!task.runAt || now < task.runAt) continue
        try {
          await sendBroadcast(sock, task)
        } catch (e) {
          console.error('[scbc] gagal kirim jadwal', task.id + ':', e.message)
        }
        if (task.repeat) {
          const next = new Date(task.runAt)
          next.setDate(next.getDate() + 1)
          touchRun(task, next.getTime())
        } else {
          touchRun(task)
          removeTask(task.id)
        }
      }
    } catch (e) {
      console.error('[scbc] scheduler error:', e.message)
    }
  }, TICK_MS)
}

module.exports = {
  addScheduledBroadcast,
  cancelScheduledBroadcast,
  getScheduledBroadcasts,
  startScheduler,
}
