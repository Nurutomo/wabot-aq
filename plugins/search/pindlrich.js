// Adaptasi dari xorizn-bot (ISC) src/plugins/search/pin2-2.js +
// src/engine/vortex/plugins/search/pin2.js — Stage 7 Batch C (2026-11-29).
// Perubahan:
// - File pin2-2.js sumber hanya shim pemanggil engine vortex (.plugin(...));
//   inti ada di engine vortex. Diambil fungsi pinterest() (axios + cookie CSRF)
//   dan handler-nya; runtime vortex TIDAK dipakai.
// - baileys-mbuilder AIRich (rich response, tidak ada di target) DIBUANG;
//   hasil dikirim sebagai pesan gambar biasa via raw socket (conn.sock),
//   pola plugins/downloader/tiktok.js Stage 4.
// - Header lengkap sumber DIPERTAHANKAN (x-app-version, x-pinterest-appstate,
//   x-pinterest-pws-handler, x-pinterest-source-url) + param `_` (timestamp):
//   probe pertama tanpa keduanya -> HTTP 403 "Invalid Resource Request";
//   probe kedua dengan keduanya -> HTTP 200, 18 hasil untuk "kucing".
// - Endpoint diverifikasi live dari VPS 2026-11-29:
//   GET www.pinterest.com/csrf_error/ -> 200 + set-cookie;
//   GET www.pinterest.com/resource/BaseSearchResource/get/?q=kucing -> 200,
//   18 hasil, gambar i.pinimg.com.
// - Tanpa API key. Hanya axios + https (sudah ada di target).
const axios = require('axios')
const https = require('https')

const agent = new https.Agent({
  rejectUnauthorized: true,
  maxVersion: 'TLSv1.3',
  minVersion: 'TLSv1.2'
})

async function getCookies() {
  try {
    const response = await axios.get('https://www.pinterest.com/csrf_error/', {
      httpsAgent: agent,
      timeout: 10000,
      validateStatus: s => s >= 200 && s < 500
    })
    const cookies = response.headers['set-cookie']
    if (!cookies?.length) return ''
    return cookies.map(v => v.split(';')[0].trim()).join('; ')
  } catch (e) {
    console.log('[PINDLRICH COOKIE]', e.message)
    return ''
  }
}

async function pinterest(query) {
  const cookies = await getCookies()
  if (!cookies) throw new Error('Gagal mendapatkan cookie Pinterest.')
  const url = 'https://www.pinterest.com/resource/BaseSearchResource/get/'
  const params = {
    source_url: `/search/pins/?q=${encodeURIComponent(query)}`,
    data: JSON.stringify({
      options: { isPrefetch: false, query, scope: 'pins', no_fetch_context_on_resource: false },
      context: {}
    }),
    _: Date.now()
  }
  const headers = {
    accept: 'application/json, text/javascript, */*, q=0.01',
    'accept-language': 'en-US,en;q=0.9',
    cookie: cookies,
    referer: 'https://www.pinterest.com/',
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/133.0.0.0 Safari/537.36',
    'x-app-version': 'c056fb7',
    'x-pinterest-appstate': 'active',
    'x-pinterest-pws-handler': 'www/[username]/[slug].js',
    'x-pinterest-source-url': '/search/pins/',
    'x-requested-with': 'XMLHttpRequest'
  }
  const { data } = await axios.get(url, {
    httpsAgent: agent,
    headers,
    params,
    timeout: 15000,
    maxContentLength: 20 * 1024 * 1024,
    maxBodyLength: 20 * 1024 * 1024
  })
  const results = data?.resource_response?.data?.results || []
  return results
    .filter(v => v?.images?.orig?.url)
    .map(v => ({
      image: v.images.orig.url,
      source: `https://id.pinterest.com/pin/${v.id}`,
      username: v?.pinner?.username || 'Unknown',
      fullname: v?.pinner?.full_name || 'Unknown',
      caption: v?.grid_title || ''
    }))
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const sock = (conn && conn.sock) || conn
  const react = async (emoji) => {
    try { if (sock?.sendMessage) await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
  }
  if (!text?.trim()) {
    return m.reply(
      `❌ Penggunaan:\n\n` +
      `${usedPrefix + command} <kata kunci> <jumlah>\n\n` +
      `Contoh:\n` +
      `${usedPrefix + command} kucing 5`
    )
  }
  let parts = text.trim().split(/\s+/)
  let count = 5
  if (/^\d+$/.test(parts.at(-1))) count = parseInt(parts.pop())
  const query = parts.join(' ').trim()
  if (!query) return m.reply('❌ Query pencarian kosong.')
  count = Math.min(Math.max(count, 1), 10)

  await react('⏳')
  await m.reply(`🔎 Mencari gambar Pinterest...\n\nQuery: ${query}\nJumlah: ${count}`)
  try {
    const results = await pinterest(query)
    if (!results.length) { await react('❌'); return m.reply(`❌ Tidak ditemukan hasil untuk:\n"${query}"`) }
    const selected = results.slice(0, count)
    await react('✅')
    for (let i = 0; i < selected.length; i++) {
      const item = selected[i]
      let caption = `📌 *Pinterest Search* — "${query}" (${i + 1}/${selected.length})`
      if (item.caption) caption += `\n📝 ${item.caption}`
      caption += `\n👤 ${item.fullname} (@${item.username})\n🔗 ${item.source}`
      await sock.sendMessage(m.chat, { image: { url: item.image }, caption }, { quoted: m })
    }
  } catch (e) {
    console.log('[PINDLRICH]', e.message)
    await react('❌')
    return m.reply(`❌ Gagal mencari Pinterest: ${e.message}`)
  }
}

handler.help = ['pindlrich <kata kunci> <jumlah>']
handler.tags = ['search']
handler.command = /^(pindlrich|pind)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null
handler.exp = 0
handler.limit = true

module.exports = handler
