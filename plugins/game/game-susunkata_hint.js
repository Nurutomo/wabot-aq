// fix-section6 (2026-11-29): game target memakai sesi terpadu
// global.gameSessions (engine lib/game.js, gameType 'susunkata'), bukan
// conn.susun ala RTXZY — baca sesi terpadu bila toko lama kosong. Cek
// gameType supaya hint tidak bocor dari game lain yang sedang berjalan.
let handler = async (m, { conn }) => {
    conn.susun = conn.susun ? conn.susun : {}
    let id = m.chat
    let ans = null
    if (id in conn.susun) {
        let json = conn.susun[id][1]
        ans = json.jawaban
    } else {
        const s = (global.gameSessions || {})[id]
        if (s && s.gameType === 'susunkata' && s.jawaban) ans = Array.isArray(s.jawaban) ? s.jawaban.join(' / ') : s.jawaban
    }
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[AIUEOaiueo]/g, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^susn/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
