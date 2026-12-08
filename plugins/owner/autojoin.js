// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-autojoin.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-autojoin.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-autojoin.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Jadwalkan bot join/leave grup & channel WA otomatis (owner only)

const jobs = new Map()
let seq = 0
function parseDelay(s) {
  if (!s) return 0
  const m = /^(\d+)(d|j|m|s)$/i.exec(String(s).trim())
  if (m) { const n = parseInt(m[1], 10); const u = m[2].toLowerCase(); return u === 'd' ? n * 86400000 : u === 'j' ? n * 3600000 : u === 'm' ? n * 60000 : n * 1000 }
  const t = /^(\d{1,2}):(\d{2})$/.exec(String(s).trim())
  if (t) {
    const now = new Date(); const at = new Date(now)
    at.setHours(parseInt(t[1], 10), parseInt(t[2], 10), 0, 0)
    if (at <= now) at.setDate(at.getDate() + 1)
    return at - now
  }
  return -1
}
function fmtDelay(ms) {
  if (ms <= 0) return 'sekarang'
  const s = Math.round(ms / 1000)
  if (s < 60) return s + ' detik'
  if (s < 3600) return Math.floor(s / 60) + ' menit'
  if (s < 86400) return (s / 3600).toFixed(1) + ' jam'
  return (s / 86400).toFixed(1) + ' hari'
}
function kindOf(link) {
  if (/whatsapp\.com\/channel\//i.test(link)) return 'channel'
  if (/chat\.whatsapp\.com\//i.test(link)) return 'group'
  return null
}
async function doJoin(conn, link) {
  const sock = conn?.sock || conn
  const kind = kindOf(link)
  if (!kind) throw new Error('link tidak dikenali (pakai link undangan grup atau link channel)')
  if (kind === 'group') {
    const code = link.split('chat.whatsapp.com/')[1].split(/[?#\s]/)[0]
    if (typeof sock.groupAcceptInvite !== 'function') throw new Error('socket bot tidak mendukung groupAcceptInvite')
    const res = await sock.groupAcceptInvite(code)
    return 'grup' + (res?.subject ? ' "' + res.subject + '"' : '')
  }
  const code = link.split('whatsapp.com/channel/')[1].split(/[?#\s]/)[0]
  if (typeof sock.newsletterMetadata !== 'function') throw new Error('socket bot tidak mendukung newsletterMetadata')
  const meta = await sock.newsletterMetadata('invite', code)
  const jid = meta?.id || meta?.jid
  if (!jid) throw new Error('channel tidak ditemukan dari link itu')
  if (typeof sock.newsletterFollow === 'function') await sock.newsletterFollow(jid)
  return 'channel "' + (meta?.name || jid) + '"'
}
async function doLeave(conn, target) {
  const sock = conn?.sock || conn
  if (/@newsletter$/.test(target) || /whatsapp\.com\/channel\//i.test(target)) {
    let jid = target
    if (/whatsapp\.com\/channel\//i.test(target)) {
      const code = target.split('whatsapp.com/channel/')[1].split(/[?#\s]/)[0]
      const meta = await sock.newsletterMetadata('invite', code)
      jid = meta?.id || meta?.jid
      if (!jid) throw new Error('channel tidak ditemukan dari link itu')
    }
    if (typeof sock.newsletterUnfollow === 'function') await sock.newsletterUnfollow(jid)
    else if (typeof sock.newsletterFollow === 'function') throw new Error('socket bot tidak mendukung unfollow channel')
    return 'channel ' + jid
  }
  if (/chat\.whatsapp\.com\//i.test(target)) {
    const code = target.split('chat.whatsapp.com/')[1].split(/[?#\s]/)[0]
    if (typeof sock.groupAcceptInvite !== 'function') throw new Error('socket bot tidak mendukung info grup')
    const meta = await sock.groupGetInviteInfo?.(code)
    const jid = meta?.id
    if (!jid) throw new Error('grup tidak ditemukan dari link itu')
    if (typeof sock.groupLeave === 'function') await sock.groupLeave(jid)
    return 'grup ' + jid
  }
  const jid = target.includes('@') ? target : target + '@g.us'
  if (typeof sock.groupLeave !== 'function') throw new Error('socket bot tidak mendukung groupLeave')
  await sock.groupLeave(jid)
  return 'grup ' + jid
}
async function handler(m, { conn, text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'autt': 'autoout', 'tjn': 'autojoin', 'tjnc': 'autojoinchannel', 'tjng': 'autojoingroup', 'tlv': 'autoleave', 'tlvg': 'autoleavegroup', 'ttc': 'autooutchannel', 'ttg': 'autooutgroup' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const raw = String(text || '').trim()
  const [a, b] = raw.split(/\s+/)
  const isLeave = cmd.startsWith('autoleave') || cmd.startsWith('autoout')
  try {
    if (!isLeave && (!raw || (a || '').toLowerCase() === 'list')) {
      if (!jobs.size) return m.reply('📋 Belum ada jadwal join.\nPakai: ' + usedPrefix + 'autojoin <link grup/channel> [30m/2j/7d/12:00]')
      return m.reply('📋 *Jadwal Auto-Join:*\n' + [...jobs.values()].map((j) => `• ${j.id} — ${j.kind} ${j.link} (dalam ${fmtDelay(j.at - Date.now())})`).join('\n'))
    }
    if (!isLeave && (a || '').toLowerCase() === 'batal' && b) {
      const j = jobs.get(b)
      if (!j) return m.reply('Jadwal ' + b + ' tidak ditemukan.')
      clearTimeout(j.timer); jobs.delete(b)
      return m.reply(`✅ Jadwal ${b} dibatalkan.`)
    }
    if (isLeave) {
      if (!a) return m.reply(`Pakai: ${usedPrefix}${cmd} <link grup/channel atau JID grup>`)
      const what = await doLeave(conn, a)
      return m.reply(`✅ Bot keluar dari ${what}.`)
    }
    if (!a) return m.reply(`Pakai: ${usedPrefix}autojoin <link grup/channel> [30m/2j/7d/12:00]\nContoh: ${usedPrefix}autojoin https://chat.whatsapp.com/xxxx 2j`)
    const delay = b ? parseDelay(b) : 0
    if (delay < 0) return m.reply('Format waktu salah. Pakai 30m / 2j / 7d (countdown) atau 12:00 (jam pasti).')
    if (delay === 0) {
      const what = await doJoin(conn, a)
      return m.reply(`✅ Bot bergabung ke ${what}.`)
    }
    const id = 'join' + (++seq)
    const timer = setTimeout(async () => {
      jobs.delete(id)
      try { await doJoin(conn, a) } catch (e) { console.error('[autojoin]', id, e?.message || e) }
    }, delay)
    jobs.set(id, { id, link: a, kind: kindOf(a) || '?', at: Date.now() + delay, timer })
    return m.reply(`⏰ Dijadwalkan: bot akan join ${a} dalam ${fmtDelay(delay)} (id: ${id}).\nBatalkan: ${usedPrefix}autojoin batal ${id}`)
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'autojoin',
  alias: ["autojoinchannel", "autojoingroup", "autoleave", "autoleavegroup", "autoout", "autooutchannel", "autooutgroup", 'tjn', 'tjnc', 'tjng', 'tlv', 'tlvg', 'autt', 'ttc', 'ttg'],
  category: 'owner',
  description: 'Jadwalkan bot join/leave grup & channel WA otomatis (owner only)',
  usage: '.autojoin <link> [30m/2j/7d/12:00] | .autoleave <link>',
  isOwner: true,
}
handler.command = ["autojoin", "autojoinchannel", "autojoingroup", "autoleave", "autoleavegroup", "autoout", "autooutchannel", "autooutgroup", "autt", "tjn", "tjnc", "tjng", "tlv", "tlvg", "ttc", "ttg"]
handler.help = ["autojoin <link grup/channel> [waktu]", "autojoin list", "autojoin batal <id>", "autoleave <link/jid>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler