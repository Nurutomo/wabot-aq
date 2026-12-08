// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aipoll.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aipoll.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aipoll.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aipoll.js): Minta AI membuat 4 pilihan polling singkat (maks. 20 karakter) dari sebuah topik, lalu kirim sebagai polling WhatsApp.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi hanya menampilkan teks + menyimpan suara di memori (tanpa penangkap jawaban); rewrite ini memakai polling asli WhatsApp agar suara benar-benar bisa dipilih, dengan fallback teks bila polling tidak didukung.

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
  name: 'aipoll',
  alias: ['aipoll'],
  category: 'smart',
  description: 'AI bikin polling dari topik',
  usage: '.aipoll <topik>'
}

async function handler(m, ctx = {}) {
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const p = ctx.usedPrefix || '.'
  const topic = esc(ctx.text ?? '')
  if (!topic) {
    return m.reply('📊 *AI Poll*\n\nBuat polling dari sebuah topik.\n\nCara pakai: ' + p + 'aipoll <topik>\nContoh: ' + p + 'aipoll makan malam apa')
  }
  try {
    const raw = await askAI('Buatkan polling untuk topik "' + topic + '". Berikan tepat 4 pilihan singkat, masing-masing maksimal 20 karakter. Jawab HANYA dalam format: pilihan1|pilihan2|pilihan3|pilihan4, tanpa nomor dan tanpa penjelasan.')
    const choices = raw.split('|').map((s) => s.replace(/^\d+[.)\s]*/, '').trim()).filter(Boolean).slice(0, 4)
    if (choices.length < 2) throw new Error('AI tidak mengembalikan pilihan yang cukup')
    try {
      await sock.sendMessage(m.chat, { poll: { name: '📊 ' + topic.slice(0, 200), values: choices, selectableCount: 1 } }, { quoted: m })
    } catch {
      let text = '📊 *AI Poll: ' + topic + '*\n\n'
      choices.forEach((c, i) => { text += ['1️⃣', '2️⃣', '3️⃣', '4️⃣'][i] + ' ' + c + '\n' })
      text += '\nKetik nomor pilihanmu!'
      await m.reply(text)
    }
  } catch (e) {
    await m.reply('❌ Gagal bikin polling: ' + String(e?.message || e).slice(0, 180))
  }
}

handler.command = ['aipoll']
handler.help = ['aipoll <topik>']
handler.tags = ['smart']
module.exports = handler