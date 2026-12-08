const pilihan = ['batu', 'gunting', 'kertas']
const Case = str => str[0].toUpperCase() + str.slice(1).toLowerCase()
let handler = async (m, { text, usedPrefix }) => {
    let salah = `Pilihan yang tersedia Gunting, Kertas, Batu\n\n*Contoh* : ${usedPrefix}suit gunting\n`
    if (!text) throw salah
    if (!pilihan.includes(text.toLowerCase())) throw salah
    let suitP1 = pilihan.indexOf(text.toLowerCase())
    let suitPC = Math.floor(Math.random() * 3)
    let kamu = Case(pilihan[suitP1])
    let bot = Case(pilihan[suitPC])
    let state = `Kamu: ${kamu}\nBot: ${bot}`
    let user = global.db.data.users[m.sender]
    if (suitP1 === suitPC) {
        user.exp += 100
        m.reply(`*Kita Seri*\n\n${state}\n\nPoin (±)100 XP`)
    } else if ((suitP1 + 1) % 3 === suitPC) {
        user.exp += 300
        m.reply(`*Kamu Menang*\n\n${state}\n\nPoin (+)300 XP`)
    } else if ((suitP1 - 1) % 3 === suitPC) {
        user.exp -= 300
        m.reply(`*Kamu Kalah*\n\n${state}\n\nPoin (-)300 XP`)
    } else throw 'Terjadi kesalahan'
}
// [Audit bentrok 2026-12-04] 'suit' milik plugins/game/game-suit.js (hadiah uang);
// 'suit2' sudah dipakai plugins/game/suitpvp.js. Versi berhadiah XP ini dipanggil .suitxp.
handler.help = ['suitxp [gunting|batu|kertas]']
handler.tags = ['game']

handler.command = /^(suitxp)$/i

module.exports = handler
