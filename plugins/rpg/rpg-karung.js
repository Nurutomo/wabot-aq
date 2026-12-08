// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
const parseMention = (text = '') => [...String(text).matchAll(/@(\d{5,16})/g)].map(v => v[1] + '@s.whatsapp.net') // [Stage 10 Batch E] pengganti conn.parseMention (tidak ada di LegacyClient)
let handler = async (m, { conn, usedPrefix }) => {
	let user = global.db.data.users[m.sender]
  // [Stage 10 Batch E] inisialisasi field RPG RTXZY yang belum ada di user target
  for (const [__k, __v] of Object.entries({kaleng: 0, botol: 0, kardus: 0})) if (typeof user[__k] !== 'number') user[__k] = __v

	let cap = `*━ ❨ Karung Hasil Mulung ❩ ━*

=> *Berikut Karung :*  @${m.sender.split`@`[0]}

*Kaleng = [ ${user.kaleng} ]*
*Botol = [ ${user.botol} ]*
*Kardus = [ ${user.kardus} ]*
*Sampah = [ ${user.sampah} ]*

Gunakan *${usedPrefix}sell* untuk dijual`

	conn.reply(m.chat, cap, m, { mentions: parseMention(cap) } )
}

handler.help = ['karung']
handler.tags = ['rpg']
handler.command = /^(karung)$/i
handler.rpg = true

module.exports = handler