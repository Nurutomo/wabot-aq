// fix-section6 (2026-11-29): target menyimpan soal {jawaban} di tingkat atas
// (lihat plugins/game/tekateki_ans.js); sumber RTXZY memakai
// json.data.jawaban — baca keduanya supaya .tete hidup saat game berjalan.
let handler = async (m, { conn }) => {
    conn.tekateki = conn.tekateki ? conn.tekateki : {}
    let id = m.chat
    if (!(id in conn.tekateki)) throw false
    let json = conn.tekateki[id][1]
    let ans = (json.data && json.data.jawaban) || json.jawaban
    if (!ans) throw false
    let clue = String(ans).trim().replace(/[AIUEOaiueo]/g, '_')
    conn.reply(m.chat, '```' + clue + '```\nReply soalnya, bukan pesan ini', conn.tekateki[id][0])
}
handler.command = /^tete$/i
handler.limit = true
module.exports = handler
