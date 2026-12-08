// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autobc.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autobc.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autobc.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Auto-broadcast terjadwal ke channel WA owner (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

let timer = null
let current = null
const MIN_MINUTES = 10
function target() { return loadState()['channel:default'] || '' }
async function sendBC(conn, text) {
  const sock = conn?.sock || conn
  const t = target()
  if (!t) throw new Error('channel tujuan belum diset — pakai .autobc set <url/jid channel> atau .setchannel')
  if (typeof sock.sendMessage !== 'function') throw new Error('socket bot tidak bisa mengirim pesan')
  await sock.sendMessage(t, { text: String(text) })
  return t
}
async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    if (act === 'set') {
      const v = (rest[0] || '').trim()
      if (!v) return m.reply(`Pakai: ${usedPrefix}autobc set <url channel atau JID newsletter>\nContoh: ${usedPrefix}autobc set https://whatsapp.com/channel/0029Vb...`)
      let jid = v
      if (/whatsapp\.com\/channel\//i.test(v)) {
        const code = v.split('whatsapp.com/channel/')[1].split(/[?#\s]/)[0]
        const sock = conn?.sock || conn
        if (typeof sock.newsletterMetadata === 'function') {
          const meta = await sock.newsletterMetadata('invite', code)
          if (meta?.id) jid = meta.id
        }
        if (jid === v) jid = code
      }
      setKey('channel:default', jid)
      return m.reply(`✅ Channel tujuan auto-broadcast: ${jid}`)
    }
    if (act === 'status' || !act) {
      return m.reply(`📣 *Auto-Broadcast Channel*\nTarget: ${target() || '(belum diset)'}\nStatus: ${timer ? '🟢 AKTIF — tiap ' + current.minutes + ' menit' : '⚪ MATI'}\n${current ? 'Teks: ' + current.text.slice(0, 120) : ''}\n\nPerintah: ${usedPrefix}autobc on <menit≥10> <teks> · ${usedPrefix}autobc off · ${usedPrefix}autobc now <teks>`)
    }
    if (act === 'off') {
      if (timer) { clearInterval(timer); timer = null; current = null }
      return m.reply('✅ Auto-broadcast dimatikan.')
    }
    if (act === 'now') {
      const msg = rest.join(' ').trim()
      if (!msg) return m.reply(`Pakai: ${usedPrefix}autobc now <teks>`)
      const t = await sendBC(conn, msg)
      return m.reply(`✅ Broadcast terkirim ke ${t}.`)
    }
    if (act === 'on') {
      const minutes = parseInt(rest[0], 10)
      const msg = rest.slice(1).join(' ').trim()
      if (!minutes || minutes < MIN_MINUTES) return m.reply(`Interval minimal ${MIN_MINUTES} menit (anti-spam).\nPakai: ${usedPrefix}autobc on <menit> <teks>`)
      if (!msg) return m.reply(`Teks broadcast wajib diisi.\nPakai: ${usedPrefix}autobc on ${minutes} <teks>`)
      if (!target()) return m.reply('Channel tujuan belum diset — pakai ' + usedPrefix + 'autobc set <url/jid channel> dulu.')
      if (timer) clearInterval(timer)
      current = { minutes, text: msg }
      timer = setInterval(async () => { try { await sendBC(conn, msg) } catch (e) { console.error('[autobc]', e?.message || e) } }, minutes * 60000)
      return m.reply(`✅ Auto-broadcast AKTIF: tiap ${minutes} menit ke ${target()}.\nMatikan: ${usedPrefix}autobc off`)
    }
    return m.reply(`Pakai: ${usedPrefix}autobc on <menit≥10> <teks> | ${usedPrefix}autobc off | ${usedPrefix}autobc status | ${usedPrefix}autobc now <teks> | ${usedPrefix}autobc set <channel>`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autobc',
  alias: ["autobcchannel", "autobcsaluran", "autobroadcast", "autobroadcastchannel", "autosaluran", 'tbc', 'tbcs', 'tbrd', 'aul', 'tsl'],
  category: 'owner',
  description: 'Auto-broadcast terjadwal ke channel WA owner (owner only)',
  usage: '.autobc on <menit> <teks> | .autobc now <teks>',
  isOwner: true,
}
handler.command = ["autobc", "autobcchannel", "autobcsaluran", "autobroadcast", "autobroadcastchannel", "autosaluran", "aul", "tbc", "tbcs", "tbrd", "tsl"]
handler.help = ["autobc on <menit> <teks>", "autobc off", "autobc status", "autobc now <teks>", "autobc set <url/jid channel>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler