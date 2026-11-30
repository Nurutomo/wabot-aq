// fix-section6 (2026-11-29): target menyimpan soal xteam {result:{jawaban}}
// (lihat plugins/game/siapakahaku_ans.js); sumber RTXZY memakai json.jawaban
// langsung — baca keduanya supaya .maka hidup saat game target berjalan.
let handler = async (m, { conn }) => {
    conn.siapakahaku = conn.siapakahaku ? conn.siapakahaku : {}
    let id = m.chat
    if (!(id in conn.siapakahaku)) throw false
    let json = conn.siapakahaku[id][1]
    let ans = (json.result && json.result.jawaban) || json.jawaban
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^maka$/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
