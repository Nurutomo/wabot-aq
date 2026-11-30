// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-setchannel.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-setchannel.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-setchannel.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Atur channel WA default bot (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  try {
    if (!raw) {
      const cur = loadState()['channel:default'] || ''
      return m.reply(`📣 *Channel Default Bot*\n${cur ? 'Aktif: ' + cur : '(belum diset)'}\n\nAtur: ${usedPrefix}setchannel <url channel atau JID>\nHapus: ${usedPrefix}setchannel hapus`)
    }
    if (raw.toLowerCase() === 'hapus') {
      setKey('channel:default', '')
      return m.reply('✅ Channel default dihapus.')
    }
    let jid = raw
    if (/whatsapp\.com\/channel\//i.test(raw)) {
      const code = raw.split('whatsapp.com/channel/')[1].split(/[?#\s]/)[0]
      const sock = conn?.sock || conn
      if (typeof sock.newsletterMetadata === 'function') {
        try { const meta = await sock.newsletterMetadata('invite', code); if (meta?.id) jid = meta.id } catch {}
      }
      if (jid === raw) jid = code
    }
    if (!/^\d+@newsletter$/.test(jid) && !/^[A-Za-z0-9_-]{10,}$/.test(jid)) return m.reply('Format tidak dikenali. Kirim URL channel atau JID newsletter (120363...@newsletter).')
    setKey('channel:default', jid)
    return m.reply(`✅ Channel default bot: ${jid}\nDipakai .autobc & .channelhub.`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'setchannel',
  alias: ["saluranset", "stch", "sat"],
  category: 'owner',
  description: 'Atur channel WA default bot (owner only)',
  usage: '.setchannel <url channel>',
  isOwner: true,
}
handler.command = ["setchannel", "saluranset", "sat", "stch"]
handler.help = ["setchannel <url/jid>", "setchannel", "setchannel hapus"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler