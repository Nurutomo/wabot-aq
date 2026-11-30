// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-chatv2.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-chatv2.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-chatv2.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: 9 chat AI "v2" Rara (gemmav2, gptturbov2, llamav2, logiceaiv2,
// luminv2, metav2, quantumv2, typliv2, zai) — tiap command chat bebas dengan persona
// modelnya sendiri. Backend asli (rantai fallback Rara: Gemini key, Haidar yang kini
// minta apikey, Ikyy ber-key) tidak dipakai; di sini Xemoz DeepSeek keyless
// (terverifikasi live dari VPS 2026-11-29) + fallback Pollinations text.
// Backend: GET api-xemoz-official.my.id/api/ai/deepseek-v3.2-thinking.php?pesan=
//          fallback POST text.pollinations.ai/openai (model openai).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

function histStore () {
  if (!globalThis.__raraB2_hist) globalThis.__raraB2_hist = new Map()
  return globalThis.__raraB2_hist
}
function pushHist (sender, role, text) {
  try {
    const st = histStore()
    const arr = st.get(sender) || []
    arr.push({ role, text: String(text || '').slice(0, 1200) })
    while (arr.length > 16) arr.shift()
    st.set(sender, arr)
  } catch {}
}
function getHist (sender) {
  try { return (histStore().get(sender) || []).slice(-6) } catch { return [] }
}

async function askXemoz (msg) {
  const u = 'https://api-xemoz-official.my.id/api/ai/deepseek-v3.2-thinking.php?' + new URLSearchParams({ pesan: msg })
  const r = await axios.get(u, { timeout: 60000, headers: { Accept: 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  const d = r.data || {}
  const t = d?.result?.reply || (typeof d?.result === 'string' ? d.result : '') || d?.reply || ''
  if (typeof t === 'string' && t.trim()) return t.trim()
  throw new Error('AI kosong')
}

async function askPoll (system, user) {
  const r = await axios.post('https://text.pollinations.ai/openai', {
    model: 'openai',
    messages: [...(system ? [{ role: 'system', content: system }] : []), { role: 'user', content: String(user).slice(0, 4000) }],
    temperature: 0.7,
    max_tokens: 1200
  }, { timeout: 90000, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  if (r.status === 402) throw new Error('LIMIT')
  if (r.status >= 400) throw new Error('HTTP ' + r.status)
  const t = r.data?.choices?.[0]?.message?.content || (typeof r.data === 'string' ? r.data : '')
  if (typeof t === 'string' && t.trim()) return t.trim()
  throw new Error('AI kosong')
}

async function askChat (system, user) {
  const full = system ? system + '\n\n' + user : user
  try { return await askXemoz(full) } catch { return await askPoll(system, user) }
}

const PERSONA = {
  gemmav2: { name: 'Gemma', system: 'Kamu Gemma, asisten AI yang ringkas dan akurat. Jawab singkat, jelas, dalam Bahasa Indonesia.', example: '.gemmav2 apa itu fotosintesis' },
  gptturbov2: { name: 'GPT Turbo', system: 'Kamu GPT Turbo, asisten AI yang cepat dan to-the-point. Jawab padat tanpa bertele-tele, dalam Bahasa Indonesia.', example: '.gptturbov2 ringkas novel Laskar Pelangi' },
  llamav2: { name: 'Llama', system: 'Kamu Llama, asisten AI yang lugas dan apa adanya. Jawab langsung ke inti, dalam Bahasa Indonesia.', example: '.llamav2 jelaskan gravitasi' },
  logiceaiv2: { name: 'Logic AI', system: 'Kamu Logic AI, asisten yang berpikir langkah demi langkah secara logis. Uraikan alasanmu dengan runtut sebelum memberi kesimpulan, dalam Bahasa Indonesia.', example: '.logiceaiv2 jika semua kucing bisa terbang, apakah kucingku bisa terbang?' },
  luminv2: { name: 'Lumin', system: 'Kamu Lumin, asisten AI yang ramah dan ceria. Jawab dengan hangat dan mudah dipahami, dalam Bahasa Indonesia.', example: '.luminv2 ceritakan lelucon singkat' },
  metav2: { name: 'Meta AI', system: 'Kamu Meta AI, asisten serbaguna yang membantu segala hal. Jawab dengan jelas dan lengkap, dalam Bahasa Indonesia.', example: '.metav2 buatkan jadwal belajar seminggu' },
  quantumv2: { name: 'Quantum AI', system: 'Kamu Quantum AI, asisten canggih yang menjawab secara mendalam dan terstruktur. Pakai poin-poin bila perlu, dalam Bahasa Indonesia.', example: '.quantumv2 jelaskan komputasi kuantum' },
  typliv2: { name: 'Typli', system: 'Kamu Typli, asisten penulisan. Bantu menulis, merapikan, dan melengkapi teks pengguna dengan gaya yang enak dibaca, dalam Bahasa Indonesia.', example: '.typliv2 tuliskan pembuka surat lamaran kerja' },
  zai: { name: 'Z.ai', system: 'Kamu Z.ai, asisten AI yang membantu dan sopan. Jawab dengan jelas, dalam Bahasa Indonesia.', example: '.zai apa kabar hari ini' }
}

const config = {
  name: 'gemmav2',
  alias: ['gptturbov2', 'llamav2', 'logiceaiv2', 'luminv2', 'metav2', 'quantumv2', 'typliv2', 'zai', 'gemm', 'gptt', 'll', 'logi', 'lum', 'qua', 'typl'],
  category: 'ai',
  description: 'Chat AI v2 (Gemma, GPT Turbo, Llama, Logic, Lumin, Meta, Quantum, Typli, Z.ai)',
  usage: '.gemmav2 <pertanyaan>'
}

async function handler (m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'gemm': 'gemmav2', 'gptt': 'gptturbov2', 'll': 'llamav2', 'logi': 'logiceaiv2', 'lum': 'luminv2', 'qua': 'quantumv2', 'typl': 'typliv2' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const p = PERSONA[cmd] || PERSONA.gemmav2
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  if (!q) return m.reply(`💡 Mau nanya apa ke ${p.name}?\n\nContoh: ${p.example.replace(/^\./, prefix)}`)
  try {
    const hist = getHist(m.sender).map((h) => (h.role === 'assistant' ? 'AI: ' : 'User: ') + h.text).join('\n').slice(0, 1200)
    const user = hist ? 'Riwayat singkat:\n' + hist + '\n\nPertanyaan baru: ' + q : q
    const ans = await askChat(p.system, user)
    pushHist(m.sender, 'user', q)
    pushHist(m.sender, 'assistant', ans)
    return m.reply(ans)
  } catch (e) {
    if (String(e?.message || '') === 'LIMIT') return m.reply('❌ AI gratis lagi dibatasi. Tunggu sebentar lalu coba lagi.')
    return m.reply('❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['gemmav2', 'gptturbov2', 'llamav2', 'logiceaiv2', 'luminv2', 'metav2', 'quantumv2', 'typliv2', 'zai', 'gemm', 'gptt', 'll', 'logi', 'lum', 'qua', 'typl']
handler.help = ['gemmav2 <pertanyaan>', 'gptturbov2 <pertanyaan>', 'llamav2 <pertanyaan>', 'logiceaiv2 <pertanyaan>', 'luminv2 <pertanyaan>', 'metav2 <pertanyaan>', 'quantumv2 <pertanyaan>', 'typliv2 <teks>', 'zai <pertanyaan>']
handler.tags = ['ai']

module.exports = handler