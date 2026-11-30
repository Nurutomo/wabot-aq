// Diadaptasi dari xorizn-bot src/engine/aurora/plugins/tools/cekusername.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq. sock mentah diambil seperti updatechannel.js target
// ((conn.sock || conn)); query w:mex (query_id 26124072630599518) dipertahankan verbatim.
// Tidak ada verifikasi live (butuh query internal WA); kegagalan query dilaporkan ke user.
// Command dipertahankan: cekusername, checkusername, usernamewa.
const crypto = require('crypto')

const USERNAME_QUERY_IDS = { CHECK: '26124072630599518' }

const wMexQuery = (sock, variables, queryId) => {
  return sock.query({
    tag: 'iq',
    attrs: { id: sock.generateMessageTag(), type: 'get', to: 's.whatsapp.net', xmlns: 'w:mex' },
    content: [{ tag: 'query', attrs: { query_id: queryId }, content: Buffer.from(JSON.stringify({ variables }), 'utf-8') }]
  })
}

const executeWMexQuery = async (sock, variables, queryId, dataPath) => {
  const result = await wMexQuery(sock, variables, queryId)
  const child = result && result.content && result.content[0]
  if (child && child.content) {
    const data = JSON.parse(child.content.toString())
    if (data.errors && data.errors.length > 0) throw new Error(data.errors.map((err) => err.message).join(', '))
    const response = dataPath ? (data && data.data && data.data[dataPath]) : (data && data.data)
    if (typeof response !== 'undefined') return response
  }
  throw new Error('Gagal ambil data dari server WhatsApp')
}

const checkUsername = async (sock, username, includeSuggestions = true, sessionId) => {
  const session_id = sessionId || crypto.randomUUID()
  const data = await executeWMexQuery(sock, { username, include_suggestions: includeSuggestions, session_id, source: 'USER_INPUT' }, USERNAME_QUERY_IDS.CHECK, 'xwa2_username_check')
  if (data && data.result === 'SUCCESS') return { available: true, username, session_id }
  return {
    available: false, username, session_id,
    suggestions: (data && data.suggestions) || [],
    rejectionReasons: (data && data.rejection_reasons) || [],
    suggestionsEligible: data ? (data.suggestions_eligible !== false) : true
  }
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const raw = (text || '').trim()
  if (!raw) {
    return m.reply(
      `╭┈┈⬡「 🔎 ᴄᴇᴋᴜsᴇʀɴᴀᴍᴇ 」\n` +
      `┃ Kasih Ai username yang mau dicek dulu~ ✨\n┃\n┃ ᴜsᴀɢᴇ:\n┃ ${usedPrefix}cekusername <username>\n┃\n┃ ᴄᴏɴᴛᴏʜ:\n┃ ${usedPrefix}cekusername auroraai\n╰┈┈┈┈┈┈┈┈⬡`
    )
  }
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.query !== 'function') return m.reply('Socket bot tidak mendukung query username WhatsApp.')
  try {
    const username = raw.replace(/\s+/g, '')
    const result = await checkUsername(sock, username)
    if (result.available) {
      return m.reply(`╭┈┈⬡「 ✅ ᴛᴇʀsᴇᴅɪᴀ! 」\n┃ Username *${result.username}* masih available~ 🎤✨\n┃\n┃ 🆔 Session : ${result.session_id}\n╰┈┈┈┈┈┈┈⬡`)
    }
    const suggestionText = result.suggestions.length ? result.suggestions.map((s) => `┃ • ${s}`).join('\n') : `┃ (gak ada saran nih)`
    const reasonText = result.rejectionReasons.length ? result.rejectionReasons.join(', ') : 'Sudah dipakai orang lain'
    return m.reply(
      `╭┈┈⬡「 ❌ ᴛɪᴅᴀᴋ ᴛᴇʀsᴇᴅɪᴀ 」\n` +
      `┃ Username *${result.username}* gak bisa dipakai.\n` +
      `┃ Alasan: ${reasonText}\n┃\n┃ 💡 sᴀʀᴀɴ ʟᴀɪɴ:\n${suggestionText}\n╰┈┈┈┈┈┈┈┈⬡`
    )
  } catch (error) {
    console.error('[cekusername] Error:', error)
    return m.reply(`╭┈┈⬡「 ❌ ᴀᴅᴜʜ, ɢᴀɢᴀʟ 」\n┃ ${error.message}\n┃\n┃ Coba lagi ya~\n╰┈┈┈┈┈┈┈┈⬡`)
  }
}
handler.help = ['cekusername <username>']
handler.tags = ['tools']
handler.command = /^(cekusername|checkusername|usernamewa|cks|cme|us)$/i

module.exports = handler
