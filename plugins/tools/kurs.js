// Diadaptasi dari xorizn-bot src/plugins/tools/kurs.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: kontrak xorizn -> handler wabot-aq; parseAmount sumber di-inline (target lib/game.js tidak
// mengekspor parseAmount). Endpoint open.er-api.com (liveness VPS 200) dipertahankan.
// Command dipertahankan: kurs, currency.
const axios = require('axios')

const parseAmount = (raw) => {
  const s = String(raw || '').toLowerCase().replace(/[.,_\s]/g, '')
  const m = s.match(/^(\d+)(k|rb|jt)?$/)
  if (!m) return null
  const n = Number(m[1]) * ({ k: 1e3, rb: 1e3, jt: 1e6 }[m[2]] || 1)
  return Number.isSafeInteger(n) ? n : null
}

let handler = async (m, { args, usedPrefix }) => {
  const a = [...args]
  let amount = 1
  if (a[0] && /^[\d.,]+$/.test(a[0])) amount = Number(a.shift().replace(/\./g, '').replace(',', '.'))
  const from = (a[0] || '').toUpperCase()
  const to = (a[1] || 'IDR').toUpperCase()
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || !Number.isFinite(amount) || amount <= 0) {
    return m.reply(`Contoh:\n${usedPrefix}kurs usd\n${usedPrefix}kurs 100 usd idr\n${usedPrefix}kurs 50000 idr jpy`)
  }
  try {
    const { data } = await axios.get(`https://open.er-api.com/v6/latest/${from}`, { timeout: 15000 })
    const rate = data && data.rates && data.rates[to]
    if (!data || data.result !== 'success' || !rate) return m.reply('Kode mata uang tidak dikenali.')
    const f = (n) => n.toLocaleString('id-ID', { maximumFractionDigits: 4 })
    await m.reply(
      [
        '*KONVERSI MATA UANG*',
        '',
        `▬ *Hasil:* ${f(amount)} ${from} = *${f(amount * rate)} ${to}*`,
        `▬ *Kurs:* 1 ${from} = ${f(rate)} ${to}`,
        data.time_last_update_utc ? `▬ *Update:* ${data.time_last_update_utc}` : ''
      ].filter(Boolean).join('\n')
    )
  } catch {
    await m.reply('Gagal mengambil kurs. Coba lagi nanti.')
  }
}
handler.help = ['kurs [jumlah] <dari> [ke]']
handler.tags = ['tools']
handler.command = /^(kurs|currency|cur)$/i

module.exports = handler
