// Migrated from plugins-foreign/rara-rewrite/rara-searchAnime-bola.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-searchAnime-bola.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-bola.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: footballschedule (.jadwalbola — jadwal pertandingan) +
// footballschedulenotify (.bolanotify — notifikasi jadwal/pertandingan bola).
// Implementasi ditulis dari nol memakai API publik tanpa key:
//  ESPN site.api.espn.com (scoreboard per liga, tanpa key) dan
//  text.pollinations.ai (untuk .bolaai — tanya-jawab sepak bola).
//  Rara memakai lib notifier + API key sendiri; di sini langganan mengikuti pola
//  rara-toolsA-cryptoalert.js (in-memory + polling 30 menit, hilang saat restart).
const axios = require('axios')

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer'
const LEAGUES = { epl: 'eng.1', inggris: 'eng.1', laliga: 'esp.1', spanyol: 'esp.1', seriea: 'ita.1', italia: 'ita.1', bundesliga: 'ger.1', jerman: 'ger.1', ligue1: 'fra.1', prancis: 'fra.1', eredivisie: 'ned.1', belanda: 'ned.1', liga1: 'idn.1', indonesia: 'idn.1', ucl: 'uefa.champions', champions: 'uefa.champions' }
const LEAGUE_NAMES = { 'eng.1': 'Liga Inggris', 'esp.1': 'LaLiga', 'ita.1': 'Serie A', 'ger.1': 'Bundesliga', 'fra.1': 'Ligue 1', 'ned.1': 'Eredivisie', 'idn.1': 'Liga 1 Indonesia', 'uefa.champions': 'Liga Champions' }

const config = {
  name: 'jadwalbola',
  alias: ['bolahariini', 'jadwaltanding', 'bolaai', 'bolanotify', 'footballnotify', 'jadwalbolanotify', 'jadwalnotify', 'jaa', 'bola', 'jng', 'blnt', 'foot', 'jay', 'jfy'],
  category: 'search',
  description: 'Jadwal & skor sepak bola (ESPN), tanya bola (AI), notifikasi pertandingan',
  usage: '.jadwalbola [liga] | .bolahariini | .bolaai <pertanyaan> | .bolanotify <liga>|off'
}

const subs = [] // { chat, league, lastKey }
let timer = null
let lastSock = null

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function getJson(url, tries = 3) {
  let last
  for (let i = 0; i < tries; i++) {
    try {
      const r = await axios.get(url, { timeout: 25000, headers: { 'User-Agent': UA }, validateStatus: () => true })
      if (r.status === 200) return r.data
      last = new Error('HTTP ' + r.status)
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (i + 1)); continue }
      throw last
    } catch (e) { last = e; await sleep(1200 * (i + 1)) }
  }
  throw last || new Error('gagal mengambil data')
}
function leagueId(arg) {
  const a = String(arg || '').toLowerCase().trim()
  if (!a) return 'eng.1'
  return LEAGUES[a] || a
}
function fmtDateWIB(iso) {
  try {
    const d = new Date(iso)
    return d.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
  } catch { return String(iso || '').slice(0, 16) }
}
function renderEvents(league, d) {
  const events = d?.events || []
  const name = LEAGUE_NAMES[league] || d?.leagues?.[0]?.name || league
  if (!events.length) return `⚽ *${name}*\n\nTidak ada pertandingan hari ini.`
  const lines = events.slice(0, 12).map((ev) => {
    const comp = ev.competitions?.[0] || {}
    const home = (comp.competitors || []).find((c) => c.homeAway === 'home')
    const away = (comp.competitors || []).find((c) => c.homeAway === 'away')
    const hn = home?.team?.shortDisplayName || home?.team?.displayName || '?'
    const an = away?.team?.shortDisplayName || away?.team?.displayName || '?'
    const state = comp.status?.type?.state
    const detail = comp.status?.type?.detail || comp.status?.displayClock || ''
    const score = state === 'pre' ? 'vs' : `${home?.score ?? '-'} - ${away?.score ?? '-'}`
    const when = state === 'pre' ? fmtDateWIB(ev.date) : detail
    return `• ${hn} ${score} ${an} — ${when}`
  })
  return `⚽ *Jadwal ${name} (WIB)*\n\n${lines.join('\n')}\n\nSumber: ESPN`
}
async function scheduleText(arg) {
  const league = leagueId(arg)
  const d = await getJson(`${ESPN}/${league}/scoreboard`)
  return renderEvents(league, d)
}
async function bolaAi(q) {
  const sys = 'Kamu ahli sepak bola. Jawab singkat, akurat, dan berbahasa Indonesia.'
  let last
  for (const url of ['https://text.pollinations.ai/openai']) {
    try {
      const r = await axios.post(url, { model: 'openai', messages: [{ role: 'system', content: sys }, { role: 'user', content: q }] }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 60000, validateStatus: () => true })
      const c = r.data?.choices?.[0]?.message?.content?.trim()
      if (r.status === 200 && c) return c
      last = new Error('HTTP ' + r.status)
    } catch (e) { last = e }
    await sleep(1500)
  }
  try {
    const r = await axios.get('https://text.pollinations.ai/' + encodeURIComponent(q), { params: { model: 'openai' }, timeout: 60000, headers: { 'User-Agent': UA }, validateStatus: () => true })
    const t = typeof r.data === 'string' ? r.data.trim() : ''
    if (r.status === 200 && t) return t
  } catch (e) { last = e }
  throw last || new Error('AI bola tidak bisa dihubungi')
}
function matchKey(d) {
  return (d?.events || []).map((ev) => {
    const comp = ev.competitions?.[0] || {}
    return `${ev.id}:${comp.status?.type?.state || ''}:${(comp.competitors || []).map((c) => c.score ?? '').join('-')}`
  }).join('|')
}
function startTimer() {
  if (timer) return
  timer = setInterval(async () => {
    if (!subs.length || !lastSock) return
    for (const s of subs) {
      try {
        const d = await getJson(`${ESPN}/${s.league}/scoreboard`, 2)
        const key = matchKey(d)
        if (s.lastKey && key !== s.lastKey) {
          const text = renderEvents(s.league, d)
          await lastSock.sendMessage(s.chat, { text: `🔔 *Update Pertandingan*\n\n${text}` })
        }
        s.lastKey = key
      } catch {}
    }
  }, 30 * 60 * 1000)
  timer.unref?.()
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'blnt': 'bolanotify', 'bola': 'bolahariini', 'foot': 'footballnotify', 'jaa': 'jadwalbola', 'jay': 'jadwalbolanotify', 'jfy': 'jadwalnotify', 'jng': 'jadwaltanding' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  if (sock) lastSock = sock
  try {
    if (['jadwalbola', 'jadwaltanding'].includes(command)) return m.reply(await scheduleText(text))
    if (command === 'bolahariini') {
      const parts = []
      for (const lg of ['eng.1', 'esp.1', 'ita.1']) {
        try { parts.push(await scheduleText(lg)) } catch {}
      }
      return m.reply(parts.length ? parts.join('\n\n') : 'Jadwal bola hari ini tidak tersedia.')
    }
    if (command === 'bolaai') {
      if (!text) return m.reply(`Contoh: ${p}bolaai siapa top skor liga inggris musim ini?`)
      const ans = await bolaAi(text)
      return m.reply(`⚽ *Bola AI*\n\n${ans}`)
    }
    if (['bolanotify', 'footballnotify', 'jadwalbolanotify', 'jadwalnotify'].includes(command)) {
      const arg = text.toLowerCase()
      if (arg === 'off' || arg === 'stop') {
        for (let i = subs.length - 1; i >= 0; i--) if (subs[i].chat === m.chat) subs.splice(i, 1)
        return m.reply('Notifikasi bola dimatikan untuk chat ini.')
      }
      if (arg === 'list') {
        const mine = subs.filter((s) => s.chat === m.chat)
        return m.reply(mine.length ? `Notifikasi bola aktif: ${mine.map((s) => LEAGUE_NAMES[s.league] || s.league).join(', ')}` : 'Tidak ada notifikasi bola aktif di chat ini.')
      }
      const league = leagueId(text || 'eng.1')
      if (!subs.find((s) => s.chat === m.chat && s.league === league)) {
        const d = await getJson(`${ESPN}/${league}/scoreboard`, 2)
        subs.push({ chat: m.chat, league, lastKey: matchKey(d) })
      }
      startTimer()
      return m.reply(`🔔 Notifikasi bola aktif untuk *${LEAGUE_NAMES[league] || league}* (update skor tiap 30 menit; hilang bila bot restart).\nMatikan: ${p}bolanotify off`)
    }
    return m.reply(`Contoh: ${p}jadwalbola epl | ${p}bolahariini | ${p}bolaai <pertanyaan>`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['jadwalbola [liga]', 'bolahariini', 'bolaai <pertanyaan>', 'bolanotify <liga>|off']
handler.tags = ['search']

module.exports = handler