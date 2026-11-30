// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/src/lib/xorizn-context.js -> lib/xorizn/xorizn-context.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim konteks/preview untuk plugin xorizn-bot — Stage 10 Batch C (2026-11-29).
// Menggantikan src/engine/nimbus/src/lib/xorizn-context.js asli.
// Helper murni di-port verbatim (getRandomPraise, checkFastAnswer,
// createFakeQuoted, konstanta FAST_ANSWER_*); get*ContextInfo mengembalikan
// contextInfo saluran minimal tanpa thumbnail.
//
// Penyimpangan dari sumber (disengaja):
// - sendGamePreview/sendWinnerPreview/sendRpgPreview/sendToolsPreview asli
//   memakai sock.sendPreview (TIDAK ada di LegacyClient) + thumbnail aset
//   xorizn + config.info.website. Di sini dikirim sebagai teks biasa via
//   m.reply/sock.reply (judul dijadikan baris judul). Isi pesan sama.
// - TIDAK ada impor config xorizn / axios / asset-manager (rantai impor
//   sumber menarik config root + owners + API key). Nama bot di sini
//   'wabot-aq', tanpa tautan saluran sumber.

const FAST_ANSWER_PRAISES = [
  '⚡ Kilat banget! Kamu jenius!',
  '🚀 Super cepat! Otak encer!',
  '🔥 Wuih monster! Jawab secepat kilat!',
  '💫 Luar biasa! Kamu the flash!',
  '🎯 Precision tinggi! Langsung tepat!',
  '⭐ Bintang! Refleks dewa!',
  '🏆 Legend! Kecepatan maximal!',
  '💎 Premium player! Gak ada lawan!',
  '🦅 Tajam seperti elang!',
  '🧠 Big brain! IQ tinggi detected!',
]

const FAST_ANSWER_THRESHOLD = 4000
const FAST_ANSWER_BONUS = { exp: 50, balance: 500, limit: 1 }

function getRandomPraise() {
  return FAST_ANSWER_PRAISES[Math.floor(Math.random() * FAST_ANSWER_PRAISES.length)]
}

function checkFastAnswer(session) {
  if (!session || !session.startTime) return { isFast: false }
  const elapsed = Date.now() - session.startTime
  if (elapsed <= FAST_ANSWER_THRESHOLD) {
    return { isFast: true, elapsed, praise: getRandomPraise(), bonus: FAST_ANSWER_BONUS }
  }
  return { isFast: false, elapsed }
}

function createFakeQuoted(botName = 'wabot-aq', verified = true) {
  return {
    key: { fromMe: false, participant: '0@s.whatsapp.net', remoteJid: 'status@broadcast' },
    message: {
      contactMessage: {
        displayName: verified ? `✅ ${botName}` : botName,
        vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${botName}\nORG:${verified ? 'Verified Bot' : 'Bot'}\nEND:VCARD`,
      },
    },
  }
}

function _saluranCtx() {
  return { forwardingScore: 9, isForwarded: true }
}
function saluranCtx() { return _saluranCtx() }
function getGameContextInfo() { return _saluranCtx() }
function getWinnerContextInfo() { return _saluranCtx() }
function getRpgContextInfo(title, body) {
  const base = _saluranCtx()
  if (title || body) {
    base.externalAdReply = { title: title || 'wabot-aq RPG', body: body || '', mediaType: 1, renderLargerThumbnail: false }
  }
  return base
}

async function _sendPreviewText(sock, m, jid, text, title, body, options) {
  const full = (title ? `*${title}*\n` : '') + (body ? `_${body}_\n\n` : '') + String(text || '')
  const quoted = options && options.quoted ? options.quoted : null
  if (m && typeof m.reply === 'function' && m.chat === jid) {
    await m.reply(full, m.chat, quoted ? { quoted } : {})
  } else if (sock && typeof sock.reply === 'function') {
    await sock.reply(jid, full, quoted)
  } else if (sock && typeof sock.sendMessage === 'function') {
    await sock.sendMessage(jid, full, 'conversation', quoted ? { quoted } : {})
  } else {
    throw new Error('Socket WhatsApp tidak tersedia.')
  }
  return { key: { id: '', remoteJid: jid, fromMe: true } }
}

// Dipakai dice.js & stamina.js sebagai (sock, m.chat, txt, title, body, {quoted}).
// m tidak diteruskan sumber; kami meneruskan sock saja (cukup untuk reply).
async function sendRpgPreview(sock, jid, text, title, body, options) {
  return _sendPreviewText(sock, null, jid, text, title, body, options)
}
async function sendGamePreview(sock, jid, text, title, body, options) {
  return _sendPreviewText(sock, null, jid, text, title, body, options)
}
async function sendWinnerPreview(sock, jid, text, title, body, options) {
  return _sendPreviewText(sock, null, jid, text, title, body, options)
}
async function sendToolsPreview(sock, jid, text, title, body, options) {
  return _sendPreviewText(sock, null, jid, text, title, body, options)
}

const gameThumbBuffer = null
const rpgThumbBuffer = null
const winnerThumbBuffer = null

module.exports = { getGameContextInfo, getWinnerContextInfo, getRpgContextInfo, sendGamePreview, sendWinnerPreview, sendRpgPreview, sendToolsPreview, saluranCtx, createFakeQuoted, checkFastAnswer, getRandomPraise, gameThumbBuffer, rpgThumbBuffer, winnerThumbBuffer, FAST_ANSWER_THRESHOLD, FAST_ANSWER_BONUS, FAST_ANSWER_PRAISES };
