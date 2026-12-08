// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
let handler = async (m, { conn, usedPrefix }) => {
	let caption = `
🚨 Silahkan Pilih Misi Kamu:

🛵 Ojek
🚀 Roket
👮 Polisi
🚶 Rob
☠️ Hitman
🚖 Taxy

Contoh:
${usedPrefix}ojek
`.trim()
	m.reply(caption)
}
handler.help = ['misirpg']
handler.tags = ['info']
handler.command = /^misirpg$|^mis$/i
handler.register = true
handler.group = true
handler.rpg = true
module.exports = handler