// JPM Hidetag — kirim pesan ke semua grup dengan tag semua member (owner-only).
// Diadaptasi Stage 8 Batch B (2026-11-29) dari xorizn-bot (ISC)
// src/engine/aurora/plugins/jpm/jpmht.js.
// Perbedaan dari sumber:
//   - Kontrak aurora -> kontrak wabot-aq; db.setting diganti lib/jpm.js;
//     cek mode grup 'botmode md' DIBUANG (target tidak punya); thumb hsAsset
//     + contextInfo newsletter saluran sumber DIBUANG.
//   - Media: reply foto/video via m.quoted.download() (pola target).
//   - Daftar mention diambil dari peserta grup hasil groupFetchAllParticipating
//     (fallback conn.groupMetadata per grup bila peserta kosong).
//   - Menghormati global.statusjpm / global.stopjpm yang sama dengan
//     .jpm/.jpmupdate (bisa dihentikan .stopjpm).
// RISIKO: hidetag massal ke semua grup paling agresif dari keluarga JPM —
// men-tag semua member di banyak grup sekaligus besar kemungkinan memicu
// pembatasan WhatsApp dan keluhan anggota grup. Pakai seperlunya saja.
const { getBlacklist, getDelay, fetchGroupsSafe } = require('../../lib/jpm')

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

async function getMentions(sock, groupId, groupData) {
  let participants = (groupData && groupData.participants) || []
  if (!participants.length) {
    try {
      const meta = await sock.groupMetadata(groupId)
      participants = meta.participants || []
    } catch {}
  }
  return participants.map(p => p.id || p.jid).filter(Boolean)
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = rawSock(conn)
  const pesan = (text || '').trim()
  if (!pesan) {
    return m.reply(
      `📢 *JPM HIDETAG (JASA PESAN MASSAL)*\n\n` +
      `Sistem broadcast otomatis ke seluruh grup dengan tag semua member (hidetag).\n\n` +
      `*PENGGUNAAN:*\n` +
      `• *${usedPrefix}jpmht <pesan>* — Mengirim JPM hidetag teks biasa\n` +
      `• *${usedPrefix}jpmht (reply foto/video)* — Mengirim JPM hidetag dengan media\n\n` +
      `*CONTOH:*\n` +
      `> \`${usedPrefix}jpmht Halo semuanya! Jangan lupa cek channel kita ya.\``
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
      `📢 *JPM HIDETAG*\n\n` +
      `📝 Pesan: \`${pesan.substring(0, 50)}${pesan.length > 50 ? '...' : ''}\`\n` +
      `📷 Media: \`${media ? media.type : 'Tidak'}\`\n` +
      `👥 Target: \`${groupIds.length}\` grup\n` +
      `⏱️ Jeda: \`${jedaJpm}ms\`\n\n` +
      `> Memulai JPM hidetag...`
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
          `> ✅ Berhasil: \`${successCount}\`\n` +
          `> ❌ Gagal: \`${failedCount}\``
        )
      }
      try {
        const mentions = await getMentions(sock, groupId, allGroups[groupId])
        if (media) {
          await sock.sendMessage(groupId, { [media.type]: media.buffer, caption: pesan, mentions })
        } else {
          await sock.sendMessage(groupId, { text: pesan, mentions })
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
      `✅ *JPM HIDETAG SELESAI*\n\n` +
      `✅ Berhasil: \`${successCount}\`\n` +
      `❌ Gagal: \`${failedCount}\`\n` +
      `📊 Total: \`${groupIds.length}\``
    )
  } catch (error) {
    delete global.statusjpm
    await react(conn, m, '❌')
    return m.reply(`❌ *Gagal mengirim JPM Hidetag*\n\n> ${error.message}`)
  }
}

handler.help = ['jpmht <pesan>']
handler.tags = ['owner']
handler.command = /^(jpmht|jpmhidetag|jpmh)$/i
handler.rowner = true

module.exports = handler
