// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage10-BatchF] Patch: global.rpg.emoticon -> emoticon lokal; nilai buah undefined -> 0.
// [Stage10-BatchF] Pengganti global.rpg.emoticon (tidak ada di target).
const EMO = { pisang: '\u{1F34C}', anggur: '\u{1F347}', mangga: '\u{1F96D}', jeruk: '\u{1F34A}', apel: '\u{1F34E}', bibitpisang: '\u{1F331}', bibitanggur: '\u{1F331}', bibitmangga: '\u{1F331}', bibitjeruk: '\u{1F331}', bibitapel: '\u{1F331}', money: '\u{1F4B0}', wood: '\u{1FAB5}', rock: '\u{1FAA8}', string: '\u{1F9F5}', iron: '\u{26D3}\u{FE0F}', trash: '\u{1F5D1}\u{FE0F}', limit: '\u{1F3AB}', diamond: '\u{1F48E}', banteng: '\u{1F402}', harimau: '\u{1F405}', gajah: '\u{1F418}', kambing: '\u{1F410}', panda: '\u{1F43C}', buaya: '\u{1F40A}', kerbau: '\u{1F403}', sapi: '\u{1F404}', monyet: '\u{1F412}', ayam: '\u{1F414}', babi: '\u{1F416}', babihutan: '\u{1F417}' }
const emoticon = (s) => EMO[s] || '\u2726'
let handler = async (m, { conn }) => {
	let user = global.db.data.users[m.sender]
	let text = `
*\`Gudang Buah Kamu\`*

✿ ${emoticon("pisang")} Pisang : ${toRupiah(user.pisang || 0)}
✿ ${emoticon("anggur")} Anggur : ${toRupiah(user.anggur || 0)}
✿ ${emoticon("mangga")} Mangga : ${toRupiah(user.mangga || 0)}
✿ ${emoticon("jeruk")} Jeruk : ${toRupiah(user.jeruk || 0)}
✿ ${emoticon("apel")} Apel : ${toRupiah(user.apel || 0)}
`.trim()
	m.reply(text)
}

handler.help = ['buah']
handler.tags = ['rpg']
handler.menufun = ['buah']
handler.tagsfun = ['rpg']
handler.command = /^((list)?(buah|fruits?)|lish)$/i
handler.group = true
handler.rpg = true
module.exports = handler
const toRupiah = number => parseInt(number).toLocaleString().replace(/,/g, ".")