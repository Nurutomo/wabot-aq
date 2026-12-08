// Migrated from plugins-foreign/rara-rewrite/rara-aiB-automeme.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-automeme.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-automeme.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/automeme.js): kirim meme teks lucu otomatis tiap interval di grup: on [menit] / off / status / now. Daftar meme ditulis sendiri (orisinal), bukan salinan daftar referensi. Status disimpan per grup (memori proses; interval hilang saat bot restart).
// Backend: Lokal (tanpa API).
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
  name: 'automemegc',
  alias: ['automeme', 'tmm', 'aue'],
  category: 'ai',
  description: 'Kirim meme teks otomatis tiap interval di grup',
  usage: '.automeme on [menit] | .automeme off | .automeme status | .automeme now'
}

const MEMES = [
  'Ketika bilang "terakhir ya" ke gorengan, tapi tangan ngambil lagi.',
  'Otak: tidur. Mata: nonton video "5 menit lagi" selama 3 jam.',
  'Dompet: kosong. Keranjang online: penuh.',
  'Niat diet hari Senin, batal hari Senin juga.',
  'Ketika wifi mati 5 detik dan langsung merasa hidup di zaman batu.',
  'Bangun pagi itu mudah. Yang susah: bangun dari kasur.',
  'Rencana: nabung. Realita: diskon.',
  'Ketika bilang "otw" padahal baru bangun tidur.',
  'Hujan deras, tugas numpuk, tapi rebahan tetap menang.',
  'Ketika ketemu mantan di tempat yang sama, pura-pura sibuk main HP.',
  'Baterai HP 1%: saatnya semua drama selesai.',
  'Ketika guru bilang "ini gampang" dan seluruh kelas diam.',
  'Mau tidur cepat, malah kepikiran semua kesalahan tahun 2019.',
  'Ketika saldo tinggal receh tapi gaya tetap sultan.',
  'Nonton tutorial masak 2 jam, akhirnya pesan makanan online.',
  'Ketika teman pinjam uang dan bilang "nanti gue ganti".',
  'Alarm bunyi 5 kali, tetap bangun kesiangan.',
  'Ketika sinyal hilang pas lagi mabar.',
  'Udah niat belajar, eh malah bersih-bersih kamar.',
  'Ketika ditanya "kapan nikah?" dan jawabannya cuma senyum.',
  'Makan siang jam 11, makan malam jam 4, lapar lagi jam 9.',
  'Ketika foto KTP hasilnya lebih mirip tersangka.',
  'Belajar semalaman, yang keluar di ujian beda semua.',
  'Ketika bilang "santai aja" padahal panik setengah mati.'
]
const groups = new Map() // groupId -> { on, interval, timer, lastMeme, lastSent, totalSent }

function startTimer(gid, sock) {
  const g = groups.get(gid)
  if (!g || g.timer) return
  g.timer = setInterval(async () => {
    try {
      const meme = MEMES[Math.floor(Math.random() * MEMES.length)]
      g.lastMeme = meme; g.lastSent = Date.now(); g.totalSent = (g.totalSent || 0) + 1
      await sock.sendMessage(gid, { text: '😂 *Auto Meme*\n\n' + meme + '\n\nMode: otomatis tiap ' + g.interval + ' menit' })
    } catch {}
  }, g.interval * 60000)
}
function stopTimer(gid) {
  const g = groups.get(gid)
  if (g?.timer) { clearInterval(g.timer); g.timer = null }
}

async function handler(m, { sock: _sock, conn, text, usedPrefix }) {
  const sock = _sock || conn
  const prefix = usedPrefix || '.'
  if (!m.isGroup) return m.reply('Auto meme hanya bisa dipakai di grup.')
  const raw = queryOf(m, text)
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const gid = m.chat
  if (!groups.has(gid)) groups.set(gid, { on: false, interval: 30, timer: null, lastMeme: '', lastSent: 0, totalSent: 0 })
  const g = groups.get(gid)
  if (!sub) {
    return m.reply('😂 *Auto Meme*\n\nKirim meme teks lucu otomatis tiap interval.\n\n▪ `' + prefix + 'automeme on [menit]` — aktifkan (default 30 menit)\n▪ `' + prefix + 'automeme off` — matikan\n▪ `' + prefix + 'automeme status` — cek status\n▪ `' + prefix + 'automeme now` — kirim sekarang')
  }
  if (sub === 'on' || sub === 'aktif') {
    const interval = Math.min(180, Math.max(5, parseInt(args[1] || '30', 10) || 30))
    g.on = true; g.interval = interval
    stopTimer(gid); startTimer(gid, sock)
    return m.reply('😂 Meme otomatis *DIAKTIFKAN!*\n\nInterval: ' + interval + ' menit\nTotal meme: ' + MEMES.length + '\n\nKetik `' + prefix + 'automeme off` untuk matikan.\nKetik `' + prefix + 'automeme now` untuk kirim sekarang.')
  }
  if (sub === 'off' || sub === 'mati' || sub === 'nonaktif') {
    g.on = false; stopTimer(gid)
    return m.reply('😂 Meme otomatis *DIMATIKAN.*\nKetik `' + prefix + 'automeme on` untuk aktifkan lagi.')
  }
  if (sub === 'status' || sub === 'cek' || sub === 'info') {
    return m.reply('😂 *Status Auto Meme*\n\nStatus: ' + (g.on ? 'AKTIF ✅' : 'MATI ❌') + '\nInterval: ' + g.interval + ' menit\nTotal terkirim: ' + (g.totalSent || 0) + (g.lastMeme ? '\n\nMeme terakhir:\n' + g.lastMeme : ''))
  }
  if (sub === 'now' || sub === 'sekarang') {
    const meme = MEMES[Math.floor(Math.random() * MEMES.length)]
    g.lastMeme = meme; g.lastSent = Date.now(); g.totalSent = (g.totalSent || 0) + 1
    return m.reply('😂 *Auto Meme*\n\n' + meme + '\n\nTotal terkirim: ' + g.totalSent)
  }
  return m.reply('Sub perintah tidak dikenal. Ketik `' + prefix + 'automeme` untuk panduan.')
}

handler.command = ['automemegc', 'automeme', 'aue', 'tmm']
handler.help = ['automeme on [menit]', 'automeme off', 'automeme status', 'automeme now']
handler.tags = ['group']

module.exports = handler