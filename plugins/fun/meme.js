// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-meme.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-meme.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-meme.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: answerkeytts / kuncitts (cari kunci jawaban TTS via API
// publik tanpa key), memev2 (meme acak via meme-api.com, tanpa key).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function fetchJson(url, { timeoutMs = 15000, retries = 1 } = {}) {
  let last = null
  for (let a = 0; a <= retries; a++) {
    try {
      const c = new AbortController()
      const t = setTimeout(() => c.abort(), timeoutMs)
      const res = await fetch(url, { signal: c.signal, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; wabot/1.0)' } })
      clearTimeout(t)
      if (res.status === 429 || res.status === 402) { last = new Error('RATE_LIMIT'); await sleep(1500 * (a + 1)); continue }
      if (!res.ok) throw new Error('HTTP ' + res.status)
      return await res.json()
    } catch (e) { last = e; await sleep(500 * (a + 1)) }
  }
  throw last || new Error('fetch gagal')
}

const COMMANDS = ['carikuncitts', 'kuncijawaban', 'kuncijawabantts', 'kuncitts', 'memev2']
const config = { name: 'kuncitts', alias: [...COMMANDS.slice(1), 'crkn', 'kun', 'kunc', 'knc'], category: 'fun', description: 'Kunci jawaban TTS & meme acak', usage: 'kuncitts <kata kunci> · memev2' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'crkn': 'carikuncitts', 'knc': 'kuncitts', 'kun': 'kuncijawaban', 'kunc': 'kuncijawabantts' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn

  if (['carikuncitts', 'kuncijawaban', 'kuncijawabantts', 'kuncitts'].includes(cmd)) {
    if (!text) {
      await m.reply(`🔤 *KUNCI TTS*\n\nCari kunci jawaban teka-teki silang.\n\nCara: ${p}kuncitts <kata kunci / petunjuk>\nContoh: ${p}kuncitts ibu kota Indonesia`)
      return
    }
    try {
      const j = await fetchJson('https://kunci-tts-api.vercel.app/api/answers?q=' + encodeURIComponent(text))
      const list = j?.answers || []
      if (!list.length) { await m.reply(`🔤 *KUNCI TTS — ${text}*\n\nTidak ditemukan jawaban untuk kata kunci itu. Coba kata lain.`); return }
      const lines = list.slice(0, 10).map((a, i) => `${i + 1}. *${a.word || '-'}*${a.clue ? ` — ${a.clue}` : ''}`).join('\n')
      await m.reply(`🔤 *KUNCI TTS — ${text}* (${j.total ?? list.length} hasil)\n\n${lines}`)
    } catch (e) { await m.reply(`❌ Gagal mencari kunci TTS: ${e?.message || e}`) }
    return
  }

  if (cmd === 'memev2') {
    try {
      const j = await fetchJson('https://meme-api.com/gimme')
      const url = j?.url
      if (!url || !/^https?:\/\//.test(url)) throw new Error('URL meme tidak valid')
      const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(url)
      if (isVideo) {
        await sock.sendMessage(m.chat, { video: { url }, caption: `😂 *MEME*\n\n${j.title || ''}\nr/${j.subreddit || ''}` })
      } else {
        await sock.sendMessage(m.chat, { image: { url }, caption: `😂 *MEME*\n\n${j.title || ''}\nr/${j.subreddit || ''}` })
      }
    } catch (e) { await m.reply(`❌ Gagal mengambil meme: ${e?.message || e}`) }
    return
  }

  await m.reply(`😂 *MEME & TTS*\n\n${p}kuncitts <kata kunci> — kunci jawaban TTS\n${p}memev2 — meme acak`)
}

handler.command = [...COMMANDS, "crkn", "knc", "kun", "kunc"]
handler.help = ['kuncitts <kata kunci>', 'memev2']
handler.tags = ['fun']

module.exports = handler