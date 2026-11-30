// fix-section6 (2026-11-29): toko sesi target adalah conn.tebakkata (bukan
// conn.tbkata ala RTXZY) dan soal xteam {result:{jawaban}} (lihat
// plugins/game/tebakkata_ans.js) — baca toko + bentuk yang benar.
let handler = async (m, { conn }) => {
    conn.tebakkata = conn.tebakkata ? conn.tebakkata : {}
    let id = m.chat
    if (!(id in conn.tebakkata)) throw false
    let json = conn.tebakkata[id][1]
    let ans = (json.result && json.result.jawaban) || json.jawaban
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[BCDFGHJKLMNPQRSTFWXYZ]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^tkaa/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
