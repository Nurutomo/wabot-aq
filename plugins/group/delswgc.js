// [Migrasi xorizn 2026-11-30] ESM -> CJS; group-delsw.js -> plugins/group/delswgc.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Batch D Stage 9 (2026-11-29): adaptasi dari sumber; lihat implementation-stage9-batchD.md
let handler = async (m, { conn }) => {
    if (!m.quoted) return m.reply('📌 Reply status grup yang ingin dihapus!\n\nContoh: .delswgc (reply status)')
    // Target: m.quoted tidak punya .id; id pesan reply ada di m.msg.contextInfo.stanzaId.
    const quotedId = (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || m.quoted.id
    if (!quotedId) return m.reply('❌ Gagal membaca pesan yang di-reply, coba reply ulang.')

    try {
        await conn.sendMessage(m.chat, {
            delete: {
                remoteJid: m.chat,
                fromMe: false,
                id: quotedId,
                participant: m.quoted.sender,
            }
        })
        
        return m.reply('✅ Status berhasil dihapus!')
    } catch (e) {
        console.error('Error:', e)
        return m.reply('❌ Gagal menghapus status.\n\nPastikan bot adalah admin grup dan reply ke pesan status yang benar.')
    }
}

handler.command = ['delswgc', 'dlsw']
handler.admin = true

module.exports = handler;
