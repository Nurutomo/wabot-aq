// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-block.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-block.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-block.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Blokir/buka blokir nomor via WhatsApp (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function blocked() { return getKey('block2:list', []) }
function saveBlocked(l) { setKey('block2:list', l) }
async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, a] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  try {
    const sock = conn?.sock || conn
    if (act === 'list' || !act) {
      const l = blocked()
      if (!l.length) return m.reply('📋 Belum ada nomor yang diblokir lewat .block2.\nPakai: ' + usedPrefix + 'block2 <nomor>')
      return m.reply('🚫 *Diblokir via block2:*\n' + l.map((x) => `• ${x.num}`).join('\n'))
    }
    if (act === 'unblock' && a) {
      const num = normNum(a)
      if (typeof sock.updateBlockStatus === 'function') await sock.updateBlockStatus(num + '@s.whatsapp.net', 'unblock')
      saveBlocked(blocked().filter((x) => x.num !== num))
      return m.reply(`✅ Blokir ${num} dibuka.`)
    }
    const num = normNum(sub)
    if (!num || num.length < 10) return m.reply(`Pakai: ${usedPrefix}block2 <nomor>\nContoh: ${usedPrefix}block2 6281234567890\nBuka blokir: ${usedPrefix}block2 unblock <nomor>`)
    if (typeof sock.updateBlockStatus !== 'function') return m.reply('Socket bot tidak mendukung updateBlockStatus.')
    await sock.updateBlockStatus(num + '@s.whatsapp.net', 'block')
    const l = blocked().filter((x) => x.num !== num)
    l.push({ num }); saveBlocked(l)
    return m.reply(`✅ ${num} diblokir.`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'block2',
  alias: [],
  category: 'owner',
  description: 'Blokir/buka blokir nomor via WhatsApp (owner only)',
  usage: '.block2 <nomor> | .block2 unblock <nomor>',
  isOwner: true,
}
handler.command = ["block2"]
handler.help = ["block2 <nomor>", "block2 unblock <nomor>", "block2 list"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler