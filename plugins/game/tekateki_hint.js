// Adaptasi dari games-wabot plugins/tekateki_hint.js (2022) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan: tidak ada perubahan perilaku. Companion plugins/game/tekateki.js (.hah).
// Command `hah` terverifikasi bebas di target sebelum pemasangan.
let handler = async (m, { conn }) => {
    conn.tekateki = conn.tekateki ? conn.tekateki : {}
    let id = m.chat
    if (!(id in conn.tekateki)) throw false
    let json = conn.tekateki[id][1]
    m.reply('```' + json.jawaban.toLowerCase().replace(/[bcdfghjklmnpqrstvwxyz]/g, '_') + '```')
}
handler.command = /^hah$/i
handler.limit = true
module.exports = handler
