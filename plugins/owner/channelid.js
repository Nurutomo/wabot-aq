// Migrated from plugins-foreign/rara-rewrite/rara-ownerA-channelid.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-ownerA-channelid.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-ownerA-channelid.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: Konversi URL/invite channel WA jadi ID newsletter (owner only)

async function handler(m, { conn, text, command, usedPrefix }) {
  const raw = String(text || '').trim()
  try {
    if (!raw) return m.reply(`Pakai: ${usedPrefix}channelid <url/invite channel>\nContoh: ${usedPrefix}channelid https://whatsapp.com/channel/0029Vb97Nir9RZAWiwelWi29\nAtau langsung JID: ${usedPrefix}channelid 1203630...@newsletter`)
    let jid = ''
    let invite = ''
    if (/^\d+@newsletter$/.test(raw)) jid = raw
    let mm = /whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i.exec(raw)
    if (mm) invite = mm[1]
    if (!invite) { mm = /whatsapp\.com\/invite\/([A-Za-z0-9]+)/i.exec(raw); if (mm) invite = mm[1] }
    if (!invite && !jid) {
      if (/^[A-Za-z0-9_-]{10,}$/.test(raw)) invite = raw
      else return m.reply('❌ Format tidak dikenali. Kirim URL channel, kode invite, atau JID newsletter.')
    }
    const sock = conn?.sock || conn
    let meta = null
    if (jid && typeof sock.newsletterMetadata === 'function') {
      try { meta = await sock.newsletterMetadata('jid', jid) } catch {}
    }
    if (invite && typeof sock.newsletterMetadata === 'function') {
      try { meta = await sock.newsletterMetadata('invite', invite) } catch {}
    }
    if (meta?.id) jid = meta.id
    if (!jid) {
      if (invite) return m.reply(`ℹ️ Kode invite: ${invite}\nID newsletter tidak bisa diambil — socket bot tidak mendukung newsletterMetadata, atau invite tidak valid.\nCoba kirim JID-nya langsung (format 120363...@newsletter).`)
      return m.reply('❌ ID channel tidak ditemukan.')
    }
    const lines = [`📣 *Info Channel*`, `ID: ${jid}`, `Nama: ${meta?.name || '(tidak diketahui)'}`]
    if (meta?.subscriber_count !== undefined) lines.push(`Pengikut: ${meta.subscriber_count}`)
    if (meta?.description) lines.push(`Deskripsi: ${String(meta.description).slice(0, 200)}`)
    lines.push(`\nJadikan channel default: ${usedPrefix}setchannel ${jid}`)
    return m.reply(lines.join('\n'))
  } catch (e) {
    return m.reply('❌ ' + String(e?.message || e).slice(0, 200))
  }
}
const config = {
  name: 'channelid',
  alias: ["idsaluran", "newsletterid", "saluranid", "saluraninfo", "chd", "ids", "new", "slrn", "sao"],
  category: 'owner',
  description: 'Konversi URL/invite channel WA jadi ID newsletter (owner only)',
  usage: '.channelid <url channel>',
  isOwner: true,
}
handler.command = ["channelid", "idsaluran", "newsletterid", "saluranid", "saluraninfo", "chd", "ids", "new", "sao", "slrn"]
handler.help = ["channelid <url/invite channel>", "channelid <JID newsletter>"]
handler.tags = ['owner']
handler.owner = true
module.exports = handler