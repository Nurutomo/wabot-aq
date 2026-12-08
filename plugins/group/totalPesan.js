let handler = async (m, { conn }) => {
    let id = m.chat
    const raw = conn.sock || conn
    // [Audit 2026-12-05] LegacyClient tidak punya loadAllMessages (API Baileys 3).
    // Baileys 7 memakai fetchMessageHistory yang butuh key+timestamp; fitur ini
    // dibuat gagal dengan pesan jelas, bukan TypeError.
    if (typeof raw.fetchMessageHistory !== 'function')
        return m.reply('Fitur total pesan belum didukung oleh klien WhatsApp saat ini.')
    let mCount = {}
    let totalM = 0
    try {
        await raw.fetchMessageHistory(100, m.key || { remoteJid: id, id: '', fromMe: false }, Math.floor(Date.now() / 1000))
    } catch (e) {
        return m.reply('Gagal mengambil riwayat pesan: ' + (e && e.message ? e.message : e))
    }
    m.reply('Riwayat pesan diminta. Fitur rekap otomatis belum tersedia di versi ini.')
}
handler.help = ['totalpesan']
handler.tags = ['group']

handler.command = /^totalpesan$|^tot$/i

module.exports = handler