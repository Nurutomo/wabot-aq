// Adaptasi dari xorizn-bot (ISC) src/plugins/info/report.js — Stage 7 Batch B (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn (run: { sock, from, sender, isGroup, text, config, prefix,
//   reply }, require lib/utils userOf, config.ownerNumber) -> kontrak target
//   wabot-aq: (m, { conn, text, usedPrefix, command }), m.reply.
// - Nama file diubah jadi lapor.js: plugins/tools/report.js SUDAH ADA di target
//   (command "report"/"bug"). Command yang dipakai hanya 'lapor'/'saran'.
// - Nomor owner sumber dibuang; laporan dikirim ke owner target (global.owner[0])
//   via m.reply(teks, ownerJid) — pola yang sama dipakai plugins/tools/report.js.
// - userOf di-inline (satu baris). Anti-spam 60 detik per pengirim dipertahankan.
// - Tanpa API.
const OWNER_JID = ((global.owner && global.owner[0]) || '') + '@s.whatsapp.net'

const last = new Map() // anti-spam laporan

const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const prefix = usedPrefix || '.'
  const msg = (text || '').trim()
  if (msg.length < 5) return m.reply(`Tulis laporanmu.\nContoh: ${prefix}${command || 'lapor'} fitur ssweb tidak jalan`)
  if (msg.length > 1000) return m.reply('Laporan maksimal 1000 karakter.')

  const wait = (last.get(m.sender) || 0) + 60000 - Date.now()
  if (wait > 0) return m.reply(`Tunggu ${Math.ceil(wait / 1000)} detik sebelum mengirim laporan lagi.`)
  last.set(m.sender, Date.now())

  let where = 'chat pribadi'
  if (m.isGroup) {
    try {
      const meta = conn && typeof conn.groupMetadata === 'function'
        ? await conn.groupMetadata(m.chat)
        : null
      where = `grup ${meta && meta.subject ? meta.subject : ''}`.trim()
    } catch { where = 'grup' }
  }

  const laporan =
    `📩 *LAPORAN BARU*\n\n` +
    `▬ *Dari:* @${userOf(m.sender)}\n` +
    `▬ *Lokasi:* ${where}\n\n` +
    msg
  try {
    await m.reply(laporan, OWNER_JID, { mentions: [m.sender] })
  } catch (e) {
    console.error('[LAPOR]', e.message)
    return m.reply('Gagal mengirim laporan ke owner. Coba lagi nanti.')
  }
  await m.reply('Laporanmu sudah dikirim ke owner. Terima kasih!')
}

handler.help = ['lapor <pesan>', 'saran <pesan>']
handler.tags = ['info']
handler.command = /^(lapor|saran)$/i
handler.cooldown = 5000
handler.limit = true

module.exports = handler
