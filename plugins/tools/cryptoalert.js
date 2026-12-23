// Migrated from plugins-foreign/rara-rewrite/rara-toolsA-cryptoalert.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-toolsA-cryptoalert.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-toolsA-cryptoalert.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/tools/cryptoalert.js): alarm harga crypto —
// .cryptoalert <coin> <diatas|dibawah> <harga>, list, stop; harga dicek berkala
// dan bot mengirim notif saat target kena. Implementasi ini ditulis dari nol:
// harga dari CoinGecko public API (tanpa key), alarm in-memory + polling 60 detik.
// Alarm hilang kalau bot restart (in-memory, sama seperti timer bot lain).
const COIN_ALIAS = { btc: 'bitcoin', eth: 'ethereum', sol: 'solana', xrp: 'ripple', doge: 'dogecoin', ada: 'cardano', bnb: 'binancecoin', usdt: 'tether', trx: 'tron', ltc: 'litecoin', xno: 'nano', link: 'chainlink', dot: 'polkadot', avax: 'avalanche-2', near: 'near', atom: 'cosmos', '0g': '0g', zero: '0g' }
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const alerts = []
let timer = null

const config = {
  name: 'cryptoalert',
  alias: ['alarmcrypto', 'alertcrypto', 'hargacrypto', 'pricealert', 'cryt', 'alar', 'ale', 'harg', 'pric'],
  category: 'tools',
  description: 'Alarm harga crypto (IDR) — notif otomatis saat target kena (CoinGecko, tanpa key)',
  usage: '.cryptoalert <coin> <diatas|dibawah> <harga> | .cryptoalert list | .cryptoalert stop <no> | .hargacrypto <coin>'
}

async function priceIdr(coinId) {
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=idr`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error('CoinGecko HTTP ' + res.status)
  const j = await res.json()
  const p = j?.[coinId]?.idr
  if (typeof p !== 'number') throw new Error('coin tidak ditemukan di CoinGecko')
  return p
}
function resolveCoin(raw) {
  const k = String(raw || '').trim().toLowerCase()
  return COIN_ALIAS[k] || k.replace(/[^a-z0-9-]/g, '')
}
function startTimer(sock) {
  if (timer) return
  timer = setInterval(async () => {
    if (!alerts.length) return
    const ids = [...new Set(alerts.map((a) => a.coinId))]
    let prices = {}
    try {
      const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=idr`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })
      prices = await res.json()
    } catch { return }
    for (let i = alerts.length - 1; i >= 0; i--) {
      const a = alerts[i]
      const p = prices?.[a.coinId]?.idr
      if (typeof p !== 'number') continue
      const hit = a.dir === 'diatas' ? p >= a.target : p <= a.target
      if (hit) {
        alerts.splice(i, 1)
        try { await sock.sendMessage(a.chat, { text: `🔔 ALARM CRYPTO: ${a.coin} sekarang Rp${p.toLocaleString('id-ID')} (${a.dir} Rp${a.target.toLocaleString('id-ID')})` }) } catch {}
      }
    }
  }, 60000)
  timer.unref?.()
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'alar': 'alarmcrypto', 'ale': 'alertcrypto', 'cryt': 'cryptoalert', 'harg': 'hargacrypto', 'pric': 'pricealert' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const sock = ctx.sock || ctx.conn
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  const arg = text.trim()
  const parts = arg.split(/\s+/)
  try {
    if (command === 'hargacrypto' || command === 'pricealert') {
      if (!parts[0]) { await m.reply('Contoh: .hargacrypto <coin>\nContoh: .hargacrypto btc'); return }
      const coinId = resolveCoin(parts[0])
      const p = await priceIdr(coinId)
      await m.reply(`Harga ${parts[0].toUpperCase()} (${coinId}): Rp${p.toLocaleString('id-ID')}`)
      return
    }
    const sub = (parts[0] || '').toLowerCase()
    if (sub === 'list') {
      if (!alerts.length) { await m.reply('Belum ada alarm crypto aktif.'); return }
      await m.reply('Alarm crypto aktif:\n' + alerts.map((a, i) => `${i + 1}. ${a.coin} ${a.dir} Rp${a.target.toLocaleString('id-ID')}`).join('\n'))
      return
    }
    if (sub === 'stop') {
      const n = parseInt(parts[1], 10)
      if (!n || n < 1 || n > alerts.length) { await m.reply('Contoh: .cryptoalert stop <no>\nLihat nomornya di .cryptoalert list'); return }
      const gone = alerts.splice(n - 1, 1)[0]
      await m.reply(`Alarm ${gone.coin} ${gone.dir} Rp${gone.target.toLocaleString('id-ID')} dihapus.`)
      return
    }
    if (!parts[0] || !parts[1] || !parts[2]) {
      await m.reply('Contoh: .cryptoalert <coin> <diatas|dibawah> <harga>\nContoh: .cryptoalert btc diatas 1500000000\nList: .cryptoalert list · Hapus: .cryptoalert stop <no>\nCek harga: .hargacrypto <coin>')
      return
    }
    const dir = parts[1].toLowerCase()
    if (dir !== 'diatas' && dir !== 'dibawah') { await m.reply('Arah harus "diatas" atau "dibawah".'); return }
    const target = Number(String(parts[2]).replace(/[.,]/g, (ch, i, s) => (ch === ',' ? '.' : '')))
    const targetNum = Number(String(parts[2]).replace(/[^0-9]/g, ''))
    if (!targetNum || targetNum <= 0) { await m.reply('Harga harus angka (Rupiah). Contoh: .cryptoalert btc diatas 1500000000'); return }
    const coinId = resolveCoin(parts[0])
    const now = await priceIdr(coinId)
    alerts.push({ coin: parts[0].toUpperCase(), coinId, dir, target: targetNum, chat: m.chat })
    startTimer(sock)
    await m.reply(`Alarm dipasang: ${parts[0].toUpperCase()} ${dir} Rp${targetNum.toLocaleString('id-ID')}\nHarga sekarang: Rp${now.toLocaleString('id-ID')}\nBot akan memberi tahu saat target kena. (Alarm hilang kalau bot restart.)`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['cryptoalert <coin> <diatas|dibawah> <harga>', 'cryptoalert list', 'hargacrypto <coin>']
handler.tags = ['tools']

module.exports = handler