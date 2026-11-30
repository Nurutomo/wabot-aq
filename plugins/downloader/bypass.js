const axios = require('axios')

// Bypass shortlink via izen.lol (solve Cloudflare Turnstile dulu lewat anabot.my.id).
// Diadaptasi dari script TypeScript CLI IZEN BYPASS (arsip: ~/workspace/wabot-pasted/izen-bypass.ts).
// Endpoint + sitekey + apikey gratis diambil persis dari script asli.

const SOLVER = 'https://anabot.my.id/api/tools/bypass'
const IZEN = 'https://izen.lol/api/bypass'
const TARGET = 'https://izen.lol'
const SITEKEY = '0x4AAAAAADNEi_2N24gpQqY0'
const APIKEY = 'freeApikey'
const UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36'
const MAX_REPLY = 3000

function shortErr(e) {
  if (e && e.response && e.response.data) {
    const d = e.response.data
    const m = (typeof d === 'string' ? d : (d.message || d.error || d.msg || ''))
    if (m) return String(m).slice(0, 200)
    return 'HTTP ' + (e.response.status || '')
  }
  if (e && e.code === 'ECONNABORTED') return 'timeout (server tidak merespons dalam 30 detik)'
  if (e && e.message) return String(e.message).slice(0, 200)
  return 'kesalahan tidak diketahui'
}

async function solveToken() {
  const { data } = await axios.get(SOLVER, {
    params: {
      url: TARGET,
      siteKey: SITEKEY,
      type: 'turnstile-min',
      proxy: '',
      apikey: APIKEY
    },
    headers: { accept: 'application/json' },
    timeout: 30000
  })
  const token = data && data.data && data.data.result && data.data.result.token
  if (!data || !data.success || !token) {
    const m = (data && (data.message || data.error || data.msg)) || 'solver tidak mengembalikan token'
    throw new Error('Gagal solve captcha: ' + String(m).slice(0, 200))
  }
  return token
}

async function postBypass(url, captchaToken) {
  const { data } = await axios.post(
    IZEN,
    { url, captchaToken },
    {
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://izen.lol/',
        'User-Agent': UA
      },
      timeout: 30000
    }
  )
  return data
}

function formatResult(data) {
  let s
  if (typeof data === 'string') s = data
  else {
    try { s = JSON.stringify(data, null, 2) } catch (e) { s = String(data) }
  }
  if (!s) s = '(tidak ada hasil)'
  let cut = false
  if (s.length > MAX_REPLY) { s = s.slice(0, MAX_REPLY); cut = true }
  return { text: s, cut }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  const url = (text || '').trim()

  if (!url) {
    return m.reply(
      '🔗 *BYPASS LINK*\n\n' +
      'Cara pakai:\n' +
      `• ${usedPrefix + command} <url>\n\n` +
      'Contoh:\n' +
      `• ${usedPrefix + command} https://sfl.gl/xxxxx\n\n` +
      'URL harus diawali http:// atau https://.'
    )
  }

  let parsed
  try {
    parsed = new URL(url)
  } catch (e) {
    return m.reply('❌ URL tidak valid. Contoh: ' + usedPrefix + command + ' https://sfl.gl/xxxxx')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return m.reply('❌ URL harus menggunakan HTTP atau HTTPS. Contoh: ' + usedPrefix + command + ' https://sfl.gl/xxxxx')
  }

  await m.reply('⏳ *Memproses bypass...*\nMenyelesaikan captcha lalu bypass via izen.lol. Mohon tunggu sebentar.')

  // Tahap 1: solve Turnstile
  let captchaToken
  try {
    captchaToken = await solveToken()
  } catch (e) {
    return m.reply('❌ *Gagal solve captcha*\n' + shortErr(e) + '\n\nCoba lagi sebentar lagi. Kalau terus gagal, solver gratisnya mungkin sedang limit / down.')
  }

  // Tahap 2: bypass via izen.lol
  let result
  try {
    result = await postBypass(url, captchaToken)
  } catch (e) {
    return m.reply('❌ *Gagal bypass*\n' + shortErr(e) + '\n\nCoba lagi sebentar lagi. Kalau terus gagal, layanan izen.lol mungkin sedang down atau link-nya tidak didukung.')
  }

  const { text: out, cut } = formatResult(result)
  let reply =
    '✅ *HASIL BYPASS*\n\n' +
    '```\n' + out + '\n```'
  if (cut) reply += '\n\n_(Hasil dipotong karena terlalu panjang untuk WhatsApp.)_'
  return m.reply(reply)
}

handler.help = ['bypass <url>']
handler.tags = ['downloader']
handler.command = /^(bypass)$/i
handler.limit = true
handler.premium = false

module.exports = handler
