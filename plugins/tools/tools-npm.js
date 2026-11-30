// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 13 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage13-batchE.md).
// - http -> https (registry.npmjs.com).
const fetch = require('node-fetch')
let handler = async (m, { text }) => {
	if (!text) throw 'Input Query'
	let res = await fetch(`https://registry.npmjs.com/-/v1/search?text=${text}`)
	let { objects } = await res.json()
	if (!objects.length) throw `Query "${text}" not found :/`
	let txt = objects.map(({ package: pkg }) => {
		return `*${pkg.name}* (v${pkg.version})\n_${pkg.links.npm}_\n_${pkg.description}_`
	}).join`\n\n`
	m.reply(txt)
}
handler.help = ['npmsearch']
handler.tags = ['tools']
handler.command = /^npm(search)?$|^nph$/i
//maapin hyzer
module.exports = handler
