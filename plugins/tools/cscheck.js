// plugins/tools/cscheck.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/cscheck.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: cscheck, ccheck, channelcheck
// Adaptasi: runtime xorizn (sock.newsletterMetadata) -> handler CJS target;
// newsletterMetadata dipanggil lewat raw sock Baileys 7 (conn.sock) — method ini
// ada di baileys terinstall (lib/Socket/newsletter.d.ts). Tanpa itu, balas jelas.
'use strict'

const handler = async (m, { conn }) => {
  const sock = (conn && conn.sock) || conn
  const text = (m.text || '').trim()
  const args = text.split(/\s+/).filter(Boolean).slice(1)
  const url = args[0] || ''
  if (!url) return m.reply('Cara: .cscheck https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R')
  try {
    const id = url.split('/')[4] || url.split('/').pop()
    if (!sock.newsletterMetadata) return m.reply('❌ Baileys di bot ini belum support channel.')
    const meta = await sock.newsletterMetadata('invite', id).catch(() => null) ||
      await sock.newsletterMetadata('jid', id + '@newsletter').catch(() => null)
    if (!meta) return m.reply('❌ Channel gak ketemu / invite salah')
    const role = meta.role || (meta.viewer_metadata && meta.viewer_metadata.role) || 'GUEST'
    const canPost = role === 'ADMIN' || role === 'OWNER'
    return m.reply('✅ *CSCHECK*\n\nID: ' + meta.id + '\nNama: ' + (meta.name || '-') + '\nFollowers: ' + (meta.subscribers || meta.subscriber_count || '-') + '\nRole: ' + role + '\nBisa posting: ' + (canPost ? '✅ BISA' : '❌ TIDAK BISA (jadikan bot admin channel dulu)'))
  } catch (e) {
    return m.reply('❌ Error: ' + (e.message || e))
  }
}
handler.help = ['cscheck <link channel>']
handler.tags = ['tools']
handler.command = ['cscheck', 'ccheck', 'channelcheck', 'csc', 'chn']
handler.limit = true
module.exports = handler
