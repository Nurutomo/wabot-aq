'use strict'
/**
 * Cek member yang online di grup (via presence subscription).
 * Diadaptasi dari xorizn-bot (ISC) src/engine/nimbus/plugins/group/cekonline.js
 * — Stage 9 Batch C (G061), 2026-11-29.
 *
 * Perubahan dari sumber:
 * - Alias `online` DIBUANG (sudah dipakai plugins/group/online.js).
 * - `m.react`, `m.groupMetadata`, `m.groupMembers` tidak ada di target:
 *   metadata/peserta diambil dari ctx (`groupMetadata`, `participants`),
 *   presence lewat sock mentah `(conn.sock || conn)` (`ev` +
 *   `presenceSubscribe` Baileys 7).
 * - `m.reply(teks, {mentions})` diganti `sock.sendMessage` mentah (bentuk
 *   `m.reply` target: argumen ke-2 adalah chatId, bukan opsi).
 * - `te()` (error helper xorizn) diganti pesan error biasa.
 * Perilaku dipertahankan: subscribe presence per batch 10, tunggu 5 detik,
 * laporkan yang `available`/`composing`/`recording` (maks 50 ditampilkan).
 */
let handler = async (m, { conn, participants, groupMetadata }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.presenceSubscribe !== 'function' || !sock.ev || typeof sock.ev.on !== 'function') {
    throw 'Socket WhatsApp belum siap untuk cek presence.'
  }
  const meta = groupMetadata || await sock.groupMetadata(m.chat).catch(() => null)
  const list = participants && participants.length ? participants : (meta && meta.participants) || []
  if (!list.length) return m.reply('❌ *ɢᴀɢᴀʟ*\n\n> Tidak bisa mendapatkan data member grup')

  await m.reply(`🔍 *ᴍᴇɴᴄᴀʀɪ ᴍᴇᴍʙᴇʀ ᴏɴʟɪɴᴇ...*\n\n> Menunggu response dari ${list.length} member\n> Estimasi: 5-10 detik`)

  const presences = {}
  const presenceHandler = (update) => {
    if (update.id === m.chat && update.presences) {
      for (const [jid, presence] of Object.entries(update.presences)) {
        if (presence.lastKnownPresence === 'available' ||
          presence.lastKnownPresence === 'composing' ||
          presence.lastKnownPresence === 'recording') {
          presences[jid] = presence.lastKnownPresence
        }
      }
    }
  }

  sock.ev.on('presence.update', presenceHandler)
  try {
    const batchSize = 10
    for (let i = 0; i < list.length; i += batchSize) {
      const batch = list.slice(i, i + batchSize)
      await Promise.all(batch.map(p => sock.presenceSubscribe(p.jid || p.id).catch(() => {})))
      await new Promise(resolve => setTimeout(resolve, 500))
    }
    await new Promise(resolve => setTimeout(resolve, 5000))
  } finally {
    sock.ev.off('presence.update', presenceHandler)
  }

  const onlineMembers = Object.keys(presences)
  let text = '📊 *ᴄᴇᴋ ᴏɴʟɪɴᴇ*\n\n'
  text += '╭┈┈⬡「 📋 *ɪɴꜰᴏ ɢʀᴜᴘ* 」\n'
  text += `┃ 👥 ɴᴀᴍᴀ: *${(meta && meta.subject) || '-'}*\n`
  text += `┃ 👤 ᴛᴏᴛᴀʟ: \`${list.length}\` member\n`
  text += `┃ 🟢 ᴏɴʟɪɴᴇ: \`${onlineMembers.length}\` member\n`
  text += '╰┈┈⬡\n\n'

  if (onlineMembers.length === 0) {
    text += '> _Tidak ada member yang terdeteksi online_\n'
    text += '> _Pastikan member telah membuka WA_'
  } else {
    text += '╭┈┈⬡「 🟢 *ᴍᴇᴍʙᴇʀ ᴏɴʟɪɴᴇ* 」\n'
    let count = 0
    for (const jid of onlineMembers) {
      if (count >= 50) {
        text += `┃ ... dan ${onlineMembers.length - 50} member lainnya\n`
        break
      }
      const number = jid.split('@')[0]
      const participant = list.find(p => (p.jid || p.id) === jid)
      const isAdmin = participant && (participant.admin === 'admin' || participant.admin === 'superadmin' || participant.isAdmin)
      const adminBadge = isAdmin ? ' 👑' : ''
      let statusIcon = '🟢'
      if (presences[jid] === 'composing') statusIcon = '⌨️'
      if (presences[jid] === 'recording') statusIcon = '🎤'
      text += `┃ ${statusIcon} @${number}${adminBadge}\n`
      count++
    }
    text += '╰┈┈⬡\n\n'
    text += '> 🟢 Online | ⌨️ Mengetik | 🎤 Rekam Audio'
  }

  await sock.sendMessage(m.chat, { text, mentions: onlineMembers }, { quoted: m })
}
handler.help = ['cekonline', 'checkonline', 'siapayangonline', 'whosonline']
handler.tags = ['group']
handler.command = /^(cekonline|checkonline|siapayangonline|whosonline|ceko|che|siap|whos)$/i
handler.group = true
handler.cooldown = 60000

module.exports = handler
