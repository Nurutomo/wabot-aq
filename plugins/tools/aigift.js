// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aigift.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aigift.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aigift.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aigift.js): Beri 5 rekomendasi kado dari info tentang penerimanya (usia, gender, hobi), tiap item dengan alasan singkat.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// 

const AI_URL = 'https://apiii-xrina.my.id/ai/blackbox-ai'
const AI_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// AI teks tanpa key milik bot sendiri (endpoint publik yang sama dipakai
// plugin ai/blackbox.js bot ini; diverifikasi live dari VPS 2026-11-29).
async function askAI(prompt) {
  const q = String(prompt || '').trim()
  if (!q) throw new Error('prompt kosong')
  const url = AI_URL + '?text=' + encodeURIComponent(q.slice(0, 4000))
  let lastErr = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 45000)
      let res
      try {
        res = await fetch(url, { headers: { 'User-Agent': AI_UA, Accept: 'application/json' }, signal: ctrl.signal })
      } finally { clearTimeout(timer) }
      const body = await res.text()
      let data = null
      try { data = JSON.parse(body) } catch {}
      const ans = (data && (data?.data?.response || data?.result || data?.answer || data?.data)) || ''
      if (typeof ans === 'string' && ans.trim()) return ans.trim()
      if (res.status === 403 || res.status === 429 || res.status >= 500) { lastErr = new Error('AI sibuk (HTTP ' + res.status + ')'); await sleep(1500 * (attempt + 1)); continue }
      throw new Error('AI tidak mengembalikan jawaban')
    } catch (e) {
      lastErr = e
      if (attempt < 2) await sleep(1200 * (attempt + 1))
    }
  }
  throw lastErr || new Error('AI gagal')
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'aigift',
  alias: ['aigift'],
  category: 'smart',
  description: 'Rekomendasi kado sesuai info penerima',
  usage: '.aigift <info orang>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const usageText = '📌 *aigift*\n\n.aigift <info orang>\nContoh: .aigift cowok 20 tahun suka gameaigift'
  const input = esc(ctx.text ?? '')
  if (!input) return m.reply(usageText)
  try {
    const answer = await askAI('Berikan 5 rekomendasi kado yang cocok untuk orang dengan info berikut. Tiap rekomendasi satu baris: nama kado - alasan singkat kenapa cocok. Praktis dan beragam harga. Bahasa Indonesia.\n\nInfo: ' + input)
    await m.reply('✨ *aigift*\n\n' + answer)
  } catch (e) {
    await m.reply('❌ Maaf, AI sedang tidak bisa menjawab: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['aigift']
handler.help = ['.aigift <info orang>']
handler.tags = ['smart']
module.exports = handler