// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, { conn, text }) => {
    if (!text) throw '• *Contoh :* .bebaskan 62×××'
    let who
    if (m.isGroup) who = m.mentionedJid[0]
    else who = m.chat
    if (!who) throw 'Tag orang yang ingin dibebaskan dari penjara'
    
    let users = global.db.data.users
    if (!users[who]) throw 'Pengguna tidak ada dalam database'

    
    // Mengecek pekerjaan pengguna yang meminta untuk membebaskan
    if (users[m.sender].job !== 'polisi') throw 'Anda harus menjadi polisi untuk melakukan tindakan ini.'
    
    users[who].jail = false
    m.reply('☑️ Berhasil membebaskan dari penjara') // [Stage 10 Batch E] react via sendMessage tidak didukung LegacyClient (jadi pesan teks kosong)
}
handler.help = ['bebaskan']
handler.tags = ['rpg']
handler.command = /^bebaskan$|^beb$/i
handler.owner = false
handler.admin = false
handler.rpg = true

module.exports = handler