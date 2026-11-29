// plugins/tools/cs.js — Stage 16 Batch E (Wave 4 Tools), 2026-11-29.
// Sumber: xorizn-bot src/plugins/tools/cs.js
// Lisensi sumber: ISC (xorizn-bot) — disalin dengan atribusi, hormati lisensi.
// Perintah: cs, channelsend, cstatus
// Adaptasi: runtime xorizn (sock.newsletterCreateTextPost) -> handler CJS target;
// owner-only dipertahankan (sumber: owner: true); kirim via raw sock Baileys 7.
'use strict'

const handler = async (m, { conn, text, args }) => {
  const sock = (conn && conn.sock) || conn
  const full = (text || '').trim()
  if (!full) return m.reply('Cara: .cs <teks> | <link channel>\nContoh: .cs Halo guys | https://whatsapp.com/channel/0029VbEAM5cGJP8FzJH1JH0R')
  const parts = full.split('|')
  let pesan = parts[0].trim()
  let channelUrl = parts[1] ? parts[1].trim() : ((args && args[args.length - 1] && args[args.length - 1].includes('whatsapp.com/channel')) ? args[args.length - 1] : null)
  if (!channelUrl) {
    if (args.length > 1 && args[args.length - 1].includes('whatsapp.com')) {
      channelUrl = args[args.length - 1]
      pesan = args.slice(0, -1).join(' ')
    } else {
      return m.reply('Link channel mana? Contoh: .cs Halo | https://whatsapp.com/channel/...')
    }
  }
  try {
    if (!sock.newsletterCreateTextPost) return m.reply('❌ Fungsi newsletterCreateTextPost tidak ada di Baileys bot ini.')
    const invite = channelUrl.split('/')[4] || channelUrl.split('/').pop()
    const meta = await sock.newsletterMetadata('invite', invite)
    if (!meta) return m.reply('❌ Channel gak ketemu')
    await sock.newsletterCreateTextPost(meta.id, pesan)
    return m.reply('✅ Berhasil kirim status ke channel: ' + (meta.name || meta.id) + '\n\nPesan: ' + pesan)
  } catch (e) {
    console.error('[cs]', e.message)
    return m.reply('❌ GAGAL KIRIM STATUS:\n' + (e.message || e) + '\n\nKemungkinan: bot belum jadi admin channel.')
  }
}
handler.help = ['cs <teks> | <link channel>']
handler.tags = ['tools']
handler.owner = true
handler.command = ['cs', 'channelsend', 'cstatus', 'chan', 'cst']
handler.limit = true
module.exports = handler
