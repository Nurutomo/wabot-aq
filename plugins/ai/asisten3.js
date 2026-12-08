// Adaptasi dari xorizn-bot (ISC) src/engine/nimbus/plugins/ai/xorizn-ai.js
// (shim: src/plugins/ai/asisten3.js -> lib/engine/nimbus) — Stage 6 (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn (ESM {config, handler}, m.reply/m.react, m.args, m.prefix)
//   -> kontrak target wabot-aq (CJS): (m, { conn, text, usedPrefix, command }), m.reply.
// - m.react tidak ada di target -> helper react via raw socket (conn.sock), pola Stage 4.
// - Klien UnlimitedAI dipindah ke lib/unlimitedai.cjs (dipakai bersama asisten2.js).
// - CATATAN: karakter 'xorizn-ai' tidak ada di daftar karakter sumber, jadi klien
//   jatuh ke persona yang sama dengan asisten2 ('orbit-ai', kini asisten netral).
//   Kedua plugin ini memang duplikat backend yang sama — hanya nama command yang beda.
// - Persona "xorizn-bot" di-rebrand jadi asisten netral (bot ini bukan xorizn-bot).
// - Tanpa API key. Endpoint: https://app.unlimitedai.chat/api/chat
//   (live, 2026-11-29: "1+1=?" -> delta "2", HTTP 200).
// - Tanpa memori percakapan: tiap panggilan memakai chatId acak baru.
const { UnlimitedAI } = require('../../lib/unlimitedai.cjs')

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const cmd = command || 'asisten3'
  const input = String(text || '').trim()

  if (!input) {
    return m.reply(
      '🤖 *Asisten AI*\n\n' +
      '> Asisten cerdas siap membantu\n\n' +
      '*PENGGUNAAN:*\n' +
      '> *' + prefix + cmd + ' <pertanyaan>*\n\n' +
      '*CONTOH:*\n' +
      '> *' + prefix + cmd + ' Apa itu Node.js?*'
    )
  }

  await react('🕕')

  try {
    const result = await UnlimitedAI(input, 'xorizn-ai')

    if (!result.status) {
      await react('❌')
      return m.reply('❌ *Asisten AI Error*\n\n> ' + (result.error || 'Gagal mendapatkan respons'))
    }

    await react('✅')
    const reply = result.answer || ''
    await m.reply(reply.length > 4096 ? reply.slice(0, 4096) + '...' : reply)
  } catch (e) {
    console.error('[ASISTEN3]', e)
    await react('❌')
    m.reply('❌ *Asisten AI Error*\n\n> ' + (e.message || e))
  }
}

handler.help = ['asisten3 <pertanyaan>']
handler.tags = ['ai']
handler.command = /^(asisten3|vxai3|asi)$/i
handler.cooldown = 10000
handler.limit = true

module.exports = handler
