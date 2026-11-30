// Diadaptasi dari xorizn-bot (ISC) src/plugins/owner/swgcall.js — Stage 5 Batch A, 2026-11-29.
// Siarkan Status Grup ke SEMUA grup tempat bot bergabung (owner saja).
// Perubahan: kontrak xorizn ({name, command, run}, lib/groupstatus) diganti
// kontrak handler wabot-aq; pengiriman status memakai pola sendGroupStatus yang
// SUDAH ADA di target (plugins/group/upswgc.js, diadaptasi 2026-11-28:
// generateWAMessageContent + groupStatusMessageV2 + relayMessage).
// Disederhanakan: teks atau media reply (gambar/video) + caption; argumen
// warna/font sumber (| warna | font) TIDAK dipakai — status grup target tidak
// memakai styling itu. Jeda ±3 detik per grup; laporan berhasil/gagal.
// Belum diuji live (butuh kirim status sungguhan).
const { generateWAMessageContent, generateWAMessageFromContent } = require('baileys')
const crypto = require('crypto')

const rawSock = (conn) => (conn && conn.sock) || conn
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function sendGroupStatus(sock, jid, content) {
  const inside = await generateWAMessageContent(content, { upload: sock.waUploadToServer.bind(sock) })
  const messageSecret = crypto.randomBytes(32)
  const msg = generateWAMessageFromContent(jid, {
    messageContextInfo: { messageSecret },
    groupStatusMessageV2: {
      message: { ...inside, messageContextInfo: { messageSecret } }
    }
  }, {})
  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id })
  return msg
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  if (!sock || typeof sock.relayMessage !== 'function' || typeof sock.groupFetchAllParticipating !== 'function') {
    throw 'Socket WhatsApp belum siap (relayMessage/groupFetchAllParticipating tidak tersedia).'
  }
  let content = {}
  const q = m.quoted
  const qType = q && q.mtype
  const mType = m.mtype
  if (q && (qType === 'imageMessage' || qType === 'videoMessage')) {
    try {
      const buffer = await q.download()
      const mediaType = qType === 'imageMessage' ? 'image' : 'video'
      content[mediaType] = buffer
      content.caption = (text || '').split('|')[0].trim()
    } catch (e) {
      throw `Gagal mengunduh media reply: ${e.message}`
    }
  } else if (mType === 'imageMessage' || mType === 'videoMessage') {
    try {
      const buffer = await m.download()
      const mediaType = mType === 'imageMessage' ? 'image' : 'video'
      content[mediaType] = buffer
      content.caption = (text || '').split('|')[0].trim()
    } catch (e) {
      throw `Gagal mengunduh media: ${e.message}`
    }
  } else {
    const caption = (text || '').split('|')[0].trim()
    if (!caption) {
      return m.reply(`Kirim/reply media atau tulis teks.\nContoh: ${usedPrefix}swgcall Info penting\nStatus akan diposting ke semua grup bot (jeda ±3 detik per grup).`)
    }
    content = { text: caption }
  }
  const groups = Object.values(await sock.groupFetchAllParticipating())
  if (!groups.length) return m.reply('Bot belum bergabung ke grup mana pun.')
  await m.reply(`📣 Memulai siaran ke ${groups.length} grup (±${Math.ceil((groups.length * 3) / 60)} menit)…`)
  let ok = 0
  const fail = []
  for (const g of groups) {
    try {
      await sendGroupStatus(sock, g.id, content)
      ok++
    } catch (err) {
      fail.push(`${String(g.subject || g.id).slice(0, 30)} (${String(err.message).slice(0, 40)})`)
    }
    await sleep(2500 + Math.floor(Math.random() * 1000))
  }
  await m.reply(`✅ Siaran selesai\nBerhasil: ${ok} grup\nGagal: ${fail.length} grup${fail.length ? `\n\n${fail.slice(0, 10).map((f) => `• ${f}`).join('\n')}${fail.length > 10 ? `\n…dan ${fail.length - 10} lainnya` : ''}` : ''}`)
}
handler.help = ['swgcall <teks> | [reply media]']
handler.tags = ['owner']
handler.command = /^(swgcall|swgcbc|groupstoryall|upswgcall|swl|grps|psw)$/i
handler.rowner = true

module.exports = handler
