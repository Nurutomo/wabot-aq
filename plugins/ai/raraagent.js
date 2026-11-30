// Migrated from plugins-foreign/rara-rewrite/rara-aiB-raraagent.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-raraagent.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-raraagent.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/raraai.js): agen chat: sesi percakapan per pengirim (ingat konteks), konteks dari pesan yang di-reply, sub reset & status. DIBUANG dari referensi (terlalu besar/berisiko untuk rewrite penuh): eksekusi tool (poll, hapus pesan, leave grup), balasan voice note, vision gambar, dan pencarian web.
// Backend: Pollinations text (openai).
// REWRITE SEBAGIAN — lihat catatan di atas.
const axios = require('axios')

const POLL_CHAT = 'https://text.pollinations.ai/openai'
const POLL_IMG = 'https://image.pollinations.ai/prompt'
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const DEF_TIMEOUT = 90000

function aiEnabled() {
  const g = globalThis.__raraAiB || (globalThis.__raraAiB = { enabled: true })
  return g.enabled !== false
}

function histStore() {
  if (!globalThis.__raraAiB_hist) globalThis.__raraAiB_hist = new Map()
  return globalThis.__raraAiB_hist
}
function pushHist(sender, role, text) {
  try {
    const store = histStore()
    const arr = store.get(sender) || []
    arr.push({ role, text: String(text || '').slice(0, 1500) })
    while (arr.length > 20) arr.shift()
    store.set(sender, arr)
  } catch {}
}
function getHist(sender) {
  try { return (histStore().get(sender) || []).slice(-8) } catch { return [] }
}

class AiError extends Error {
  constructor(code, msg) { super(msg || code); this.code = code }
}

// Tanya AI teks (Pollinations, tanpa key). system = instruksi persona/format.
async function askAI(system, user, opts = {}) {
  if (!aiEnabled()) throw new AiError('AI_OFF', 'Fitur AI sedang dimatikan owner. Coba lagi nanti.')
  let res
  try {
    res = await axios.post(POLL_CHAT, {
      model: 'openai',
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: String(user || '').slice(0, 4000) }
      ],
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens || 1200
    }, { timeout: DEF_TIMEOUT, headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  } catch (e) {
    throw new AiError('AI_FAIL', 'AI tidak bisa dihubungi (' + String(e?.message || e).slice(0, 120) + ')')
  }
  const body = res.data || {}
  if (res.status === 402 || /FREE_LIMIT|limit reached/i.test(JSON.stringify(body).slice(0, 300))) {
    throw new AiError('AI_LIMIT', 'AI gratis lagi dibatasi (1 balasan / 45 detik per server). Tunggu sebentar lalu coba lagi.')
  }
  if (res.status >= 400) throw new AiError('AI_FAIL', 'AI menolak permintaan (HTTP ' + res.status + ')')
  const out = body?.choices?.[0]?.message?.content
  if (typeof out === 'string' && out.trim()) return out.trim()
  if (typeof body === 'string' && body.trim()) return body.trim()
  throw new AiError('AI_EMPTY', 'AI tidak memberikan jawaban. Coba lagi.')
}

function aiFailText(e) {
  if (e instanceof AiError) return '\u274C ' + e.message
  return '\u274C Gagal: ' + String(e?.message || e).slice(0, 200)
}

const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

function extractJson(raw) {
  const t = String(raw || '').replace(/```(json)?/gi, '')
  const a = t.indexOf('{'), b = t.lastIndexOf('}')
  if (a === -1 || b === -1 || b <= a) return null
  try { return JSON.parse(t.slice(a, b + 1)) } catch { return null }
}

const config = {
  name: 'raraagent',
  alias: ['novaagent', 'rar', 'nov'],
  category: 'ai',
  description: 'Rara Agent — asisten chat dengan memori sesi',
  usage: '.raraagent <pesan> | .raraagent reset | .raraagent status'
}

async function handler(m, { text, usedPrefix }) {
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  if (!raw) {
    return m.reply('🤖 *Rara Agent* — asisten chat dengan memori sesi.\n\nKetik pertanyaanmu setelah perintah, contoh:\n' + prefix + 'raraagent jelaskan fotosintesis\n\nSub perintah:\n• `' + prefix + 'raraagent reset` — hapus memori sesi\n• `' + prefix + 'raraagent status` — lihat info sesi\n\n_Balas pesan orang lain sambil mengetik perintah untuk memberi konteks._')
  }
  const low = raw.toLowerCase()
  if (low === 'reset') {
    try { histStore().delete(m.sender) } catch {}
    return m.reply('🧹 Sesi percakapan direset. Kirim pertanyaan baru untuk mulai.')
  }
  if (low === 'status') {
    const n = (() => { try { return (histStore().get(m.sender) || []).length } catch { return 0 } })()
    return m.reply('🤖 *Rara Agent — Status*\n\nSesi: ' + (n ? 'aktif (' + n + ' pesan tersimpan)' : 'kosong') + '\nBackend: pollinations / openai\n\nPerintah: `' + prefix + 'raraagent reset` untuk mereset.')
  }
  try {
    const quoted = m.quoted?.text?.trim() || ''
    const full = quoted ? raw + '\n\n[User membalas pesan ini — jadikan konteks]: ' + quoted.slice(0, 500) : raw
    const hist = getHist(m.sender).map((h) => (h.role === 'assistant' ? 'AI: ' : 'User: ') + h.text).join('\n').slice(0, 1500)
    const user = (hist ? 'Riwayat singkat:\n' + hist + '\n\n' : '') + full
    const ans = await askAI('Kamu Rara Agent, asisten WhatsApp yang ramah, cerdas, dan responsif. Jawab dalam Bahasa Indonesia, singkat, jelas, dan natural. Gunakan emoji secukupnya.', user)
    pushHist(m.sender, 'user', raw)
    pushHist(m.sender, 'assistant', ans)
    return m.reply(ans)
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['raraagent', 'novaagent', 'nov', 'rar']
handler.help = ['raraagent <pesan>', 'raraagent reset', 'raraagent status']
handler.tags = ['ai']

module.exports = handler