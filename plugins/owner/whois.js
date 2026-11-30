// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-whois.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-whois.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-whois.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Dossier nomor: status owner/premium, grup & data bot (owner only)

function digitsOf(jid) { return String(jid || '').split('@')[0].split(':')[0].replace(/[^0-9]/g, '') }
function normNum(raw) {
  let d = String(raw || '').replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return d
}
function findUserKey(num) {
  const users = global.db?.data?.users || {}
  for (const key of Object.keys(users)) { if (digitsOf(key) === num) return key }
  return null
}
async function handler(m, { conn, text, command, participants, usedPrefix }) {
  const raw = String(text || '').trim()
  try {
    let num = ''
    if (m.mentionedJid && m.mentionedJid[0]) num = digitsOf(m.mentionedJid[0])
    else if (m.quoted) num = digitsOf(m.quoted.sender)
    else num = normNum((raw.split(/\s+/)[0] || ''))
    if (!num || num.length < 9) return m.reply(`Pakai: ${usedPrefix}siapanomor <nomor>\nContoh: ${usedPrefix}siapanomor 6281234567890\nBisa juga reply pesan orangnya atau mention.`)
    const jid = num + '@s.whatsapp.net'
    const owners = (global.owner || []).map((o) => digitsOf(o))
    const prems = (global.prems || []).map((o) => digitsOf(o))
    const lines = [`🔍 *Siapa Nomor Ini?*`, `Nomor: ${num}`, `JID: ${jid}`, `Owner: ${owners.includes(num) ? '✅ YA' : 'tidak'}`, `Premium: ${prems.includes(num) ? '✅ YA' : 'tidak'}`]
    if (m.isGroup && participants) {
      const p = participants.find((x) => digitsOf(x.id || x.jid) === num)
      lines.push(`Di grup ini: ${p ? '✅ YA' + (p.admin ? ' (admin)' : '') : 'tidak'}`)
    }
    const key = findUserKey(num)
    if (key) {
      const u = global.db.data.users[key] || {}
      lines.push(`Terdaftar di bot: ✅ YA`)
      if (u.exp !== undefined) lines.push(`EXP: ${u.exp} · Level: ${u.level ?? '-'}`)
      if (u.limit !== undefined) lines.push(`Limit: ${u.limit}`)
      if (u.registered) lines.push(`Nama terdaftar: ${u.name || '-'}`)
    } else lines.push('Terdaftar di bot: tidak')
    try {
      const pic = await conn?.getProfilePicture?.(jid)
      lines.push(`Foto profil: ${pic ? '✅ ada' : 'tidak ada/default'}`)
    } catch { lines.push('Foto profil: tidak bisa diambil') }
    lines.push('\n_Dossier dari data bot sendiri (bukan dari sumber luar)._')
    return m.reply(lines.join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'siapanomor',
  alias: ["siapanomorini", "spnm", "sii"],
  category: 'owner',
  description: 'Dossier nomor: status owner/premium, grup & data bot (owner only)',
  usage: '.siapanomor <nomor>',
  isOwner: true,
}
handler.command = ["siapanomor", "siapanomorini", "sii", "spnm"]
handler.help = ["siapanomor <nomor>", "siapanomor (reply/mention)"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler