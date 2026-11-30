// fix-section6 (2026-11-29): game target memakai sesi terpadu
// global.gameSessions (engine lib/game.js via _hitoshi-engine, gameType
// 'tebakanime'), bukan conn.tebakanime ala RTXZY — baca sesi terpadu bila
// toko lama kosong. Cek gameType supaya hint tidak bocor dari game lain.
let handler = async (m, { conn }) => {
    conn.tebakanime = conn.tebakanime ? conn.tebakanime : {}
    let id = m.chat
    let ans = null
    if (id in conn.tebakanime) {
        let json = conn.tebakanime[id][1]
        ans = json.jawaban
    } else {
        const s = (global.gameSessions || {})[id]
        if (s && s.gameType === 'tebakanime' && s.jawaban) ans = Array.isArray(s.jawaban) ? s.jawaban.join(' / ') : s.jawaban
    }
    if (!ans) throw false
    m.reply('```' + String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_') + '```\n*BALAS SOALNYA, BUKAN PESAN INI!*')
}
handler.command = /^tbam$/i

handler.limit = true
    
module.exports = handler
