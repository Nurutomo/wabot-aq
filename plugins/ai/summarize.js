// Adaptasi dari xorizn-bot (ISC) src/engine/aurora/plugins/ai/summarize.js — Stage 6 (2026-11-29).
// Perubahan:
// - Kontrak engine xorizn ({config, handler}, m.reply/m.react, m.args, m.prefix)
//   -> kontrak target wabot-aq: (m, { conn, text, args, usedPrefix, command }), m.reply.
// - m.react tidak ada di target -> helper react via raw socket (conn.sock), pola Stage 4.
// - callAI DITULIS ULANG: kedua endpoint sumber (api.nexray.web.id/ai/chatgpt &
//   /ai/deepseek) MATI (Prompt 2 liveness: mati di VM & VPS). Diganti ke
//   https://api-faa.my.id/faa/gpt-promt (live, 2026-11-29: "1+1=?" -> "2", HTTP 200).
//   Konten dipotong maks. 3500 karakter karena endpoint memakai GET (batas panjang URL).
// - Helper `f` (undici, tidak ada di target) diganti axios (sudah ada di target).
// - Persona "xorizn-bot" di prompt ringkasan -> "Asisten AI".
// - Tanpa API key. fetchArticleText dipertahankan (axios, maks. 5MB, potong 4000 karakter).
const axios = require('axios')

const API_BASE = 'https://api-faa.my.id/faa/gpt-promt'
const MAX_API_CHARS = 3500
const API_TIMEOUT = 60000

// ── Deteksi apakah string adalah URL ─────────────────────────────────────────
function isUrl(str) {
  try {
    const url = new URL(str)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

// ── Fetch & ekstrak teks dari URL (tanpa browser) ─────────────────────────────
async function fetchArticleText(url) {
  const res = await axios.get(url, {
    timeout: 15000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml'
    },
    maxContentLength: 5 * 1024 * 1024 // max 5MB
  })

  const html = res.data

  // Strip HTML tags & ekstrak teks bersih
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, ' ')
    .trim()

  // Ambil max 4000 karakter biar gak overlimit AI
  if (text.length > 4000) text = text.substring(0, 4000) + '...'

  return text
}

// ── Panggil AI buat rangkum (endpoint api-faa, sudah diverifikasi live) ───────
async function callAI(content, sourceType) {
  const prompt = 'Kamu adalah Asisten AI yang bisa merangkum konten dengan baik.\n\n' +
    'Rangkum ' + sourceType + ' berikut dalam format yang menarik:\n' +
    '- Topik utama (1 kalimat)\n' +
    '- Poin-poin penting (3-5 poin, tiap poin 1-2 kalimat)\n' +
    '- Kesimpulan singkat (1-2 kalimat)\n\n' +
    'Gunakan bahasa Indonesia yang natural dan mudah dipahami. Jangan terlalu formal.'

  const clipped = content.length > MAX_API_CHARS ? content.substring(0, MAX_API_CHARS) + '...' : content

  const { data } = await axios.get(API_BASE, {
    params: { prompt, text: clipped },
    timeout: API_TIMEOUT
  })

  if (data && data.status && data.result) return String(data.result).trim()
  throw new Error('AI tidak mengembalikan ringkasan.')
}

let handler = async (m, { conn, text, args, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try {
      if (sock && sock.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    } catch {}
  }
  const prefix = usedPrefix || '.'
  const cmd = command || 'summarize'
  const input = String(text || (args || []).join(' ')).trim()
  const quoted = m.quoted

  // ── Validasi input ────────────────────────────────────────────────────────
  if (!input && !quoted) {
    return m.reply(
      '📝 *sᴜᴍᴍᴀʀɪᴢᴇ*\n\n' +
      '╭┈┈⬡「 📋 *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ* 」\n' +
      '┃ 🔗 URL artikel:\n' +
      '┃    `' + prefix + cmd + ' https://contoh.com/artikel`\n' +
      '┃\n' +
      '┃ 📄 Teks langsung:\n' +
      '┃    `' + prefix + cmd + ' teks panjang...`\n' +
      '┃\n' +
      '┃ 💬 Reply pesan panjang:\n' +
      '┃    reply pesan + `' + prefix + cmd + '`\n' +
      '╰┈┈┈┈┈┈┈⬡\n\n' +
      '> Support: artikel web, teks biasa, reply pesan~ ✨'
    )
  }

  await react('🕕')

  try {
    let content = ''
    let sourceType = 'teks'
    let sourceInfo = ''

    // ── Mode 1: URL ───────────────────────────────────────────────────────
    if (input && isUrl(input.split(' ')[0])) {
      const url = input.split(' ')[0]
      sourceType = 'artikel'
      sourceInfo = '🔗 *URL:* ' + url

      await m.reply('🌐 *Mengambil konten artikel...*\n\n> Sabar ya~ AI lagi baca artikelnya dulu! 💖')

      try {
        content = await fetchArticleText(url)
      } catch (err) {
        return m.reply(
          '❌ *Gagal mengambil artikel~*\n\n' +
          '> ' + err.message + '\n\n' +
          '> Coba paste teks artikelnya langsung ya~'
        )
      }

      if (content.length < 100) {
        return m.reply(
          '⚠️ *Konten terlalu pendek~*\n\n' +
          '> Artikel ini mungkin butuh login atau JS rendering\n' +
          '> Coba copy-paste teksnya langsung~'
        )
      }

    // ── Mode 2: Reply pesan ───────────────────────────────────────────────
    } else if (quoted && !input) {
      const quotedText = quoted.text || ''
      if (!quotedText || quotedText.length < 50) {
        return m.reply(
          '⚠️ *Pesan yang di-reply terlalu pendek~*\n\n' +
          '> Minimal 50 karakter biar AI bisa rangkum dengan baik~'
        )
      }
      content = quotedText
      sourceType = 'pesan'
      sourceInfo = '💬 *Sumber:* Pesan yang di-reply'

    // ── Mode 3: Teks langsung ─────────────────────────────────────────────
    } else {
      content = input
      sourceType = 'teks'
      sourceInfo = '📄 *Sumber:* Teks langsung'

      if (content.length < 50) {
        return m.reply(
          '⚠️ *Teks terlalu pendek~*\n\n' +
          '> Minimal 50 karakter biar AI bisa rangkum dengan baik~\n' +
          '> Atau kirim URL artikel~'
        )
      }
    }

    // ── Panggil AI ────────────────────────────────────────────────────────
    const result = await callAI(content, sourceType)

    await react('✅')
    await m.reply(
      '📝 *ʀᴀɴɢᴋᴜᴍᴀɴ ᴀɪ*\n' +
      sourceInfo + '\n\n' +
      result + '\n\n' +
      '> ✨ *Dirangkum oleh Asisten AI~ 💖*'
    )
  } catch (err) {
    await react('❌')
    await m.reply(
      '❌ *ɢᴀɢᴀʟ ᴍᴇʀᴀɴɢᴋᴜᴍ~*\n\n' +
      '> ' + err.message + '\n\n' +
      '> Coba lagi ya~ 🙏'
    )
  }
}

handler.help = ['summarize <url/teks>']
handler.tags = ['ai']
handler.command = /^(summarize|sum|tldr|rangkum|ringkas|su|ra|ri)$/i
handler.cooldown = 15000
handler.limit = true

module.exports = handler
module.exports.callAI = callAI
module.exports.fetchArticleText = fetchArticleText
