// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aifatwa.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aifatwa.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aifatwa.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aifatwa.js): Jawab pertanyaan hukum Islam berdasar Al-Quran, hadis, dan pendapat ulama, beserta referensi; ditegaskan bukan fatwa resmi.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Selalu sertakan disclaimer bukan fatwa resmi.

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
  name: 'aifatwa',
  alias: ['aifatwa', 'aifa'],
  category: 'smart',
  description: 'Tanya hukum Islam, jawab dengan referensi',
  usage: '.aifatwa <pertanyaan>'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const usageText = '📌 *aifatwa*\n\n.aifatwa <pertanyaan>\nContoh: .aifatwa hukum trading forexaifatwa'
  const input = esc(ctx.text ?? '')
  if (!input) return m.reply(usageText)
  try {
    const answer = await askAI('Jawab pertanyaan hukum Islam berikut dengan seimbang: sebutkan dalil dari Al-Quran dan hadis bila ada, sebutkan pendapat ulama yang berbeda bila ada, lalu beri kesimpulan praktis. Akhiri dengan satu kalimat bahwa ini bukan fatwa resmi. Bahasa Indonesia.\n\nPertanyaan: ' + input)
    await m.reply('✨ *aifatwa*\n\n' + answer)
  } catch (e) {
    await m.reply('❌ Maaf, AI sedang tidak bisa menjawab: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['aifatwa', 'aifa']
handler.help = ['.aifatwa <pertanyaan>']
handler.tags = ['smart']
module.exports = handler