// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/ai/gptprompt.js — Stage 6 (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.reply/m.react, sock dari context)
//   -> kontrak target wabot-aq: (m, { conn, text, usedPrefix, command }), m.reply.
// - m.react tidak ada di target -> helper react via raw socket (conn.sock), pola Stage 4.
// - Template jawaban di-rebrand: "Xorizn" -> "Asisten AI" (bot ini bukan xorizn-bot).
// - Tanpa API key. Endpoint: https://api-faa.my.id/faa/gpt-promt (live, 2026-11-29:
//   "1+1=?" -> {"status":true,"result":"2"}, HTTP 200).
const axios = require('axios')

const API_BASE = 'https://api-faa.my.id/faa/gpt-promt'

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const cmd = command || 'gptprompt'
  const input = String(text || '').trim()

  if (!input) {
    return m.reply(
      '🤖 *Asisten AI*\n\n' +
      'Kamu manggil tapi nggak kasih pesan? Kasih tahu dulu mau tanya apa ya~\n\n' +
      '📌 *Contoh penggunaan:*\n' +
      '`' + prefix + cmd + ' Seolah kamu koki | Halo~`'
    )
  }

  const parts = input.split('|').map((v) => v.trim())
  const prompt = parts[0]
  const isi = parts.slice(1).join('|').trim()

  if (!prompt || !isi) {
    return m.reply(
      '🤖 *Eh, formatnya kurang lengkap!*\n\n' +
      '📌 *Gunakan seperti ini:*\n' +
      '`' + prefix + cmd + ' prompt | pesan`\n\n' +
      '✨ *Contoh:*\n' +
      '`' + prefix + cmd + ' Jadi idol imut | Halo kamu lagi apa?`'
    )
  }

  try {
    await react('🌸')

    const api = API_BASE + '?prompt=' + encodeURIComponent(prompt) + '&text=' + encodeURIComponent(isi)
    const { data } = await axios.get(api, { timeout: 60000 })

    if (!data || !data.status || !data.result) {
      throw new Error('AI lagi capek... coba lagi nanti ya')
    }

    const result = String(data.result).trim()

    const finalText =
      '╭━━━『 🤖 *Asisten AI* 』━━━\n' +
      '│\n' +
      '│ 💬 *Kamu bilang:*\n' +
      '│ ' + isi + '\n' +
      '│\n' +
      '│ ✨ *AI menjawab:*\n' +
      '│ ' + result + '\n' +
      '│\n' +
      '╰━━━━━━━━━━━━━━━━━━━'

    await m.reply(finalText)
    await react('✨')
  } catch (e) {
    console.error('[GPTPROMPT]', e.message || e)
    await react('❌')
    return m.reply(
      '🤖 *Gomen ne...*\n\n' +
      'Sepertinya AI lagi bermasalah...\n\n' +
      '📌 *Error:*\n' +
      '`' + (e.message || e) + '`\n\n' +
      '💡 Coba lagi ya nanti~'
    )
  }
}

handler.help = ['gptprompt <prompt | teks>']
handler.tags = ['ai']
handler.command = /^(gptprompt|gpts|aichat|gpt)$/i
handler.cooldown = 5000
handler.limit = true

module.exports = handler
