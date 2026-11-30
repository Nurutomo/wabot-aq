// JPM — kirim pesan ke semua grup (Jasa Pesan Massal), owner-only.
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/jpm.js.
// Perbedaan dari sumber:
//   - Kontrak aurora ({config, handler}, m.fullArgs/m.text, sock.sendMedia /
//     sock.sendText, db.setting, getGroupMode 'botmode md') diganti kontrak
//     wabot-aq (handler(m, {conn, text, usedPrefix, command}), m.reply,
//     sock.sendMessage); cek mode grup sumber DIBUANG (target tidak punya
//     sistem botmode); thumb hsAsset + contextInfo newsletter saluran sumber
//     DIBUANG (pakai saluran target sendiri, bukan promosi saluran xorizn).
//   - Daftar grup + blacklist + delay diambil dari lib/jpm.js (store bersama
//     keluarga JPM) — bukan db.setting('jpmBlacklist'/'jedaJpm') engine aurora.
//   - Media: reply foto/video via m.quoted.download() (pola target); bila
//     pesan sendiri berupa gambar/video dengan caption, media itu yang dipakai.
//   - Status berjalan global.statusjpm + pemberhentian global.stopjpm dipakai
//     bersama .stopjpm/.jpmupdate/.jpmht (sama seperti sumber).
// RISIKO: broadcast massal bisa membuat nomor bot dibatasi WhatsApp. Delay
// antar grup default 5 detik (atur .setdelayjpm), grup yang menolak bisa
// di-blacklist (.blacklistjpm). Hanya owner (rowner).
const { loadJPM, getBlacklist, getDelay, fetchGroupsSafe } = require('../../lib/jpm')

const rawSock = (conn) => (conn && conn.sock) || conn

async function react(conn, m, text) {
  try {
    const sock = rawSock(conn)
    await sock.sendMessage(m.chat, { react: { text, key: m.key } })
  } catch {}
}

async function getMedia(m) {
  const src = m.quoted || m
  const mime = (src && src.mimetype) || ''
  if (!/image|video/.test(mime)) return null
  try {
    const buffer = await src.download()
    if (!buffer) return null
    return { buffer, type: /video/.test(mime) ? 'video' : 'image' }
  } catch { return null }
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  const pesan = (text || '').trim()
  if (!pesan) {
    return m.reply(
      `📢 *JPM (JASA PESAN MASSAL)*\n\n` +
      `Sistem broadcast ke seluruh grup yang diikuti bot.\n\n` +
      `*PENGGUNAAN:*\n` +
      `• *${usedPrefix}jpm <pesan>* — Mengirim JPM teks biasa\n` +
      `• *${usedPrefix}jpm (reply foto/video)* — Mengirim JPM dengan media\n\n` +
      `*FITUR LAIN:*\n` +
      `• *${usedPrefix}jpmht* — JPM dengan mode Hidetag (tag semua member)\n` +
      `• *${usedPrefix}jpmupdate* — JPM pengumuman update/changelog\n` +
      `• *${usedPrefix}autojpm* — Auto JPM dengan interval otomatis\n` +
      `• *${usedPrefix}setdelayjpm* — Mengatur jeda pengiriman per grup\n` +
      `• *${usedPrefix}blacklistjpm* — Kecualikan grup dari JPM\n` +
      `• *${usedPrefix}stopjpm* — Menghentikan proses JPM yang sedang berjalan\n\n` +
      `*CONTOH:*\n` +
      `> \`${usedPrefix}jpm Halo semuanya! Ini pesan dari owner.\``
    )
  }

  if (global.statusjpm) {
    return m.reply(`❌ *GAGAL*\n\n> JPM sedang berjalan. Ketik \`${usedPrefix}stopjpm\` untuk menghentikan.`)
  }

  await react(conn, m, '📢')

  try {
    const media = await getMedia(m)
    const allGroups = await fetchGroupsSafe(sock)
    let groupIds = Object.keys(allGroups || {})
    const blacklist = getBlacklist()
    const blacklistedCount = groupIds.filter(id => blacklist.includes(id)).length
    groupIds = groupIds.filter(id => !blacklist.includes(id))
    if (groupIds.length === 0) {
      await react(conn, m, '❌')
      return m.reply(`❌ *GAGAL*\n\n> Tidak ada grup yang ditemukan${blacklistedCount > 0 ? ` (${blacklistedCount} grup di-blacklist)` : ''}`)
    }
    const jedaJpm = getDelay()
    await m.reply(
      `📢 *JPM*\n\n` +
      `📝 Pesan: \`${pesan.substring(0, 50)}${pesan.length > 50 ? '...' : ''}\`\n` +
      `📷 Media: \`${media ? media.type : 'Tidak'}\`\n` +
      `👥 Target: \`${groupIds.length}\` grup\n` +
      `⏱️ Jeda: \`${jedaJpm}ms\`\n` +
      `📊 Estimasi: \`${Math.ceil((groupIds.length * jedaJpm) / 60000)} menit\`\n\n` +
      `> Memulai JPM ke semua grup...`
    )

    global.statusjpm = true
    let successCount = 0
    let failedCount = 0

    for (const groupId of groupIds) {
      if (global.stopjpm) {
        delete global.stopjpm
        delete global.statusjpm
        return m.reply(
          `⏹️ *JPM DIHENTIKAN*\n\n` +
          `✅ Berhasil: \`${successCount}\`\n` +
          `❌ Gagal: \`${failedCount}\`\n` +
          `⏸️ Sisa: \`${groupIds.length - successCount - failedCount}\``
        )
      }
      try {
        if (media) {
          await sock.sendMessage(groupId, { [media.type]: media.buffer, caption: pesan })
        } else {
          await sock.sendMessage(groupId, { text: pesan })
        }
        successCount++
      } catch (err) {
        failedCount++
      }
      await new Promise(resolve => setTimeout(resolve, jedaJpm))
    }

    delete global.statusjpm
    await react(conn, m, '✅')
    return m.reply(
      `✅ *JPM SELESAI*\n\n` +
      `✅ Berhasil: \`${successCount}\`\n` +
      `❌ Gagal: \`${failedCount}\`\n` +
      `📊 Total: \`${groupIds.length}\``
    )
  } catch (error) {
    delete global.statusjpm
    await react(conn, m, '❌')
    return m.reply(`❌ *Gagal mengirim JPM*\n\n> ${error.message}`)
  }
}

handler.help = ['jpm <pesan>']
handler.tags = ['owner']
handler.command = /^(jpm|jaser|jasher)$/i
handler.rowner = true

module.exports = handler
