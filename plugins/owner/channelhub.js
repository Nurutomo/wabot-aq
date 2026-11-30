// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-channelhub.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-channelhub.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-channelhub.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Pusat kendali integrasi channel WA (owner only)

const fs = require('fs')
const STATE_FILE = '/root/wabot/tmp/rara-ownerA-state.json'
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) } catch { return {} } }
function saveState(s) { try { fs.mkdirSync('/root/wabot/tmp', { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2)) } catch {} }
function getKey(k, def) { const s = loadState(); return s[k] === undefined ? def : s[k] }
function setKey(k, v) { const s = loadState(); s[k] = v; saveState(s); return v }

function channels() { return getKey('channelhub:list', []) }
function saveChannels(l) { setKey('channelhub:list', l) }
async function resolveChannel(conn, input) {
  const sock = conn?.sock || conn
  if (/^\d+@newsletter$/.test(input)) {
    if (typeof sock.newsletterMetadata === 'function') {
      try { const meta = await sock.newsletterMetadata('jid', input); if (meta?.id) return { jid: meta.id, name: meta.name || '', subs: meta.subscriber_count } } catch {}
    }
    return { jid: input, name: '', subs: undefined }
  }
  const mm = /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i.exec(input)
  const code = mm ? mm[1] : (/^[A-Za-z0-9_-]{10,}$/.test(input) ? input : '')
  if (!code) return null
  if (typeof sock.newsletterMetadata === 'function') {
    try { const meta = await sock.newsletterMetadata('invite', code); if (meta?.id) return { jid: meta.id, name: meta.name || '', subs: meta.subscriber_count } } catch {}
  }
  return { jid: code, name: '', subs: undefined }
}
async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  const [sub, ...rest] = raw.split(/\s+/)
  const act = (sub || '').toLowerCase()
  const arg = rest.join(' ').trim()
  try {
    if (act === 'status' || !act) {
      const list = channels()
      const lines = ['📣 *Channel Hub*', `Channel default: ${loadState()['channel:default'] || '(belum diset — pakai .setchannel)'}`, `Channel tersimpan: ${list.length}`]
      for (const c of list) lines.push(`• ${c.name || c.jid} (${c.jid})${c.subs !== undefined ? ' — ' + c.subs + ' pengikut' : ''}`)
      lines.push(`\nInfo: ${usedPrefix}channelhub info <url>\nTambah: ${usedPrefix}channelhub tambah <url>`)
      return m.reply(lines.join('\n'))
    }
    if (act === 'info') {
      if (!arg) return m.reply(`Pakai: ${usedPrefix}channelhub info <url channel>`)
      const ch = await resolveChannel(conn, arg)
      if (!ch) return m.reply('❌ URL/kode channel tidak dikenali.')
      return m.reply(`📣 *Info Channel*\nID: ${ch.jid}\nNama: ${ch.name || '(tidak diketahui)'}${ch.subs !== undefined ? '\nPengikut: ' + ch.subs : ''}`)
    }
    if (act === 'tambah') {
      if (!arg) return m.reply(`Pakai: ${usedPrefix}channelhub tambah <url channel>`)
      const ch = await resolveChannel(conn, arg)
      if (!ch) return m.reply('❌ URL/kode channel tidak dikenali.')
      const list = channels().filter((c) => c.jid !== ch.jid)
      list.push(ch); saveChannels(list)
      return m.reply(`✅ Channel ditambahkan: ${ch.name || ch.jid} (${ch.jid})`)
    }
    if (act === 'hapus' && arg) {
      saveChannels(channels().filter((c) => c.jid !== arg))
      return m.reply(`✅ Channel ${arg} dihapus dari hub.`)
    }
    return m.reply(`Pakai: ${usedPrefix}channelhub status/info/tambah/hapus`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'channelhub',
  alias: ["saluranhub", "saluranwa", "wachannel", "chnn", "salu", "slr", "wac"],
  category: 'owner',
  description: 'Pusat kendali integrasi channel WA (owner only)',
  usage: '.channelhub status | .channelhub info <url>',
  isOwner: true,
}
handler.command = ["channelhub", "saluranhub", "saluranwa", "wachannel", "chnn", "salu", "slr", "wac"]
handler.help = ["channelhub status", "channelhub info <url>", "channelhub tambah <url>", "channelhub hapus <jid>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler