// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// Batch D Stage 9 (2026-11-29): adaptasi dari sumber; lihat implementation-stage9-batchD.md
let handler = async (m, { conn, command }) => {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'pinp': 'pinpesan', 'unpi': 'unpinpesan' };
  command = _ALIASMAP[command] || command;
  try {
    if (!m.quoted) {
      return m.reply('Balas pesan yang ingin dipin!')
    }

    const type = command === 'unpinpesan' ? 2 : 1
    // Target: m.react tidak ada; m.quoted tanpa id/chat/fromMe -> id dari
    // m.msg.contextInfo.stanzaId (pola game-session.js / reactsticker.js).
    const stanzaId = (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || null
    if (!stanzaId) return m.reply('Gagal membaca pesan yang di-reply, coba reply ulang.')
    const botJid = conn.user && (conn.user.jid || conn.user.id)

    // Koordinator Stage 9: pin HARUS via socket Baileys mentah. Lewat
    // LegacyClient.sendMessage 2-argumen, buildContent mengubahnya jadi
    // { text: '' } sehingga pin hilang (pola pinchat.js Batch B).
    const sock = conn.sock || conn
    await sock.sendMessage(m.chat, {
      pin: {
        remoteJid: m.chat,
        fromMe: !!botJid && m.quoted.sender === botJid,
        id: stanzaId,
        participant: m.quoted.sender
      },
      type: type
    })

    m.reply(type === 1 ? '📌 Pesan berhasil dipin.' : '📌 Pesan berhasil dilepas pin.')

  } catch (e) {
    console.error(e)
    m.reply(`Gagal: ${e.message || e}`)
  }
}

handler.help = ['pinpesan', 'unpinpesan']
handler.tags = ['group']
handler.command = /^(pinpesan|unpinpesan)$|^pinp$|^unpi$/i

handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler