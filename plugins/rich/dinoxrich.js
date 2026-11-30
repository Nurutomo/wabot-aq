// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rich/dinoxrich.js -> plugins/rich/dinoxrich.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
 * Diadaptasi dari richbot (Arthazy, lisensi ISC) untuk wabot-aq.
 * Sumber: richbot/plugins/rich/dinoxrich.js — fitur kartu HTML interaktif.
 * Perubahan: engine diganti ke rich-engine wabot (tema Higanbana, JID bot
 * dari koneksi, bukan hardcode), modul internal htmlcard/dquote yang
 * ter-embed dihapus (sudah disediakan engine), branding Elysia/Arthazy
 * diganti wabot-aq. Atribusi pembuat asli (Arthazy) dipertahankan
 * sesuai lisensi ISC.
 */
const { createRichRunner } = require('../../lib/rich-engine')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "dinoxrich",
  alias: [],
  category: "rich",
  description: 'Dino Run versi wabot-aq: lompati kaktus dan burung',
  usage: ".dinoxrich",
  example: ".dinoxrich",
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

const libs = {}

const feature = (module, exports, require) => {
const { sendHtmlCard } = require('../htmlcard')

const SOURCE_URL = 'https://raw.githubusercontent.com/YanLynnn/data/refs/heads/main/dino.html'
const TTL_MS = 900000
let cache = null, cacheAt = 0

async function loadHtml() {
  if (cache && Date.now() - cacheAt < TTL_MS) return cache
  const res = await fetch(SOURCE_URL, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`Gagal ambil rich (status ${res.status})`)
  const html = await res.text()
  cache = html
  cacheAt = Date.now()
  return html
}

module.exports = {
  name: 'dinoxrich',
  alias: [],
  category: 'rich',
  desc: 'Dino Run versi wabot-aq: lompati kaktus dan burung',
  run: async ({ sock, m, reply }) => {
    try {
      let html = await loadHtml()
      const wideCss = '<style>html,body{margin:0!important;padding:0!important;width:100%!important;}body>div,main,.card,.container,.wrap,.app,.game,.box{width:100%!important;max-width:100%!important;margin:0!important;box-sizing:border-box!important;}canvas{width:100%!important;height:auto!important;display:block!important;}</style>'
      html = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, wideCss + '</head>') : wideCss + html
      await sendHtmlCard(sock, m, html, 'Dino Run X', '🦖')
    } catch (e) {
      reply(`❌ Gagal memuat rich: ${e.message}`)
    }
  },
}
}

const handler = createRichRunner(libs, feature);
module.exports = wrapRichbot(pluginConfig, handler)