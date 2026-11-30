// fix-section6 (2026-11-29): game target memakai sesi terpadu
// global.gameSessions (engine lib/game.js via _hitoshi-engine, gameType
// 'tebakjkt' dari perintah .tebakjkt), bukan conn.tebakjkt ala RTXZY — baca
// sesi terpadu bila toko lama kosong. Cek gameType supaya hint tidak bocor
// dari game lain yang sedang berjalan.
let handler = async (m, { conn }) => {
    conn.tebakjkt = conn.tebakjkt ? conn.tebakjkt : {}
    let id = m.chat
    let ans = null
    if (id in conn.tebakjkt) {
        let json = conn.tebakjkt[id][1]
        ans = json.jawaban
    } else {
        const s = (global.gameSessions || {})[id]
        if (s && s.gameType === 'tebakjkt' && s.jawaban) ans = Array.isArray(s.jawaban) ? s.jawaban.join(' / ') : s.jawaban
    }
    if (!ans) throw false
    m.reply('```' + String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_') + '```\n*BALAS SOALNYA, BUKAN PESAN INI!*')
}
handler.command = /^jkcu$/i

handler.limit = true
    
module.exports = handler
