// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rich/planerich.js -> plugins/rich/planerich.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
 * Diadaptasi dari richbot (Arthazy, lisensi ISC) untuk wabot-aq.
 * Sumber: richbot/plugins/rich/planerich.js — fitur kartu HTML interaktif.
 * Perubahan: engine diganti ke rich-engine wabot (tema Higanbana, JID bot
 * dari koneksi, bukan hardcode), modul internal htmlcard/dquote yang
 * ter-embed dihapus (sudah disediakan engine), branding Elysia/Arthazy
 * diganti wabot-aq. Atribusi pembuat asli (Arthazy) dipertahankan
 * sesuai lisensi ISC.
 */
const { createRichRunner } = require('../../lib/rich-engine')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
  name: "planerich",
  alias: [],
  category: "rich",
  description: 'Terbangkan pesawat hindari rintangan luar angkasa',
  usage: ".planerich",
  example: ".planerich",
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

const SOURCE_URL = 'https://raw.githubusercontent.com/YanLynnn/data/refs/heads/main/plane.html'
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
  name: 'planerich',
  alias: [],
  category: 'rich',
  desc: 'Terbangkan pesawat hindari rintangan luar angkasa',
  run: async ({ sock, m, reply }) => {
    try {
      const html = await loadHtml()
      await sendHtmlCard(sock, m, html, 'Space Rush', '✈️')
    } catch (e) {
      reply(`❌ Gagal memuat rich: ${e.message}`)
    }
  },
}
}

const handler = createRichRunner(libs, feature);
module.exports = wrapRichbot(pluginConfig, handler)