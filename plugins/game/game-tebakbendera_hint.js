// fix-section6 (2026-11-29): game target memakai sesi terpadu
// global.gameSessions (engine lib/game.js, gameType 'tebakbendera'), bukan
// conn.tebakbendera2 ala RTXZY — baca sesi terpadu bila toko lama kosong. Cek
// gameType supaya hint tidak bocor dari game lain yang sedang berjalan.
let handler = async (m, { conn }) => {
    conn.tebakbendera2 = conn.tebakbendera2 ? conn.tebakbendera2 : {}
    let id = m.chat
    let ans = null
    if (id in conn.tebakbendera2) {
        let json = conn.tebakbendera2[id][1]
        ans = json.nama
    } else {
        const s = (global.gameSessions || {})[id]
        if (s && s.gameType === 'tebakbendera' && s.jawaban) ans = Array.isArray(s.jawaban) ? s.jawaban.join(' / ') : s.jawaban
    }
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^teii/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
