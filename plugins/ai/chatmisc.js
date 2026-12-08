// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-chatmisc.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-chatmisc.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-chatmisc.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: felov2 (tanya-jawab bergaya mesin pencari), polyaiv2,
// venicev2, writecreamv2 (chat AI persona), nexai (router multi-provider AI),
// openai (chat gaya OpenAI), rewrite (tulis ulang teks lebih natural),
// matematika (selesaikan soal matematika).
// Backend asli mati/diblokir dari VPS (diprobe 2026-11-29): Felo POST 405,
// Venice 403 "programmatic use forbidden", Writecream "not exist"/disabled,
// PolyBuzz 5002 tanpa cookie sesi (cookie adalah kredensial — tidak dipakai),
// NexAI/apinex 403 Cloudflare, Parallel/OpenRouter/Puter butuh key (tidak dipakai).
// Di sini semua dilayani AI umum keyless: Xemoz DeepSeek + fallback Pollinations.
// Matematika: hitung lokal dulu (parser sendiri, tanpa eval) untuk ekspresi murni.
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

async function askXemoz (msg) {
  const u = 'https://api-xemoz-official.my.id/api/ai/deepseek-v3.2-thinking.php?' + new URLSearchParams({ pesan: msg })
  const r = await axios.get(u, { timeout: 60000, headers: { Accept: 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  const d = r.data || {}
  const t = d?.result?.reply || (typeof d?.result === 'string' ? d.result : '') || d?.reply || ''
  if (typeof t === 'string' && t.trim()) return t.trim()
  throw new Error('AI kosong')
}

async function askPoll (system, user, maxTokens) {
  const r = await axios.post('https://text.pollinations.ai/openai', {
    model: 'openai',
    messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: String(user).slice(0, 4000) }],
    temperature: 0.7,
    max_tokens: maxTokens || 1200
  }, { timeout: 90000, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  if (r.status === 402) throw new Error('LIMIT')
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  const t = r.data?.choices?.[0]?.message?.content || (typeof r.data === 'string' ? r.data : '')
  if (typeof t === 'string' && t.trim()) return t.trim()
  throw new Error('AI kosong')
}

async function askChat (system, user, maxTokens) {
  try { return await askXemoz((system ? system + '\n\n' : '') + user) } catch { return await askPoll(system, user, maxTokens) }
}

function failText (e) {
  if (String(e?.message || '') === 'LIMIT') return '❌ AI gratis lagi dibatasi. Tunggu sebentar lalu coba lagi.'
  return '❌ Gagal: ' + String(e?.message || e).slice(0, 200)
}

// Parser aritmetika kecil (tanpa eval): + - * / % ^ ( ) dan desimal.
function evalMath (expr) {
  const s = String(expr).replace(/\s+/g, '').replace(/x/g, '*').replace(/:/g, '/').replace(/,/g, '.')
  if (!/^[0-9+\-*/%^().]+$/.test(s) || !/\d/.test(s)) return null
  let i = 0
  const peek = () => s[i]
  const next = () => s[i++]
  function parseExpr () {
    let v = parseTerm()
    while (peek() === '+' || peek() === '-') { const op = next(); const r = parseTerm(); v = op === '+' ? v + r : v - r }
    return v
  }
  function parseTerm () {
    let v = parsePow()
    while (peek() === '*' || peek() === '/' || peek() === '%') { const op = next(); const r = parsePow(); v = op === '*' ? v * r : op === '/' ? v / r : v % r }
    return v
  }
  function parsePow () {
    let v = parseAtom()
    if (peek() === '^') { next(); const r = parsePow(); v = Math.pow(v, r) }
    return v
  }
  function parseAtom () {
    if (peek() === '-') { next(); return -parseAtom() }
    if (peek() === '+') { next(); return parseAtom() }
    if (peek() === '(') { next(); const v = parseExpr(); if (next() !== ')') throw new Error('kurung'); return v }
    let num = ''
    while (peek() && /[0-9.]/.test(peek())) num += next()
    if (!num) throw new Error('ekspresi')
    return parseFloat(num)
  }
  const v = parseExpr()
  if (i !== s.length || !isFinite(v)) return null
  return v
}

const FREE_MODELS = ['free/glm-5.3-flash', 'free/deepseek-r1', 'free/qwen3-32b', 'free/llama-3.3-70b']
const nexaiStore = () => {
  if (!globalThis.__raraB2_nexai) globalThis.__raraB2_nexai = new Map()
  return globalThis.__raraB2_nexai
}

const config = {
  name: 'felov2',
  alias: ['polyaiv2', 'venicev2', 'writecreamv2', 'nexai', 'openai', 'rewrite', 'matematika', 'ply', 've', 'wri', 'rew', 'mate'],
  category: 'ai',
  description: 'Chat AI misc: Felo, Poly, Venice, Writecream, NexAI router, OpenAI, Rewrite, Matematika',
  usage: '.felov2 <pertanyaan>'
}

async function handler (m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'mate': 'matematika', 'ply': 'polyaiv2', 'rew': 'rewrite', 've': 'venicev2', 'wri': 'writecreamv2' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)

  if (cmd === 'matematika') {
    if (!q) return m.reply(`🔢 *Matematika AI*\n\nKirim soal atau hitungan.\nContoh: ${prefix}matematika 12 + 8 * 3\n${prefix}matematika berapa akar dari 144\n${prefix}matematika selesaikan 2x + 6 = 14`)
    const v = (() => { try { return evalMath(q) } catch { return null } })()
    if (v !== null) {
      const disp = Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6)
      return m.reply(`🔢 *${q}*\n\nHasil: *${disp}*`)
    }
    try {
      const ans = await askChat('Kamu guru matematika. Selesaikan soal berikut langkah demi langkah dengan jelas, lalu beri jawaban akhirnya. Jawab dalam Bahasa Indonesia.', q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'rewrite') {
    if (!q) return m.reply(`✏️ *Rewrite — tulis ulang teks*\n\nContoh: ${prefix}rewrite Saya sangat senang sekali hari ini karena cuaca bagus`)
    try {
      const ans = await askChat('Tulis ulang teks berikut agar lebih natural, mengalir, dan enak dibaca, tanpa mengubah maksudnya. Kembalikan HANYA hasil tulis ulangnya, tanpa penjelasan tambahan.', q, 800)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'nexai') {
    const low = q.toLowerCase()
    if (!q || low === 'list' || low === 'models' || low === 'model') {
      return m.reply('🤖 *NexAI — model gratis yang tersedia*\n\n' + FREE_MODELS.map((x) => '• ' + x).join('\n') + `\n\nChat langsung: ${prefix}nexai <pertanyaan>\nPilih model: ${prefix}nexai model <nama>\n\nCatatan: saat ini chat dilayani AI umum keyless (provider lain butuh API key owner).`)
    }
    if (low.startsWith('model ')) {
      const name = q.slice(6).trim()
      if (!FREE_MODELS.includes(name)) return m.reply('❌ Model tidak ada di daftar gratis.\n\nKetik ' + prefix + 'nexai list untuk melihat daftarnya.')
      nexaiStore().set(m.sender, name)
      return m.reply(`✅ Model aktif: *${name}*\n\nChat: ${prefix}nexai <pertanyaan>`)
    }
    try {
      const model = nexaiStore().get(m.sender) || FREE_MODELS[0]
      const ans = await askChat(`Kamu asisten AI multi-provider (model aktif: ${model}). Jawab dengan jelas dan lengkap, dalam Bahasa Indonesia.`, q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'openai') {
    if (!q) return m.reply(`💡 Mau nanya apa ke OpenAI?\n\nContoh: ${prefix}openai tuliskan ide bisnis kecil-kecilan`)
    try {
      const ans = await askChat('Kamu asisten AI gaya OpenAI: membantu, jelas, dan terstruktur. Jawab dalam Bahasa Indonesia.', q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'felov2') {
    if (!q) return m.reply(`🔍 *Felo AI*\n\nTanya apa saja, AI akan menjawab dengan penjelasan.\nContoh: ${prefix}felov2 kenapa langit berwarna biru`)
    try {
      const ans = await askChat('Kamu Felo, asisten pencarian dan tanya-jawab. Jawab pertanyaan dengan penjelasan yang akurat dan sebutkan sumber/rujukan umum bila kamu mengetahuinya. Jawab dalam Bahasa Indonesia.', q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'polyaiv2') {
    if (!q) return m.reply(`💬 *Poly AI*\n\nContoh: ${prefix}polyaiv2 ceritakan dongeng singkat`)
    try {
      const ans = await askChat('Kamu Poly, teman ngobrol AI yang asyik dan santai. Jawab dengan gaya percakapan natural, dalam Bahasa Indonesia.', q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  if (cmd === 'venicev2') {
    if (!q) return m.reply(`🌊 *Venice AI*\n\nContoh: ${prefix}venicev2 jelaskan relativitas dengan sederhana`)
    try {
      const ans = await askChat('Kamu Venice AI, asisten yang menjawab jujur dan apa adanya, tanpa sensor berlebihan. Jawab dalam Bahasa Indonesia.', q)
      return m.reply(ans)
    } catch (e) { return m.reply(failText(e)) }
  }

  // writecreamv2
  if (!q) return m.reply(`✍️ *Writecream AI*\n\nMinta bantuan menulis apa saja.\nContoh: ${prefix}writecreamv2 buatkan caption produk kopi\n${prefix}writecreamv2 tuliskan email permohonan maaf yang sopan`)
  try {
    const ans = await askChat('Kamu Writecream, asisten penulisan kreatif. Hasilkan tulisan yang rapi, menarik, dan siap pakai, dalam Bahasa Indonesia.', q)
    return m.reply(ans)
  } catch (e) { return m.reply(failText(e)) }
}

handler.command = ['felov2', 'polyaiv2', 'venicev2', 'writecreamv2', 'nexai', 'openai', 'rewrite', 'matematika', 'mate', 'ply', 'rew', 've', 'wri']
handler.help = ['felov2 <pertanyaan>', 'polyaiv2 <pertanyaan>', 'venicev2 <pertanyaan>', 'writecreamv2 <permintaan>', 'nexai <pertanyaan>', 'openai <pertanyaan>', 'rewrite <teks>', 'matematika <soal>']
handler.tags = ['ai']

module.exports = handler