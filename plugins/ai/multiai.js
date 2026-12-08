// Migrated from plugins-foreign/rara-rewrite/rara-aiB-multiai.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-multiai.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-multiai.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/multi-ai.js): router AI: list provider, lalu chat dengan provider terpilih. Hanya pollinations yang bisa dipakai tanpa key; provider lain (OpenAI, Gemini, Anthropic, Groq, dsb.) dijawab "butuh API key" dan tidak dipanggil.
// Backend: Pollinations text (openai).
// 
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
  name: 'multi-ai',
  alias: ['multi', 'mult'],
  category: 'ai',
  description: 'Chat dengan berbagai AI — pilih provider & model',
  usage: '.multi-ai list | .multi-ai <provider> [model] <pesan>'
}

const PROVIDERS = {
  pollinations: { name: 'Pollinations', models: ['openai'], def: 'openai', live: true },
  openai: { name: 'OpenAI', models: ['gpt-4o-mini', 'gpt-4o'], def: 'gpt-4o-mini', live: false },
  gemini: { name: 'Google Gemini', models: ['gemini-2.0-flash', 'gemini-1.5-pro'], def: 'gemini-2.0-flash', live: false },
  anthropic: { name: 'Anthropic Claude', models: ['claude-sonnet-4', 'claude-3-5-sonnet'], def: 'claude-sonnet-4', live: false },
  groq: { name: 'Groq', models: ['llama-3.3-70b', 'mixtral-8x7b'], def: 'llama-3.3-70b', live: false },
  deepseek: { name: 'DeepSeek', models: ['deepseek-chat'], def: 'deepseek-chat', live: false }
}
async function handler(m, { text, usedPrefix }) {
  const prefix = usedPrefix || '.'
  const raw = queryOf(m, text)
  const parts = raw.split(/\s+/).filter(Boolean)
  const providerArg = (parts[0] || '').toLowerCase()
  if (!providerArg || providerArg === 'list' || providerArg === 'daftar') {
    let lines = '🔀 *Router AI — pilih provider & model*\n\n'
    for (const [key, p] of Object.entries(PROVIDERS)) {
      lines += (p.live ? '🟢' : '🔴') + ' *' + p.name + '* (' + key + ')\n  Model: ' + p.models.join(', ') + (p.live ? '' : ' — butuh API key') + '\n'
    }
    lines += '\nCara pakai: ' + prefix + 'multi-ai <provider> <pesan>\nContoh: ' + prefix + 'multi-ai pollinations apa itu AI'
    return m.reply(lines)
  }
  const p = PROVIDERS[providerArg]
  if (!p) return m.reply('❌ Provider *' + providerArg + '* tidak ditemukan. Ketik *' + prefix + 'multi-ai list* untuk lihat daftar.')
  if (!p.live) {
    return m.reply('🔴 Provider *' + p.name + '* butuh API key dan belum tersedia di bot ini.\n\nYang aktif saat ini: *pollinations*.\nContoh: ' + prefix + 'multi-ai pollinations <pesan>')
  }
  let model = p.def, msgParts = parts.slice(1)
  if (msgParts.length && p.models.includes(msgParts[0].toLowerCase())) { model = msgParts[0].toLowerCase(); msgParts = msgParts.slice(1) }
  const userMessage = msgParts.join(' ').trim()
  if (!userMessage) return m.reply('Tulis pesannya: ' + prefix + 'multi-ai ' + providerArg + ' <pesan>')
  try {
    const quoted = m.quoted?.text?.trim() || ''
    const full = quoted ? userMessage + '\n\n[User membalas pesan ini — jadikan konteks]: ' + quoted.slice(0, 500) : userMessage
    const ans = await askAI('Kamu asisten AI ' + p.name + '. Jawab dalam Bahasa Indonesia.', full)
    pushHist(m.sender, 'user', userMessage)
    pushHist(m.sender, 'assistant', ans)
    return m.reply('[' + p.name + ' / ' + model + ']\n\n' + ans)
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['multi-ai', 'multi', 'mult']
handler.help = ['multi-ai list', 'multi-ai <provider> <pesan>']
handler.tags = ['ai']

module.exports = handler