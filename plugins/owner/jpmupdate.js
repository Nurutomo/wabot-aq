// JPM Update — kirim update/changelog ke semua grup (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/jpmupdate.js.
// Perbedaan dari sumber:
//   - Kontrak aurora -> kontrak wabot-aq; db.setting('jpmBlacklist'/'jedaJpm')
//     diganti lib/jpm.js; timeHelper.formatDate diganti formatter tanggal
//     Indonesia inline; hsAsset + contextInfo newsletter saluran sumber
//     DIBUANG; config.bot.version diganti 'v1.0' bila versi tidak diberikan
//     di argumen.
//   - Format dipertahankan: `.jpmupdate <versi> | <changelog>` (pemisah `|`,
//     `\n` literal untuk baris baru). Menghormati global.statusjpm /
//     global.stopjpm yang sama dengan .jpm/.jpmht (bisa dihentikan .stopjpm).
//   - Bukan duplikat .broadcastgroups target: itu broadcast teks mentah ke
//     semua grup; ini membungkus changelog dengan format versi + tanggal +
//     estimasi + rekap, khusus pengumuman update.
// RISIKO: sama seperti JPM lain — broadcast massal bisa membuat nomor bot
// dibatasi WhatsApp; delay + blacklist berlaku di sini.
const { getBlacklist, getDelay, fetchGroupsSafe } = require('../../lib/jpm')

const rawSock = (conn) => (conn && conn.sock) || conn

async function react(conn, m, text) {
  try {
    const sock = rawSock(conn)
    await sock.sendMessage(m.chat, { react: { text, key: m.key } })
  } catch {}
}

function formatDateID() {
  try {
    return new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' })
  } catch { return new Date().toDateString() }
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  if (global.statusjpm) {
    return m.reply(`❌ *GAGAL*\n\n> JPM sedang berjalan. Ketik \`${usedPrefix}stopjpm\` untuk menghentikan.`)
  }

  const input = (text || '').trim()
  if (!input) {
    return m.reply(
      `📢 *JPM UPDATE (PENGUMUMAN)*\n\n` +
      `Kirim informasi update / changelog ke seluruh grup!\n\n` +
      `*FORMAT PENGGUNAAN:*\n` +
      `• \`${usedPrefix}jpmupdate <versi> | <isi changelog>\`\n\n` +
      `*CONTOH:*\n` +
      `> \`${usedPrefix}jpmupdate v3.0 | Fitur Baru:\\n- JPM Hidetag\\n- Sistem AFK Baru\\n- Perbaikan bug system\`\n\n` +
      `_(Note: Gunakan \\n untuk membuat baris baru/enter)_`
    )
  }

  let version = 'v1.0'
  let changelog = input
  if (input.includes('|')) {
    const parts = input.split('|')
    version = parts[0].trim()
    changelog = parts.slice(1).join('|').trim()
  }
  if (!changelog) return m.reply(`❌ Changelog tidak boleh kosong.`)
  changelog = changelog.replace(/\\n/g, '\n')

  await react(conn, m, '🕕')

  try {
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
    const dateStr = formatDateID()
    const updateMessage =
      `🚀 *UPDATE !! | ${version}*\n\n` +
      `📅 *Tanggal:* ${dateStr}\n\n` +
      `*CHANGELOG:*\n` +
      `${changelog}\n\n` +
      `*CATATAN TERBARU:*\n` +
      `> 💡 Ketik *${usedPrefix}menu* untuk mengeksplorasi fitur-fitur ini.\n` +
      `> 📢 _Terima kasih telah menggunakan bot ini_`

    await m.reply(
      `📢 *JPM UPDATE*\n\n` +
      `🏷️ Versi: \`${version}\`\n` +
      `👥 Target: \`${groupIds.length}\` grup\n` +
      `⏱️ Jeda: \`${jedaJpm}ms\`\n` +
      `📊 Estimasi: \`${Math.ceil((groupIds.length * jedaJpm) / 60000)} menit\`\n\n` +
      `> Memulai broadcast update...`
    )

    global.statusjpm = true
    let successCount = 0
    let failedCount = 0

    for (const groupId of groupIds) {
      if (global.stopjpm) {
        delete global.stopjpm
        delete global.statusjpm
        return m.reply(
          `⏹️ *JPM UPDATE DIHENTIKAN*\n\n` +
          `> ✅ Berhasil: \`${successCount}\`\n` +
          `> ❌ Gagal: \`${failedCount}\`\n` +
          `> ⏸️ Sisa: \`${groupIds.length - successCount - failedCount}\``
        )
      }
      try {
        await sock.sendMessage(groupId, { text: updateMessage })
        successCount++
      } catch { failedCount++ }
      await new Promise(resolve => setTimeout(resolve, jedaJpm))
    }

    delete global.statusjpm
    await react(conn, m, '✅')
    return m.reply(
      `✅ *JPM UPDATE SELESAI!*\n\n` +
      `✅ Sukses: ${successCount}\n` +
      `❌ Gagal: ${failedCount}\n` +
      `📊 Total: ${groupIds.length}`
    )
  } catch (error) {
    delete global.statusjpm
    delete global.stopjpm
    await react(conn, m, '❌')
    return m.reply(`❌ *Gagal mengirim JPM Update*\n\n> ${error.message}`)
  }
}

handler.help = ['jpmupdate <versi> | <changelog>']
handler.tags = ['owner']
handler.command = /^(jpmupdate|updatejpm|broadcastupdate|shareupdate|jpmu|upda|bte|sh)$/i
handler.rowner = true

module.exports = handler
