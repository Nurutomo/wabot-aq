// Diadaptasi dari xorizn-bot src/plugins/tools/primeff.js (ISC) untuk wabot-aq — 2026-11-29 (Stage 4 Batch A).
// Adaptasi: S.wrap (lib/engine/core sumber, tidak ada di target) dibuang; ditulis ulang ke kontrak handler wabot-aq.
// Logika: scrape rate Rp/DM dari rifqistore.com, fallback 126 bila gagal.
// CATATAN VERIFIKASI: rifqistore.com/id/calculator-free-fire mengembalikan HTTP 404 dari VPS (2026-11-29),
// jadi rate saat ini SELALU fallback 126 — hasil dilabeli perkiraan. React via sock.sendMessage dibuang.
// Command dipertahankan: primeff, calcpf, hitungprime, primecalc.
const formatRupiah = (angka) => 'Rp ' + Math.round(angka).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')

const hitungPrimeFF = async (poinPrime) => {
  const poin = parseInt(String(poinPrime).replace(/[^0-9]/g, ''))
  if (isNaN(poin) || poin <= 0) return { status: false, message: 'Jumlah Poin Prime tidak valid.' }
  const url = 'https://rifqistore.com/id/calculator-free-fire'
  let rate = 126
  let rateLive = false
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' } })
    const html = await res.text()
    const matchRate = html.match(/(?:Rp\s*|harga[:\s]*)(\d+)\s*\/\s*(?:1)?(?:dm|diamond)/i) ||
      html.match(/(\d+)\s*\/\s*1dm/i) ||
      html.match(/rate\s*[:=]\s*(\d+)/i)
    if (matchRate && matchRate[1]) { rate = parseInt(matchRate[1]); rateLive = true }
  } catch (err) { rate = 126 }
  const totalDiamond = poin
  const totalHarga = totalDiamond * rate
  return {
    status: true,
    data: { poin_prime: poin, total_diamond: totalDiamond.toLocaleString('id-ID'), harga_per_dm: rate, total_harga: totalHarga, formatted_harga: formatRupiah(totalHarga), rate_live: rateLive }
  }
}

let handler = async (m, { text, usedPrefix, command }) => {
  const inputPoin = (text || '').trim()
  if (!inputPoin) return m.reply(`Ketik perintah beserta jumlah Poin Prime.\nContoh:\n*${usedPrefix + command}* 12900`)
  try {
    const res = await hitungPrimeFF(inputPoin)
    if (!res.status || !res.data) throw new Error(res.message || 'Gagal menghitung konversi Poin Prime.')
    const { poin_prime, total_diamond, harga_per_dm, formatted_harga, rate_live } = res.data
    const caption = [
      '💎 *KALKULATOR PRIME FREE FIRE*',
      '----------------------------------------',
      `🪙 *Poin Prime:* ${poin_prime.toLocaleString('id-ID')}`,
      `💎 *Estimasi Diamond:* ${total_diamond} DM`,
      `📈 *Rate Kurs:* Rp ${harga_per_dm} / DM${rate_live ? '' : ' (perkiraan, kurs toko tidak bisa diambil)'}`,
      '----------------------------------------',
      `💵 *Estimasi Rupiah:* ${formatted_harga}`,
      '----------------------------------------',
      `© wabot-aq`
    ].join('\n')
    await m.reply(caption)
  } catch (error) {
    console.error('[PRIME FF ERROR]:', error.message || error)
    return m.reply(`Gagal menghitung Poin Prime:\n> ${error.message || error}`)
  }
}
handler.help = ['primeff <poin>', 'calcpf <poin>']
handler.tags = ['tools', 'game']
handler.command = /^(primeff|calcpf|hitungprime|primecalc|pri|htn|prim)$/i

module.exports = handler
