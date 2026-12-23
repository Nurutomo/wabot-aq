// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-zelInfo.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-zelInfo.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-zelInfo.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/info/zinfo.js): info suite zelapi — token gratis,
// harga emas, info gunung, harga crypto, harga saham, ongkir.
// zelapi.eu.cc BUTUH API KEY -> TIDAK dipakai. Implementasi ditulis dari nol:
//  - crypto: CoinGecko simple price (tanpa key), fallback Indodax
//  - emas: Yahoo Finance GC=F (emas USD/oz) + USDIDR -> Rp/gram
//  - saham: Yahoo Finance chart (tambah .JK otomatis untuk saham ID)
//  - gunung: daftar gunung api Indonesia (pengetahuan umum, ditulis sendiri;
//    API MAGMA mati 404, dites VPS 2026-11-29)
// zongkir TIDAK ditulis ulang: butuh key RajaOngkir, tidak ada API publik
// ongkir terverifikasi. ztokengratis TIDAK ditulis ulang: daftar "token gratis"
// (airdrop) tidak punya sumber publik terverifikasi & rawan penipuan.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

const config = {
  name: 'zinfo',
  alias: ['zcrypto', 'zgold', 'zgunung', 'zkrypto', 'zsaham', 'zcr', 'zgu', 'zk'],
  category: 'search',
  description: 'Info: harga crypto, emas, saham, gunung api Indonesia',
  usage: '.zinfo | .zcrypto <koin> | .zgold | .zsaham <kode> | .zgunung [nama]'
}

const COINS = { btc: 'bitcoin', eth: 'ethereum', sol: 'solana', xrp: 'ripple', doge: 'dogecoin', ada: 'cardano', bnb: 'binancecoin', usdt: 'tether', trx: 'tron', ltc: 'litecoin', xno: 'nano', link: 'chainlink', dot: 'polkadot', avax: 'avalanche-2', '0g': '0g', zero: '0g' }

// Daftar gunung api Indonesia (pengetahuan umum; tinggi & lokasi umum).
const VOLCANOES = [
  { nama: 'Semeru', lokasi: 'Lumajang, Jawa Timur', tinggi: 3676, ket: 'Gunung tertinggi di Pulau Jawa; meletus berkala, status dipantau PVMBG.' },
  { nama: 'Merapi', lokasi: 'Sleman/Yogyakarta – Magelang, Jawa Tengah', tinggi: 2930, ket: 'Salah satu gunung api paling aktif di dunia; erupsi berkala sejak 1548.' },
  { nama: 'Bromo', lokasi: 'Probolinggo, Jawa Timur', tinggi: 2329, ket: 'Kawah aktif di kaldera Tengger; tujuan wisata sunrise.' },
  { nama: 'Krakatau (Anak Krakatau)', lokasi: 'Selat Sunda, Lampung', tinggi: 157, ket: 'Anak Krakatau tumbuh dari letusan 1883; meletus berkala.' },
  { nama: 'Rinjani', lokasi: 'Lombok, NTB', tinggi: 3726, ket: 'Gunung tertinggi kedua di Indonesia; kaldera Segara Anak.' },
  { nama: 'Kerinci', lokasi: 'Jambi – Sumatera Barat', tinggi: 3805, ket: 'Gunung tertinggi di Sumatera; gunung api aktif tertinggi di Indonesia.' },
  { nama: 'Tambora', lokasi: 'Dompu, NTB', tinggi: 2851, ket: 'Letusan 1815 memicu "tahun tanpa musim panas" global.' },
  { nama: 'Agung', lokasi: 'Karangasem, Bali', tinggi: 3031, ket: 'Gunung suci Bali; meletus besar 1963 dan 2017.' },
  { nama: 'Sinabung', lokasi: 'Karo, Sumatera Utara', tinggi: 2460, ket: 'Aktif kembali sejak 2010 setelah 400 tahun tidur.' },
  { nama: 'Ijen', lokasi: 'Banyuwangi, Jawa Timur', tinggi: 2769, ket: 'Terkenal dengan api biru (blue fire) dan danau kawah asam.' },
  { nama: 'Slamet', lokasi: 'Jawa Tengah', tinggi: 3428, ket: 'Gunung tertinggi kedua di Jawa; aktif dengan letusan kecil berkala.' },
  { nama: 'Papandayan', lokasi: 'Garut, Jawa Barat', tinggi: 2665, ket: 'Kawah aktif dengan jalur pendakian populer.' }
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')

async function cryptoText(q) {
  const key = (q || '').trim().toLowerCase()
  if (!key) {
    const ids = ['bitcoin', 'ethereum', 'solana', 'ripple', 'dogecoin']
    const d = await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd,idr`, 2)
    const lines = ids.map((id) => {
      const v = d[id]
      return v ? `• ${id}: ${fmtRp(v.idr)} ($${Number(v.usd).toLocaleString('en-US')})` : null
    }).filter(Boolean)
    return `💰 *Harga Crypto (CoinGecko)*\n\n${lines.join('\n')}\n\nPakai: .zcrypto <koin> (contoh: .zcrypto btc)`
  }
  const id = COINS[key] || key
  try {
    const d = await getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd,idr&include_24hr_change=true`, 2)
    const v = d[id]
    if (v) return `💰 *${id.toUpperCase()} (CoinGecko)*\n\nHarga: ${fmtRp(v.idr)} ($${Number(v.usd).toLocaleString('en-US')})\nPerubahan 24j: ${v.usd_24h_change != null ? v.usd_24h_change.toFixed(2) + '%' : '-'}`
  } catch {}
  // Fallback Indodax
  const d = await getJson('https://indodax.com/api/tickers', 2)
  const t = d?.tickers?.[`${key}_idr`]
  if (!t) return `Koin "${q}" tidak ditemukan.`
  return `💰 *${key.toUpperCase()}/IDR (Indodax)*\n\nHarga terakhir: ${fmtRp(t.last)}\nTertinggi 24j: ${fmtRp(t.high)}\nTerendah 24j: ${fmtRp(t.low)}`
}

async function goldText() {
  const [xau, usd] = await Promise.all([
    getJson('https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?range=1d&interval=1d', 2),
    getJson('https://query1.finance.yahoo.com/v8/finance/chart/USDXIDR=X?range=1d&interval=1d', 2).catch(() => null)
  ])
  const priceOz = xau?.chart?.result?.[0]?.meta?.regularMarketPrice
  if (!priceOz) throw new Error('harga emas tidak tersedia')
  const rate = usd?.chart?.result?.[0]?.meta?.regularMarketPrice || 16000
  const perGramUsd = priceOz / 31.1035
  const perGramIdr = perGramUsd * rate
  return `🥇 *Harga Emas (Yahoo Finance)*\n\nEmas dunia (XAU): $${Number(priceOz).toLocaleString('en-US')} / troy oz\nKurs USD/IDR: ${fmtRp(rate)}\n\nPer gram (kadar 24K):\n• ${fmtRp(perGramIdr)} / gram\n• 1 troy oz (31,1 g): ${fmtRp(priceOz * rate)}\n\nCatatan: harga indikatif dari pasar berjangka (bukan harga Antam); harga toko emas berbeda (ongkos cetak + margin).`
}

async function stockText(q) {
  let sym = String(q || '').trim().toUpperCase()
  if (!sym) throw new Error('contoh: .zsaham BBRI')
  if (!sym.includes('.') && !sym.includes('-')) sym += '.JK'
  const d = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, 2)
  const meta = d?.chart?.result?.[0]?.meta
  if (!meta || meta.regularMarketPrice == null) return `Saham "${q}" tidak ditemukan di Yahoo Finance.`
  const price = meta.regularMarketPrice
  const prev = meta.chartPreviousClose
  const chg = prev ? (((price - prev) / prev) * 100).toFixed(2) : '?'
  return `📈 *${meta.shortName || sym} (${sym})*\n\nHarga: ${fmtRp(price)}\nPerubahan: ${chg}% (vs penutupan sebelumnya)\nTertinggi 52m: ${meta.fiftyTwoWeekHigh ? fmtRp(meta.fiftyTwoWeekHigh) : '-'}\nTerendah 52m: ${meta.fiftyTwoWeekLow ? fmtRp(meta.fiftyTwoWeekLow) : '-'}\n\nSumber: Yahoo Finance (data indikatif)`
}

function volcanoText(q) {
  const query = String(q || '').toLowerCase().trim()
  if (!query) {
    return `🌋 *Gunung Api Indonesia*\n\n${VOLCANOES.map((v, i) => `${i + 1}. ${v.nama} — ${v.lokasi} (${v.tinggi} mdpl)`).join('\n')}\n\nPakai: .zgunung <nama> untuk detail.\n(Catatan: status aktivitas live dari PVMBG/MAGMA tidak tersedia — API-nya mati.)`
  }
  const v = VOLCANOES.find((x) => x.nama.toLowerCase().includes(query))
  if (!v) return `Gunung "${q}" tidak ada di daftar. Coba .zgunung untuk melihat daftar.`
  return `🌋 *Gunung ${v.nama}*\n\nLokasi: ${v.lokasi}\nTinggi: ${v.tinggi} mdpl\n\n${v.ket}\n\nUntuk status aktivitas terkini, cek magma.esdm.go.id (PVMBG).`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'zcr': 'zcrypto', 'zgu': 'zgunung', 'zk': 'zkrypto' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  try {
    if (command === 'zinfo') {
      return m.reply(`ℹ️ *ZInfo*\n\n▸ ${p}zcrypto <koin> — harga crypto\n▸ ${p}zgold — harga emas\n▸ ${p}zsaham <kode> — harga saham\n▸ ${p}zgunung [nama] — gunung api Indonesia`)
    }
    if (['zcrypto', 'zkrypto'].includes(command)) return m.reply(await cryptoText(text))
    if (command === 'zgold') return m.reply(await goldText())
    if (command === 'zsaham') return m.reply(await stockText(text))
    if (command === 'zgunung') return m.reply(volcanoText(text))
    return m.reply(`Contoh: ${p}zcrypto btc | ${p}zgold | ${p}zsaham BBRI | ${p}zgunung merapi`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['zinfo', 'zcrypto <koin>', 'zgold', 'zsaham <kode>', 'zgunung [nama]']
handler.tags = ['search']

module.exports = handler