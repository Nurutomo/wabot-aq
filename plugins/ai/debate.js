// Migrated from plugins-foreign/rara-rewrite/rara-aiB-debate.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-debate.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-debate.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aidebate.js): debat grup PRO vs KONTRA: start <topik>, pro/con join, begin, arg bergiliran 3 ronde, lalu AI menilai argumen dan mengumumkan pemenang. Status disimpan per grup (memori proses).
// Backend: Pollinations text (openai) untuk juri.
// isPremium: true (seperti referensi).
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
  name: 'aidebate',
  alias: ['debate', 'aide'],
  category: 'ai',
  description: 'AI Debate Mode - debat pro vs kontra dengan AI judge',
  usage: '.debate start <topik> | pro | con | begin | arg <teks> | stop | status',
  isPremium: true
}

const ROUNDS = 3
const debates = new Map() // groupId -> { topic, status, pro, con, round, currentTurn, proArgs, conArgs, startedBy }

function tag(jid) { return '@' + String(jid || '').split('@')[0] }
function guide(prefix) {
  return [
    '🎤 *AI Debate* — debat PRO vs KONTRA, dinilai AI.', '',
    '▪ `' + prefix + 'debate start <topik>` — buka debat',
    '▪ `' + prefix + 'debate pro` / `' + prefix + 'debate con` — gabung tim',
    '▪ `' + prefix + 'debate begin` — mulai ronde 1',
    '▪ `' + prefix + 'debate arg <argumen>` — sampaikan argumen (bergiliran)',
    '▪ `' + prefix + 'debate status` — lihat kondisi debat',
    '▪ `' + prefix + 'debate stop` — batalkan debat', '',
    '3 ronde. Setelah ronde terakhir, AI menilai dan mengumumkan pemenang.'
  ].join('\n')
}
async function judge(m, d) {
  const pro = d.proArgs.map((a, i) => 'PRO R' + (i + 1) + ': ' + a).join('\n')
  const con = d.conArgs.map((a, i) => 'KONTRA R' + (i + 1) + ': ' + a).join('\n')
  const prompt = 'Kamu juri debat yang adil. Topik: "' + d.topic + '".\n\nArgumen PRO:\n' + pro + '\n\nArgumen KONTRA:\n' + con + '\n\nNilai dari logika, bukti, dan cara penyampaian. Balas dengan format:\nPEMENANG: PRO atau KONTRA\nSKOR PRO: <1-10>\nSKOR KONTRA: <1-10>\nALASAN: <2 kalimat>'
  return askAI('Kamu juri debat profesional yang netral.', prompt, { maxTokens: 600 })
}

async function handler(m, { sock: _sock, conn, text, usedPrefix , isOwner: __ctxisOwner, isROwner: __ctxisROwner, isAdmin: __ctxisAdmin, isBotAdmin: __ctxisBotAdmin}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || __ctxisOwner
  m.isROwner = m.isROwner || __ctxisROwner
  m.isAdmin = m.isAdmin || __ctxisAdmin
  m.isBotAdmin = m.isBotAdmin || __ctxisBotAdmin
  const sock = _sock || conn
  const prefix = usedPrefix || '.'
  if (!m.isGroup) return m.reply('Debat hanya bisa dimainkan di grup.')
  const gid = m.chat
  const raw = queryOf(m, text)
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  if (!sub) return m.reply(guide(prefix))
  const get = () => debates.get(gid)

  if (sub === 'start' || sub === 'mulai') {
    const topic = args.slice(1).join(' ').trim()
    if (!topic) return m.reply('Format: ' + prefix + 'debate start <topik>\nContoh: ' + prefix + 'debate start AI menguntungkan manusia')
    if (get() && get().status !== 'done') return m.reply('Masih ada debat berjalan. Ketik ' + prefix + 'debate stop untuk membatalkan.')
    debates.set(gid, { topic, status: 'waiting', pro: null, con: null, round: 0, currentTurn: null, proArgs: [], conArgs: [], startedBy: m.sender })
    return m.reply('🎤 *Debat dibuka!*\n\nTopik: ' + topic + '\nRonde: ' + ROUNDS + '\n\nGabung tim:\n• `' + prefix + 'debate pro` — tim PRO\n• `' + prefix + 'debate con` — tim KONTRA')
  }
  if (sub === 'status') {
    const d = get()
    if (!d) return m.reply('Belum ada debat. Ketik ' + prefix + 'debate start <topik>.')
    return m.reply('🎤 *Status Debat*\n\nTopik: ' + d.topic + '\nStatus: ' + d.status + '\nRonde: ' + Math.max(1, d.round) + '/' + ROUNDS + '\nPRO: ' + (d.pro ? tag(d.pro) : '(kosong)') + '\nKONTRA: ' + (d.con ? tag(d.con) : '(kosong)') + '\nArgumen PRO: ' + d.proArgs.length + ' | KONTRA: ' + d.conArgs.length)
  }
  if (sub === 'pro' || sub === 'con' || sub === 'kontra') {
    const d = get()
    if (!d) return m.reply('Belum ada debat. Ketik ' + prefix + 'debate start <topik>.')
    if (d.status !== 'waiting') return m.reply('Debat sudah mulai.')
    const side = sub === 'pro' ? 'pro' : 'con'
    const other = side === 'pro' ? 'con' : 'pro'
    if (d[side]) return m.reply('Tim ' + side.toUpperCase() + ' sudah ada: ' + tag(d[side]))
    if (d[other] === m.sender) return m.reply('Kamu sudah gabung tim ' + other.toUpperCase() + '.')
    d[side] = m.sender
    const done = d.pro && d.con
    return m.reply(tag(m.sender) + ' join tim ' + side.toUpperCase() + '! ' + (done ? 'Tim lengkap! Ketik ' + prefix + 'debate begin' : 'Menunggu tim ' + other.toUpperCase() + '...'))
  }
  if (sub === 'begin' || sub === 'mulai2') {
    const d = get()
    if (!d) return m.reply('Belum ada debat.')
    if (!d.pro || !d.con) return m.reply('Tim belum lengkap. Tunggu PRO dan KONTRA bergabung.')
    if (m.sender !== d.pro && m.sender !== d.con && !m.isOwner) return m.reply('Hanya pemain atau owner yang bisa mulai.')
    d.status = 'active'; d.round = 1; d.currentTurn = d.pro
    return m.reply('🥊 *Debat dimulai!*\n\nTopik: ' + d.topic + '\nRonde 1/' + ROUNDS + '\nPRO: ' + tag(d.pro) + '\nKONTRA: ' + tag(d.con) + '\n\nGiliran pertama: ' + tag(d.pro) + ' — kirim argumen dengan `' + prefix + 'debate arg <teks>`')
  }
  if (sub === 'arg' || sub === 'argumen') {
    const d = get()
    if (!d || d.status !== 'active') return m.reply('Tidak ada debat aktif. Ketik ' + prefix + 'debate start <topik>.')
    if (m.sender !== d.currentTurn) return m.reply('Bukan giliranmu. Giliran: ' + tag(d.currentTurn))
    const argText = args.slice(1).join(' ').trim()
    if (!argText) return m.reply('Tulis argumenmu: ' + prefix + 'debate arg <teks>')
    const isPro = m.sender === d.pro
    if (isPro) d.proArgs.push(argText); else d.conArgs.push(argText)
    const proDone = d.proArgs.length >= d.round
    const conDone = d.conArgs.length >= d.round
    if (proDone && conDone) {
      if (d.round >= ROUNDS) {
        d.status = 'done'
        let verdict = ''
        try { verdict = await judge(m, d) } catch (e) { verdict = 'Juri AI gagal menilai: ' + String(e?.message || e).slice(0, 120) }
        debates.delete(gid)
        return m.reply('🏁 *Debat selesai!*\n\nTopik: ' + d.topic + '\n\n' + verdict)
      }
      d.round++
      d.currentTurn = d.pro
      return m.reply('✅ Argumen diterima.\n\n*Ronde ' + d.round + '/' + ROUNDS + '* — giliran ' + tag(d.pro) + ' (PRO).')
    }
    d.currentTurn = isPro ? d.con : d.pro
    return m.reply('✅ Argumen diterima.\n\nGiliran: ' + tag(d.currentTurn) + ' — kirim argumen dengan `' + prefix + 'debate arg <teks>`')
  }
  if (sub === 'stop' || sub === 'batal') {
    const d = get()
    if (!d) return m.reply('Tidak ada debat berjalan.')
    if (m.sender !== d.startedBy && m.sender !== d.pro && m.sender !== d.con && !m.isOwner && !m.isAdmin) return m.reply('Hanya pemain, pembuat debat, admin, atau owner yang bisa membatalkan.')
    debates.delete(gid)
    return m.reply('🛑 Debat dibatalkan.')
  }
  return m.reply(guide(prefix))
}

handler.command = ['aidebate', 'debate', 'aide']
handler.help = ['debate start <topik>', 'debate pro', 'debate con', 'debate begin', 'debate arg <teks>', 'debate stop']
handler.tags = ['ai']

module.exports = handler