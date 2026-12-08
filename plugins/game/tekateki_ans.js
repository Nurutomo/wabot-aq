// Adaptasi dari games-wabot plugins/tekateki_ans.js (2022) untuk wabot-aq v2.7.0 (Baileys 7) — 2026-11-28.
// Perubahan: global.DATABASE._data.users -> global.db.data.users.
// Pola sama dengan plugins/game/tebakgambar_answer.js target (plugin.before, cek reply ke
// pesan soal bot). Companion wajib plugins/game/tekateki.js — tanpa file ini jawaban tidak
// pernah diproses.
const similarity = require('similarity')
const threshold = 0.72
let handler = m => m
handler.before = async function (m) {
    let id = m.chat
    if (!m.quoted || !m.quoted.fromMe || !m.quoted.isBaileys || !/Ketik.*hah/i.test(m.quoted.text)) return !0
    this.tekateki = this.tekateki ? this.tekateki : {}
    if (!(id in this.tekateki)) return m.reply('Soal itu telah berakhir')
    if (m.quoted.id == this.tekateki[id][0].id) {
        let json = JSON.parse(JSON.stringify(this.tekateki[id][1]))
        // m.reply(JSON.stringify(json, null, '\t'))
        if (m.text.toLowerCase() == json.jawaban.toLowerCase().trim()) {
            global.db.data.users[m.sender].exp += this.tekateki[id][2]
            m.reply(`*Benar!*\n+${this.tekateki[id][2]} XP`)
            clearTimeout(this.tekateki[id][3])
            delete this.tekateki[id]
        } else if (similarity(m.text.toLowerCase(), json.jawaban.toLowerCase().trim()) >= threshold) m.reply(`*Dikit Lagi!*`)
        else m.reply(`*Salah!*`)
    }
    return !0
}
handler.exp = 0

module.exports = handler
