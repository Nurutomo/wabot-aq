// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-thumbset.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-thumbset.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-thumbset.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Atur mode thumbnail kartu usage/notif & varian thumbnail menu (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

const LABEL = {
  auto: 'Otomatis (gif/video kalau ada, kalau tidak gambar)',
  image: 'Gambar saja (jpg/png/webp)',
  video: 'GIF/Video saja (gif/mp4/webm), fallback gambar',
}
function normMode(arg) {
  const a = String(arg || '').toLowerCase()
  if (a === 'auto') return 'auto'
  if (a === 'gambar' || a === 'image' || a === 'img') return 'image'
  if (a === 'video' || a === 'gif') return 'video'
  return null
}
async function handler(m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'nob': 'notifthumb', 'seb': 'setnotifthumb', 'sett': 'setthumbnailmenu', 'setv': 'setvarianmenu', 'stsg': 'setusagethumb', 'usa': 'usagethumb' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  const arg = (raw.split(/\s+/)[0] || '').toLowerCase()
  try {
    if (cmd === 'setthumbnailmenu' || cmd === 'setvarianmenu') {
      if (!arg) {
        const cur = getKey('menuThumbVariant', 1)
        return m.reply(`🖼️ *Varian Thumbnail Menu*\nVarian aktif: *V${cur}* (${cur === 2 ? 'video' : 'gambar'})\n\nGanti: ${usedPrefix}setthumbnailmenu v1 (gambar) / v2 (video)`)
      }
      const v = arg === 'v2' || arg === 'video' ? 2 : arg === 'v1' || arg === 'gambar' ? 1 : 0
      if (!v) return m.reply('Varian tidak valid. Pakai v1 (gambar) atau v2 (video).')
      setKey('menuThumbVariant', v)
      return m.reply(`✅ Varian thumbnail menu diubah ke *V${v}* (${v === 2 ? 'video' : 'gambar'}).`)
    }
    const kind = cmd.includes('notif') ? 'notif' : 'usage'
    const key = kind === 'notif' ? 'notifThumbMode' : 'usageThumbMode'
    if (!arg) {
      const cur = getKey(key, 'auto')
      return m.reply(`🖼️ *Thumbnail ${kind}*\nMode aktif: *${cur}*\n${LABEL[cur]}\n\nGanti: ${usedPrefix}${cmd} auto | gambar | video`)
    }
    const mode = normMode(arg)
    if (!mode) return m.reply('Mode tidak valid. Pakai: auto, gambar, atau video.')
    setKey(key, mode)
    return m.reply(`✅ Mode thumbnail ${kind} diubah ke *${mode}*\n${LABEL[mode]}`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'setusagethumb',
  alias: ["usagethumb", "setnotifthumb", "notifthumb", "setthumbnailmenu", "setvarianmenu", "stsg", "usa", "seb", "nob", "sett", "setv"],
  category: 'owner',
  description: 'Atur mode thumbnail kartu usage/notif & varian thumbnail menu (owner only)',
  usage: '.setusagethumb auto|gambar|video | .setthumbnailmenu v1|v2',
  isOwner: true,
}
handler.command = ["setusagethumb", "usagethumb", "setnotifthumb", "notifthumb", "setthumbnailmenu", "setvarianmenu", "nob", "seb", "sett", "setv", "stsg", "usa"]
handler.help = ["setusagethumb auto|gambar|video", "setnotifthumb auto|gambar|video", "setthumbnailmenu v1|v2"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler