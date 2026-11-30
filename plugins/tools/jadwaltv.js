// [Migrasi RYO-YAMADA-MD 2026-11-30] ESM -> CJS (plugins-foreign/RYO-YAMADA-MD -> plugins/).
// [Stage 13 Batch C 2026-11-29] Baca jadwaltv.json via path.join(__dirname, ...) (file data ikut di samping plugin, bukan ./src/); input user di-escape sebelum RegExp.
const fs = require('fs')
const path = require('path')
const axios = require('axios')
const cheerio = require('cheerio')

let handler = async (m, { text }) => {
	if (!text) throw 'Input Query'
	let res = await jadwalTV(text)
	let txt = res.result.map((v) => `[${v.jam.replace('WIB', ' WIB')}] ${v.acara}`).join`\n`
	m.reply(`Jadwal TV ${res.channel}\n\n${txt}`)
}
handler.help = ['jadwaltv']
handler.tags = ['tools']
handler.command = /^jadwaltv$|^jav$/i

module.exports = handler
async function jadwalTV(name) {
	let list = JSON.parse(fs.readFileSync(path.join(__dirname, 'jadwaltv.json'), 'utf-8'))
	let esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
	let data = list.find((v) => (new RegExp(esc, 'gi')).test(v.channel)), result = []
	if (!data) throw 'List Channel Yg Tersedia:\n\n' + list.map(v => v.channel).sort().join('\n')
	let html = (await axios.get(`https://www.jadwaltv.net/${data.isPay ? 'jadwal-pay-tv/' : ''}${data.value}`)).data
	let $ = cheerio.load(html)
	$('div > table.table').find('tbody > tr').slice(1).each(function () {
		let jam = $(this).find('td').eq(0).text()
		let acara = $(this).find('td').eq(1).text()
		if (!/Jadwal TV/gi.test(acara) && !/Acara/gi.test(acara)) result.push({ jam, acara })
	})
	return { channel: data.channel.toUpperCase(), result }
}
/*
async function listJadwalTV() {
	let html = (await axios.get('https://www.jadwaltv.net/jadwal-pay-tv')).data
	let $ = cheerio.load(html), result = []
	$('#channelPayTVDropdown.dropdown > option').get().map((v) => {
		let name = $(v).text().toLowerCase()
		result.push({ value: $(v).val(), channel: name, isPay: true })
	})
	return [
		{ value: 'channel/antv', channel: 'antv', isPay: false },
		{ value: 'channel/gtv', channel: 'gtv', isPay: false },
		{ value: 'channel/indosiar', channel: 'indosiar', isPay: false },
		{ value: 'channel/inewstv', channel: 'inews tv', isPay: false },
		{ value: 'channel/kompastv', channel: 'kompas tv', isPay: false },
		{ value: 'channel/metrotv', channel: 'metro tv', isPay: false },
		{ value: 'channel/mnctv', channel: 'mnctv', isPay: false },
		{ value: 'channel/nettv', channel: 'net tv', isPay: false },
		{ value: 'channel/ochannel', channel: 'ochannel', isPay: false },
		{ value: 'channel/rcti', channel: 'rcti', isPay: false },
		{ value: 'channel/rtv', channel: 'rtv', isPay: false },
		{ value: 'channel/sctv', channel: 'sctv', isPay: false },
		{ value: 'channel/trans7', channel: 'trans7', isPay: false },
		{ value: 'channel/transtv', channel: 'transtv', isPay: false },
		{ value: 'channel/tvone', channel: 'tvone', isPay: false },
		{ value: 'channel/tvri', channel: 'tvri', isPay: false },
		...result
	]
}
*/
