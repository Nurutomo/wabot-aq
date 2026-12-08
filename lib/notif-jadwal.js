'use strict'
/**
 * Penjadwal pengingat makan & tidur (notifmakan / notiftidur) — lib bersama.
 * Diadaptasi dari xorizn-bot (ISC) src/engine/zenith/src/lib/zenith-notif-scheduler.js
 * — Stage 9 Batch C, 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Dependensi `cron` (paket tidak ada di target) diganti ticker setInterval
 *   30 detik (pola yang sama dipakai plugins/group/mutegc.js); tanpa npm install.
 * - Store `db.setting('notifMakan'/'notifTidur')` xorizn diganti
 *   `global.db.data.notifMakan` / `global.db.data.notifTidur` (lowdb target),
 *   kunci `${sender}_${chatJid}` dipertahankan.
 * - `initNotifScheduler(sock)` diganti `ensureTicker()` yang memakai
 *   `(global.conn.sock || global.conn)` saat tick (pola rawSock target).
 * - Template pesan MAKAN/TIDUR + parseJadwal + getMealLabel verbatim.
 * - PERHATIAN: seperti sumber, pesan pengingat di grup me-mention SEMUA
 *   peserta grup (bukan hanya yang mengatur pengingat).
 */

const TZ = 'Asia/Jakarta'

const MAKAN_MESSAGES = [
  '🍽️ *Waktunya makan {label}!*\n\n⏰ *{jam} WIB*\n\nJangan skip makan ya, tubuh butuh asupan energi biar tetap produktif 💪\n{menu}\n\n📌 _Diatur oleh @{sender}_',
  '🥗 *Heyy @{sender}, udah jam {jam} nih!*\n\nSaatnya isi perut dulu 🍛\nMakan yang bergizi biar badan tetap fit!{menu}',
  '🍜 *Reminder makan {label}*\n\n⏰ *{jam} WIB*\n\nPerut kosong bikin mood jelek lho 😤\nYuk makan dulu sebelum lanjut aktivitas{menu}\n\n📌 _Diatur oleh @{sender}_',
  '🍜 *MAKAN DULU WOYY @{sender}*\n\n⏰ Udah jam *{jam}*{menu}',
]

const TIDUR_MESSAGES = [
  '🌙 *Waktunya istirahat!*\n\n⏰ *{jam} WIB*\n\nTaruh HP-nya, pejamkan mata 😴\nTidur cukup bikin otak fresh buat besok!\n_Selamat malam_ 🌟\n\n📌 _Diatur oleh @{sender}_',
  '💤 *Udah jam {jam} nih @{sender}!*\n\nYuk istirahat, jangan begadang terus 🛏️\nKesehatan itu investasi paling berharga\n_Mimpi indah ya_ ✨',
  '😴 *Reminder tidur malam*\n\n⏰ *{jam} WIB*\n\nLayar HP itu musuh tidur nyenyak 📵\nMatikan notifikasi dan rebahan sekarang!\n_Good night_ 🌜\n\n📌 _Diatur oleh @{sender}_',
  '*TURU WOYY @{sender}*\n\n⏰ Udah jam *{jam}*',
]

function getRandomMessage(templates, jam, menu, label, senderJid) {
  const idx = Math.floor(Math.random() * templates.length)
  const senderMention = senderJid ? senderJid.split('@')[0] : ''
  return templates[idx]
    .replace(/\{jam\}/g, jam)
    .replace(/\{label\}/g, label || '')
    .replace(/\{menu\}/g, menu ? `🍴 _${menu}_` : '')
    .replace(/\{sender\}/g, senderMention)
    .trim()
}

function getMealLabel(jam) {
  const hour = parseInt(jam.split(':')[0], 10)
  if (hour >= 4 && hour < 10) return 'pagi'
  if (hour >= 10 && hour < 15) return 'siang'
  if (hour >= 15 && hour < 18) return 'sore'
  return 'malam'
}

function store(type) {
  if (!global.db || !global.db.data) return null
  const key = type === 'makan' ? 'notifMakan' : 'notifTidur'
  if (!global.db.data[key] || typeof global.db.data[key] !== 'object') global.db.data[key] = {}
  return global.db.data[key]
}

function getNotifKey(sender, chatJid) {
  return `${sender}_${chatJid}`
}

function setNotifMakan(sender, chatJid, jadwal, menu) {
  const data = store('makan')
  if (!data) return null
  const key = getNotifKey(sender, chatJid)
  data[key] = {
    sender, chatJid, jadwal,
    menu: menu || '',
    enabled: true,
    lastSent: (data[key] && data[key].lastSent) || {},
    createdAt: (data[key] && data[key].createdAt) || Date.now(),
  }
  return data[key]
}

function setNotifTidur(sender, chatJid, jadwal) {
  const data = store('tidur')
  if (!data) return null
  const key = getNotifKey(sender, chatJid)
  data[key] = {
    sender, chatJid, jadwal,
    enabled: true,
    lastSent: (data[key] && data[key].lastSent) || {},
    createdAt: (data[key] && data[key].createdAt) || Date.now(),
  }
  return data[key]
}

function toggleNotif(type, sender, chatJid, enabled) {
  const data = store(type)
  if (!data) return null
  const key = getNotifKey(sender, chatJid)
  if (!data[key]) return null
  data[key].enabled = enabled
  return data[key]
}

function getNotif(type, sender, chatJid) {
  const data = store(type)
  if (!data) return null
  return data[getNotifKey(sender, chatJid)] || null
}

function deleteNotif(type, sender, chatJid) {
  const data = store(type)
  if (!data) return false
  const key = getNotifKey(sender, chatJid)
  if (!data[key]) return false
  delete data[key]
  return true
}

function parseJadwal(input) {
  const times = String(input || '').split(',').map(t => t.trim()).filter(Boolean)
  const valid = []
  for (const t of times) {
    const match = t.match(/^(\d{1,2})[.:](\d{2})$/)
    if (!match) continue
    const h = parseInt(match[1], 10)
    const m = parseInt(match[2], 10)
    if (h < 0 || h > 23 || m < 0 || m > 59) continue
    valid.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
  }
  return [...new Set(valid)].sort()
}

function cleanOldSentKeys(lastSent) {
  const keys = Object.keys(lastSent)
  if (keys.length <= 20) return
  const sorted = keys.sort()
  const toRemove = sorted.slice(0, sorted.length - 10)
  for (const k of toRemove) delete lastSent[k]
}

function rawSock() {
  const c = global.conn
  return (c && c.sock) || c || null
}

async function processEntry(entry, jam, type, dateStr) {
  const lastSent = entry.lastSent || {}
  const sentKey = `${jam}_${dateStr}`
  if (lastSent[sentKey]) return
  const sock = rawSock()
  if (!sock || typeof sock.sendMessage !== 'function') return
  try {
    const templates = type === 'makan' ? MAKAN_MESSAGES : TIDUR_MESSAGES
    const label = type === 'makan' ? getMealLabel(jam) : ''
    const menu = entry.menu || ''
    const text = getRandomMessage(templates, jam, menu, label, entry.sender)
    const isGroup = String(entry.chatJid || '').endsWith('@g.us')
    let mentions = [entry.sender]
    if (isGroup) {
      try {
        const meta = await sock.groupMetadata(entry.chatJid)
        const participants = (meta.participants || []).map(p => p.jid || p.id).filter(Boolean)
        mentions = [...new Set([entry.sender, ...participants])]
      } catch {}
    }
    await sock.sendMessage(entry.chatJid, { text, mentions })
    lastSent[sentKey] = true
    entry.lastSent = lastSent
    cleanOldSentKeys(lastSent)
  } catch (e) {
    console.warn('[notif-jadwal] gagal kirim alarm', type, entry.chatJid, jam, (e && e.message) || e)
  }
}

function tick() {
  try {
    if (!global.db || !global.db.data) return
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: TZ }))
    const jam = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const dateStr = now.toISOString().slice(0, 10)
    for (const type of ['makan', 'tidur']) {
      const data = store(type)
      if (!data) continue
      for (const entry of Object.values(data)) {
        if (!entry || !entry.enabled || !Array.isArray(entry.jadwal)) continue
        if (!entry.jadwal.includes(jam)) continue
        processEntry(entry, jam, type, dateStr).catch(() => {})
      }
    }
  } catch (e) {
    console.warn('[notif-jadwal] tick gagal:', (e && e.message) || e)
  }
}

// Satu ticker untuk semua alarm (dibuat sekali; reload plugin tidak menumpuk).
function ensureTicker() {
  if (global._notifJadwalTimer) return
  global._notifJadwalTimer = setInterval(tick, 30000)
  if (global._notifJadwalTimer.unref) global._notifJadwalTimer.unref()
}
ensureTicker()

module.exports = {
  MAKAN_MESSAGES,
  TIDUR_MESSAGES,
  getRandomMessage,
  getMealLabel,
  setNotifMakan,
  setNotifTidur,
  toggleNotif,
  getNotif,
  deleteNotif,
  parseJadwal,
  ensureTicker,
}
