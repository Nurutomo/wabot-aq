// fix-section6 (2026-11-29): target menyimpan soal xteam {result:{jawaban}}
// (lihat plugins/game/asahotak_ans.js); sumber RTXZY memakai json.jawaban
// langsung — baca keduanya supaya .toka hidup saat game target berjalan.
let handler = async (m, { conn }) => {
    conn.asahotak = conn.asahotak ? conn.asahotak : {}
    let id = m.chat
    if (!(id in conn.asahotak)) throw false
    let json = conn.asahotak[id][1]
    let ans = (json.result && json.result.jawaban) || json.jawaban
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[bcdfghjklmnpqrstvwxyz]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^toka/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
