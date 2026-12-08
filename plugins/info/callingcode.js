// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/info/callingcode.js -> plugins/info/callingcode.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 12 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage12-batchE.md).
const fetch = require('node-fetch');

const pluginConfig = {
  name: "callingcode",
  alias: ['call'],
  category: "info",
  description: "",
  usage: "",
  example: "",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 3,
  energi: 1,
  isEnabled: true,
};

async function handler(m, { text, prefix, command }) {
    const usedPrefix = prefix || m.prefix || ".";
  if (!text) return m.reply(`Example: ${usedPrefix}${command} 62`)

  try {
    // [Stage 12 Batch E] API('lol', ...) tidak ada di target; REST Countries
    // v3/v5 sudah tidak melayani (mengembalikan JSON "version deprecated").
    // Pakai CountriesNow publik (tanpa key): codes + capital + iso, paralel.
    const code = text.trim().replace(/[^0-9]/g, '')
    if (!code) throw 'Kode tidak ditemukan atau API sedang error'
    const get = async (path) => {
      const r = await fetch(`https://countriesnow.space/api/v0.1/countries/${path}`, { timeout: 15000 })
      if (!r.ok) throw 'API Error'
      const j = await r.json()
      if (j.error) throw 'API Error'
      return j.data || []
    }
    const [codes, capitals, isos] = await Promise.all([
      get('codes'), get('capital'), get('iso'),
    ])
    const hit = codes.find(c => String(c.dial_code || '').replace(/[^0-9]/g, '') === code)
    if (!hit) throw 'Kode tidak ditemukan atau API sedang error'
    const cap = capitals.find(c => c.name === hit.name)
    const iso = isos.find(c => c.name === hit.name)
    const iso2 = hit.code || iso?.Iso2 || '-'
    const iso3 = iso?.Iso3 || '-'

    let msg = `
📞 *Calling Code Information*

🌍 Negara      : ${hit.name || '-'}
📱 Kode Telp   : ${hit.dial_code || ('+' + code)}
🏙️ Ibu Kota    : ${cap?.capital || '-'}
🗺️ Region      : -
🔖 ISO2        : ${iso2}
🔖 ISO3        : ${iso3}
🌐 Domain      : ${iso2 !== '-' ? '.' + String(iso2).toLowerCase() : '-'}
`.trim()

    m.reply(msg)

  } catch (e) {
    m.reply('Kode tidak ditemukan atau API sedang error')
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
