// Stage 5 Batch A (2026-11-29): alias prem/premium/premiumlist ditambahkan —
// sumber ShiraoriBOT-V3 listprem.js TIDAK dipasang sebagai file sendiri (duplikat
// fitur + baca store asing src/premium.json yang kosong di target + flag
// handler.owner=false sehingga siapa pun bisa list premium); alias ini memakai
// satu-satunya jalur listprem target (global.prems, owner-only).
/*
   Silahkan Di Pakek
   Tapi Bantu Rapihin :v
   Buatan: Miaweers
*/

let handler = async (m, { conn }) => {
  let prem = global.prems.map(v => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter(v => v != conn.user.jid)
  conn.reply(m.chat, `「 List Premium 」
` + prem.map(v => '- @' + v.replace(/@.+/, '')).join`\n`, m, { contextInfo: { mentionedJid: prem } })
}
handler.help = ['premlist']
handler.tags = ['owner']
handler.command = /^(listprem|premlist|prem|premium|premiumlist|lem|pre|prm|prmm)$/i
handler.owner = true

module.exports = handler
