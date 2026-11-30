// fix-section6 (2026-11-29): target menyimpan soal {answer} sebagai
// json.jawaban (lihat plugins/game/tebaklirik_ans.js); sumber RTXZY memakai
// json.answer — baca keduanya supaya .liga hidup saat game target berjalan.
let handler = async (m, { conn }) => {
    conn.tebaklirik = conn.tebaklirik ? conn.tebaklirik : {}
    let id = m.chat
    if (!(id in conn.tebaklirik)) throw false
    let json = conn.tebaklirik[id][1]
    let ans = json.jawaban || json.answer
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^liga/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
