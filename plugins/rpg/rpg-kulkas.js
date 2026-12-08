// [Stage 10 Batch E] Diadaptasi dari RTXZY-MD (MIT). Patch lokal: lihat implementation-stage10-batchE.md
let handler = async (m, {command, usedPrefix, args}) => {

	let user = global.db.data.users[m.sender]
  // [Stage 10 Batch E] inisialisasi field RPG RTXZY yang belum ada di user target
  for (const [__k, __v] of Object.entries({ayambakar: 0, ayamgoreng: 0, rendang: 0, steak: 0, babipanggang: 0, gulai: 0, oporayam: 0, vodka: 0, sushi: 0, bandage: 0, ganja: 0, soda: 0, roti: 0, ikanbakar: 0, lelebakar: 0, nilabakar: 0, bawalbakar: 0, udangbakar: 0, pausbakar: 0, kepitingbakar: 0})) if (typeof user[__k] !== 'number') user[__k] = __v

	
    const list = `╭───────────────
│⬡ 🍖 *Ayambakar* : ${user.ayambakar}
│⬡ 🍖 *ikan bakar* : ${user.ikanbakar}
│⬡ 🍖 *lele bakar* : ${user.lelebakar}
│⬡ 🍖 *nila bakar* : ${user.nilabakar}
│⬡ 🍖 *bawal bakar* : ${user.bawalbakar}
│⬡ 🍖 *udang bakar* : ${user.udangbakar}
│⬡ 🍖 *paus bakar* : ${user.pausbakar}
│⬡ 🍖 *kepiting bakar* : ${user.kepitingbakar}
│⬡ 🍗 *Ayamgoreng* : ${user.ayamgoreng}
│⬡ 🥘 *Rendang* : ${user.rendang}
│⬡ 🥩 *Steak* : ${user.steak}
│⬡ 🥠 *Babipanggang* : ${user.babipanggang}
│⬡ 🍲 *Gulaiayam* : ${user.gulai}
│⬡ 🍜 *Oporayam* : ${user.oporayam}
│⬡  🍞 *Roti* : ${user.roti}
│⬡ 🍣 *Sushi* : ${user.sushi}
│⬡ 🍷 *Vodka* : ${user.vodka}
│⬡ 💉 *Bandage* : ${user.bandage}
│⬡ ☘️ *Ganja* : ${user.ganja}
│⬡ 🍺 *Soda* : ${user.soda}
╰───────────────`
m.reply(list) 

}
handler.help = handler.command = ['kulkas']
handler.tags = ['rpg']
handler.register = true
handler.rpg = true
module.exports = handler