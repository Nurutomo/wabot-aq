// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aksi.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aksi.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aksi.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/action.js): Buat cerita aksi pendek ala film laga (10-15 kalimat) tentang member grup yang di-tag (maks. 5), tiap karakter dapat peran; tanpa tag, pakai pengirim + "Teman".
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Nama karakter dari pushName/mention; cerita dibuat AI teks bot.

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
  name: 'aksi',
  alias: ['aksi'],
  category: 'smart',
  description: 'Cerita aksi ala film laga tentang member grup',
  usage: '.aksi [@user1 @user2]'
}

async function handler(m, ctx = {}) {
  const mentioned = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
  let names = []
  if (mentioned.length) {
    names = mentioned.slice(0, 5).map((jid) => {
      const p = (m.pushName || '').trim()
      return p || String(jid).split('@')[0]
    })
  } else {
    names = [(m.pushName || '').trim() || 'Kamu']
  }
  if (names.length < 2) names.push('Teman')
  const prompt = 'Tulis cerita aksi pendek (10-15 kalimat) dalam Bahasa Indonesia. '
    + 'Karakter utama: ' + names.join(', ') + '. Genre aksi ala film laga yang seru dan epik, '
    + 'settingnya grup WhatsApp. Setiap karakter punya peran (hero, sidekick, atau villain), '
    + 'ada adegan kejar-kejaran, ending memuaskan, dialog pakai tanda kutip, '
    + 'tanpa kata kasar, paragraf pendek.'
  try {
    const story = await askAI(prompt)
    await m.reply('🔥 *ACTION STORY*\n\nKarakter: ' + names.join(', ') + '\n\n' + story)
  } catch (e) {
    await m.reply('❌ Yah, gagal bikin ceritanya nih 😵\nCoba lagi yuk!')
  }
}

handler.command = ['aksi']
handler.help = ['aksi [@user]']
handler.tags = ['smart']
module.exports = handler