// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/fun/artinama2.js -> plugins/fun/artinama2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch D 2026-11-29] artinama2 — xorizn-bot src/engine/zenith/plugins/fun/artinama2.js (ISC).
// Adaptasi dari sumber (kredit fitur: xorizn-bot):
// - 'request' (callback) diganti axios GET + timeout 15 dtk (pola yang sama dipakai file lain).
// - 'node-fetch' impor tak terpakai dibuang; 'FEATURE_CREDIT' export dibuang (tak dipakai).
// - Balasan sumber mengandung bug (nama ditulis 2x, arti tidak tampil) -> diperbaiki:
//   'Arti Dari Nama <nama> adalah:\n<hasil parse>'.
// - Guard bila pola 'arti:' tidak ditemukan (primbon berubah layout) -> balasan jelas.
// - primbon.com terverifikasi dari VPS: HTTP 200 + pola 'arti:' ter-parse (2026-11-29).
const axios = require('axios');
const cheerio = require('cheerio');

let handler = async (m, { text }) => {
  if (!text) return m.reply('Namanya siapa?')
  let nama = text.trim()
  try {
    const { data: body } = await axios.get(
      'http://www.primbon.com/arti_nama.php?nama1=' + encodeURIComponent(nama) + '&proses=+Submit%21+',
      { timeout: 15000, maxRedirects: 5 }
    )
    let $ = cheerio.load(body)
    let html = $.html() || ''
    let y = html.split('arti:')[1]
    if (!y) return m.reply(`Arti nama *${nama}* tidak ditemukan. Coba nama lain.`)
    let t = y.split('method="get">')[1]
    let f = t ? y.replace(t, ' ') : y
    let x = f.replace(/<br\s*[/]?>/gi, '\n')
    let h = x.replace(/<[^>]*>?/gm, '').trim()
    if (!h) return m.reply(`Arti nama *${nama}* tidak ditemukan. Coba nama lain.`)
    m.reply(`Arti Dari Nama ${nama} adalah:\n\n${h}`)
  } catch (e) {
    console.error('[artinama2]', e?.message || e)
    m.reply('❌ Gagal mengambil arti nama. Coba lagi nanti.')
  }
}

const pluginConfig = {
  name: 'artinama2',
  alias: ['rtnm'],
  category: 'fun',
  description: 'Mencari arti sebuah nama (implementasi Tensura).',
  usage: '.artinama2 <nama>',
  example: '.artinama2 <nama>',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

module.exports = wrapRichbot(pluginConfig, handler);
