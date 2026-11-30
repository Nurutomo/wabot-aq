// Migrated from plugins-foreign/rara-rewrite/rara-aiB2-xemoz.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB2-xemoz.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB2-xemoz.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: gpt5v2xemoz (chat GPT-5.5), gpt5xemoz (chat GPT-5.3),
// tanyadokter (konsultasi kesehatan AI: gejala, penyakit, gizi, obat).
// Backend: Xemoz keyless, terverifikasi live dari VPS 2026-11-29:
//   gpt-5.5.php?pesan=, gpt-5.3.php?pesan=, deepai-chat.php?message=
// Fallback bila Xemoz gagal: Pollinations text (keyless).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim()
const queryOf = (m, text) => clean(text) || clean((m.args || []).join(' ')) || clean((m.text || '').split(/\s+/).slice(1).join(' '))

async function askXemoz (path, param, msg) {
  const u = 'https://api-xemoz-official.my.id/api/ai/' + path + '?' + new URLSearchParams({ [param]: msg })
  const r = await axios.get(u, { timeout: 60000, headers: { Accept: 'application/json', 'User-Agent': UA }, validateStatus: () => true })
  const d = r.data || {}
  const t = d?.result?.reply || d?.data?.response || (typeof d?.result === 'string' ? d.result : '') || d?.reply || ''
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

const DOCTOR_NOTE = '\n\n⚠️ _Ini info kesehatan umum dari AI, bukan diagnosis dokter. Kalau gejala berat atau tidak membaik, periksa ke dokter / fasilitas kesehatan._'

const config = {
  name: 'gpt5v2xemoz',
  alias: ['gpt5xemoz', 'tanyadokter', 'gpt5', 'gpz', 'tny'],
  category: 'ai',
  description: 'Chat GPT-5 (Xemoz) dan konsultasi kesehatan AI',
  usage: '.gpt5v2xemoz <pertanyaan>'
}

async function handler (m, { text, command, usedPrefix }) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'gpt5': 'gpt5v2xemoz', 'gpz': 'gpt5xemoz', 'tny': 'tanyadokter' };
  command = _ALIASMAP[command] || command;
  const cmd = String(command || '').toLowerCase()
  const prefix = usedPrefix || '.'
  const q = queryOf(m, text)
  if (cmd === 'gpt5v2xemoz') {
    if (!q) return m.reply(`💡 Mau nanya apa ke GPT-5.5?\n\nContoh: ${prefix}gpt5v2xemoz jelaskan fotosintesis`)
    try { return m.reply(await askXemoz('gpt-5.5.php', 'pesan', q).catch(() => askPoll('Kamu asisten AI serbaguna. Jawab dalam Bahasa Indonesia.', q))) } catch (e) {
      return m.reply(e?.message === 'LIMIT' ? '❌ AI gratis lagi dibatasi. Tunggu sebentar lalu coba lagi.' : '❌ Gagal: ' + String(e?.message || e).slice(0, 200))
    }
  }
  if (cmd === 'gpt5xemoz') {
    if (!q) return m.reply(`💡 Mau nanya apa ke GPT-5.3?\n\nContoh: ${prefix}gpt5xemoz buatkan puisi tentang hujan`)
    try { return m.reply(await askXemoz('gpt-5.3.php', 'pesan', q).catch(() => askPoll('Kamu asisten AI serbaguna. Jawab dalam Bahasa Indonesia.', q))) } catch (e) {
      return m.reply(e?.message === 'LIMIT' ? '❌ AI gratis lagi dibatasi. Tunggu sebentar lalu coba lagi.' : '❌ Gagal: ' + String(e?.message || e).slice(0, 200))
    }
  }
  // tanyadokter
  if (!q) return m.reply(`🩺 *Tanya Dokter AI*\n\nTulis gejala atau pertanyaan kesehatanmu.\nContoh: ${prefix}tanyadokter kepala pusing dan mual sejak pagi\n${prefix}tanyadokter makanan apa yang baik untuk penderita maag` + DOCTOR_NOTE)
  try {
    const persona = 'Kamu dokter AI yang membantu menjelaskan gejala, penyakit, gizi, dan obat secara umum dan mudah dipahami. Selalu sarankan periksa ke dokter bila gejala berat. Pertanyaan pasien: '
    const ans = await askXemoz('deepai-chat.php', 'message', persona + q).catch(() => askPoll('Kamu dokter AI. Jelaskan info kesehatan secara umum dan mudah dipahami, dan selalu sarankan periksa ke dokter bila gejala berat. Jawab dalam Bahasa Indonesia.', q))
    return m.reply(ans + DOCTOR_NOTE)
  } catch (e) {
    return m.reply(e?.message === 'LIMIT' ? '❌ AI gratis lagi dibatasi. Tunggu sebentar lalu coba lagi.' : '❌ Gagal: ' + String(e?.message || e).slice(0, 200))
  }
}

handler.command = ['gpt5v2xemoz', 'gpt5xemoz', 'tanyadokter', 'gpt5', 'gpz', 'tny']
handler.help = ['gpt5v2xemoz <pertanyaan>', 'gpt5xemoz <pertanyaan>', 'tanyadokter <gejala/pertanyaan>']
handler.tags = ['ai']

module.exports = handler