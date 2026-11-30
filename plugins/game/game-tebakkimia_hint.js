// fix-section6 (2026-11-29): toko sesi target adalah conn.tebakkimia (bukan
// conn.kimia ala RTXZY) dan jawabannya di json.name (lihat
// plugins/game/tebakkimia_ans.js); sumber RTXZY memakai json.lambang —
// baca ketiganya supaya .kmi hidup saat game target berjalan.
let handler = async (m, { conn }) => {
    conn.tebakkimia = conn.tebakkimia ? conn.tebakkimia : {}
    let id = m.chat
    if (!(id in conn.tebakkimia)) throw false
    let json = conn.tebakkimia[id][1]
    let ans = json.name || json.lambang || json.jawaban
    if (!ans) throw false
    // kalau ini error clue nya ak mau ada tanda (_) nya ganti string dalam function di bawah ini jadi huruf kecil
    let clue = String(ans).replace(/[BCDFGHJKLMNPQRSTVWXYZ]/gi, '_')
    m.reply('```' + clue + '```')
}
handler.command = /^kmi/i
handler.limit = true
module.exports = handler

//gh: dana_putra13
