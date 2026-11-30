// Migrated from plugins-foreign/rara-rewrite/rara-aiB-dompet.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-aiB-dompet.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-aiB-dompet.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/ai/wallet.js): catat pemasukan/pengeluaran dari teks natural (parser nominal lokal, fallback AI -> JSON terstruktur), auto kategori, saldo, log, laporan + insight AI, budget, hapus, reset. Foto struk: referensi memakai vision — tidak ada model vision keyless terverifikasi, jadi foto dijawab dengan penjelasan.
// Backend: Pollinations text (openai) untuk parse & insight; penyimpanan global.db/fallback memori.
// Alias 'dompet' DIBUANG (bentrok: plugins/game/balance.js punya .dompet saldo RPG). Perintah akhir: aiwallet, dompetai.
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
  name: 'aiwallet',
  alias: ['dompetai', 'aiwa', 'dom'],
  category: 'ai',
  description: 'Dompet AI — catat pemasukan/pengeluaran via teks + saldo + budget',
  usage: '.aiwallet makan siang 25rb | saldo | log | laporan | budget 2000000 | hapus | reset'
}

// Penyimpanan per-pengirim: pakai global.db (punya bot) bila tersedia, fallback memori proses.
const __memStores = new Map()
function loadStore(sender, key, fresh) {
  try {
    const u = globalThis.db?.data?.users?.[sender]
    if (u) {
      if (!u[key] || typeof u[key] !== 'object') u[key] = fresh()
      return u[key]
    }
  } catch {}
  if (!__memStores.has(sender + '|' + key)) __memStores.set(sender + '|' + key, fresh())
  return __memStores.get(sender + '|' + key)
}
function saveStore(sender, key, val) {
  try {
    const u = globalThis.db?.data?.users?.[sender]
    if (u) { u[key] = val; return }
  } catch {}
  __memStores.set(sender + '|' + key, val)
}
function isPhotoMsg(m) {
  if (m.isImage) return true
  const t = m.mtype || m.quoted?.mtype || ''
  if (/imageMessage/i.test(t)) return true
  const mt = m.quoted?.mimetype || m.msg?.mimetype || ''
  return /^image\//.test(mt)
}
const rp = (n) => 'Rp' + Math.round(Number(n) || 0).toLocaleString('id-ID')
const VISION_NOTE = '📷 Analisis foto belum tersedia di bot ini (butuh model vision tanpa key — belum ada yang terverifikasi). Untuk saat ini pakai teks saja ya.'

// "makan siang 25rb" / "gaji 5jt" / "belanja 250.000" -> { amount, rest }
function parseMoney(raw) {
  const m = String(raw || '').match(/(\d+(?:[.,]\d+)?)\s*(jt|juta|rb|ribu|k\b)?/i)
  if (!m) return null
  let n = parseFloat(m[1].replace(',', '.'))
  const suf = (m[2] || '').toLowerCase()
  if (suf === 'jt' || suf === 'juta') n *= 1000000
  else if (suf === 'rb' || suf === 'ribu' || suf === 'k') n *= 1000
  else if (/[.,]/.test(m[1])) {
    // "25.000" / "25,000" = ribuan; "2,5" tanpa sufiks = 2.5 (biarkan)
    const parts = m[1].split(/[.,]/)
    if (parts.length === 2 && parts[1].length === 3) n = parseFloat(parts.join(''))
  }
  if (!Number.isFinite(n) || n <= 0) return null
  return { amount: Math.round(n), rest: String(raw || '').replace(m[0], ' ').replace(/\s+/g, ' ').trim() }
}

const INCOME_CATS = ['gaji', 'usaha', 'hadiah', 'lainnya']
const EXPENSE_CATS = ['makan', 'transport', 'belanja', 'hiburan', 'tagihan', 'kesehatan', 'pendidikan', 'lainnya']
const STORE_KEY = 'raraAiB_dompet'
function freshStore() { return { budget: 0, entries: [] } }
function monthKey(ts) { const d = new Date(ts); return d.getFullYear() + '-' + (d.getMonth() + 1) }
function dayKey(ts) { const d = new Date(ts); return d.toDateString() }
function sum(list, f) { return list.reduce((a, x) => a + f(x), 0) }
function guessCat(type, desc) {
  const t = desc.toLowerCase()
  if (type === 'masuk') {
    if (/gaji|gajian|salary/.test(t)) return 'gaji'
    if (/jualan|usaha|dagang|jasa|order/.test(t)) return 'usaha'
    if (/hadiah|bonus|thr/.test(t)) return 'hadiah'
    return 'lainnya'
  }
  if (/makan|minum|nasi|kopi|sarapan|lunch|dinner|jajan/.test(t)) return 'makan'
  if (/ojek|bensin|parkir|tol|bus|kereta|grab|gojek|bensin/.test(t)) return 'transport'
  if (/belanja|baju|sepatu|hp|gadget|shopee|tokopedia|indomaret|alfamart/.test(t)) return 'belanja'
  if (/nonton|game|konser|liburan|wisata/.test(t)) return 'hiburan'
  if (/listrik|air|internet|pulsa|wifi|bpjs|pajak|cicilan/.test(t)) return 'tagihan'
  if (/obat|dokter|rs|klinik|vitamin/.test(t)) return 'kesehatan'
  if (/buku|kursus|sekolah|kuliah|les/.test(t)) return 'pendidikan'
  return 'lainnya'
}
function guide(prefix) {
  return [
    '👛 *Dompet AI* — catat keuangan dari teks natural.', '',
    '▪ `' + prefix + 'aiwallet makan siang 25rb` — catat pengeluaran',
    '▪ `' + prefix + 'aiwallet gaji 5jt` — catat pemasukan',
    '▪ `' + prefix + 'aiwallet saldo` — saldo & arus kas bulan ini',
    '▪ `' + prefix + 'aiwallet log [hari|minggu|bulan]`',
    '▪ `' + prefix + 'aiwallet laporan [minggu|bulan]`',
    '▪ `' + prefix + 'aiwallet budget 2000000` — set budget bulanan',
    '▪ `' + prefix + 'aiwallet kategori` — daftar kategori',
    '▪ `' + prefix + 'aiwallet hapus` — hapus transaksi terakhir',
    '▪ `' + prefix + 'aiwallet reset` — hapus semua catatan', '',
    '_Foto struk belum didukung (butuh model vision)._'
  ].join('\n')
}

async function handler(m, { text, usedPrefix }) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  const __raraMt = (x) => String((x && x.mtype) || (x && x.type) || '')
  const __raraMm = (x) => String((x && x.msg && x.msg.mimetype) || (x && x.mimetype) || '')
  if (m.isImage === undefined) m.isImage = __raraMt(m).includes('image') || /^image\//.test(__raraMm(m))
  const prefix = usedPrefix || '.'
  if (isPhotoMsg(m)) return m.reply(VISION_NOTE)
  const raw = queryOf(m, text)
  const store = loadStore(m.sender, STORE_KEY, freshStore)
  const args = raw.split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()

  if (!raw) return m.reply(guide(prefix))
  if (sub === 'kategori') {
    return m.reply('📂 *Kategori Dompet*\n\nMasuk: ' + INCOME_CATS.join(', ') + '\nKeluar: ' + EXPENSE_CATS.join(', '))
  }
  if (sub === 'saldo' || sub === 'balance' || sub === 'cek') {
    const now = Date.now(), today = dayKey(now), thisMonth = monthKey(now)
    const mIn = sum(store.entries.filter((e) => e.type === 'masuk' && monthKey(e.ts) === thisMonth), (e) => e.amount)
    const mOut = sum(store.entries.filter((e) => e.type === 'keluar' && monthKey(e.ts) === thisMonth), (e) => e.amount)
    const dIn = sum(store.entries.filter((e) => e.type === 'masuk' && dayKey(e.ts) === today), (e) => e.amount)
    const dOut = sum(store.entries.filter((e) => e.type === 'keluar' && dayKey(e.ts) === today), (e) => e.amount)
    const saldo = sum(store.entries, (e) => (e.type === 'masuk' ? e.amount : -e.amount))
    let msg = '👛 *Saldo Dompet: ' + rp(saldo) + '*\n\n'
    msg += '📅 Bulan ini: masuk ' + rp(mIn) + ' | keluar ' + rp(mOut) + '\n'
    msg += '📆 Hari ini: masuk ' + rp(dIn) + ' | keluar ' + rp(dOut)
    if (store.budget > 0) {
      const pct = Math.round((mOut / store.budget) * 100)
      msg += '\n\n🎯 Budget: ' + rp(store.budget) + ' — terpakai ' + pct + '%'
      if (pct >= 100) msg += ' ⚠️ budget habis!'
      else if (pct >= 80) msg += ' (hampir habis)'
    }
    return m.reply(msg)
  }
  if (sub === 'log' || sub === 'riwayat') {
    const range = (args[1] || 'hari').toLowerCase()
    const days = range === 'bulan' ? 30 : range === 'minggu' ? 7 : 1
    const since = Date.now() - days * 86400000
    const list = store.entries.filter((e) => e.ts >= since).slice(-20)
    if (!list.length) return m.reply('Belum ada catatan ' + (days === 1 ? 'hari ini' : days + ' hari terakhir') + '.\n' + guide(prefix))
    const totIn = sum(list.filter((e) => e.type === 'masuk'), (e) => e.amount)
    const totOut = sum(list.filter((e) => e.type === 'keluar'), (e) => e.amount)
    let msg = '🧾 *Log ' + days + ' hari terakhir*\n\n'
    msg += list.map((e, i) => (i + 1) + '. ' + (e.type === 'masuk' ? '📥' : '📤') + ' ' + e.desc + ' — ' + rp(e.amount) + ' *(' + e.cat + ')*').join('\n')
    msg += '\n\nTotal masuk: ' + rp(totIn) + ' | keluar: ' + rp(totOut)
    return m.reply(msg)
  }
  if (sub === 'laporan' || sub === 'rekap') {
    const range = (args[1] || 'minggu').toLowerCase() === 'bulan' ? 30 : 7
    const since = Date.now() - range * 86400000
    const list = store.entries.filter((e) => e.ts >= since)
    if (!list.length) return m.reply('Belum ada transaksi ' + range + ' hari terakhir.')
    const totIn = sum(list.filter((e) => e.type === 'masuk'), (e) => e.amount)
    const totOut = sum(list.filter((e) => e.type === 'keluar'), (e) => e.amount)
    const byCat = {}
    for (const e of list.filter((x) => x.type === 'keluar')) byCat[e.cat] = (byCat[e.cat] || 0) + e.amount
    let msg = '📊 *Laporan ' + range + ' hari*\n\nMasuk: ' + rp(totIn) + '\nKeluar: ' + rp(totOut) + '\nSelisih: ' + rp(totIn - totOut) + '\n\n*Per kategori (keluar):*\n'
    msg += Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => '• ' + c + ': ' + rp(v)).join('\n')
    try {
      const insight = await askAI('Kamu penasihat keuangan pribadi. Beri 1-2 kalimat insight singkat dan 1 saran hemat, Bahasa Indonesia.', 'Pemasukan ' + totIn + ', pengeluaran ' + totOut + ', rincian: ' + JSON.stringify(byCat) + '.')
      msg += '\n\n💡 ' + insight.slice(0, 300)
    } catch {}
    return m.reply(msg)
  }
  if (sub === 'budget' || sub === 'anggaran') {
    const n = parseMoney(args.slice(1).join(' '))
    if (!n) return m.reply('Format: ' + prefix + 'aiwallet budget 2000000')
    store.budget = n.amount
    saveStore(m.sender, STORE_KEY, store)
    return m.reply('🎯 Budget bulanan diset: *' + rp(n.amount) + '*')
  }
  if (sub === 'hapus' || sub === 'undo') {
    const last = store.entries.pop()
    if (!last) return m.reply('Tidak ada transaksi untuk dihapus.')
    saveStore(m.sender, STORE_KEY, store)
    return m.reply('🗑 Transaksi terakhir dihapus: *' + last.desc + '* (' + (last.type === 'masuk' ? '+' : '-') + rp(last.amount) + ')')
  }
  if (sub === 'reset' || sub === 'bersih') {
    saveStore(m.sender, STORE_KEY, freshStore())
    return m.reply('🧹 Semua catatan dompet dihapus.')
  }
  // ── default: catat transaksi dari teks natural ──
  try {
    const parsed = parseMoney(raw)
    let type = /gaji|terima|dapat|masuk|pemasukan|bonus|hadiah|transfer masuk|digaji/.test(raw.toLowerCase()) ? 'masuk' : 'keluar'
    let amount = parsed?.amount || 0
    let desc = (parsed?.rest || raw).trim()
    if (!amount) {
      const ai = await askAI('Kamu asisten keuangan. Ubah catatan transaksi jadi JSON saja, tanpa penjelasan: {"type":"masuk/keluar","amount":angka rupiah,"desc":"deskripsi singkat"}. Kalau tidak ada nominal, amount 0.', raw)
      const obj = extractJson(ai)
      if (!obj || !obj.amount) return m.reply('Nominal tidak ketemu. Contoh: ' + prefix + 'aiwallet makan siang 25rb')
      type = obj.type === 'masuk' ? 'masuk' : 'keluar'
      amount = Math.round(Number(obj.amount) || 0)
      desc = String(obj.desc || raw).slice(0, 80)
    }
    if (!desc) desc = type === 'masuk' ? 'pemasukan' : 'pengeluaran'
    const cat = guessCat(type, desc)
    store.entries.push({ type, amount, desc, cat, ts: Date.now() })
    if (store.entries.length > 500) store.entries = store.entries.slice(-500)
    saveStore(m.sender, STORE_KEY, store)
    const saldo = sum(store.entries, (e) => (e.type === 'masuk' ? e.amount : -e.amount))
    return m.reply((type === 'masuk' ? '📥 Pemasukan' : '📤 Pengeluaran') + ' dicatat: *' + desc + '* — ' + rp(amount) + ' *(' + cat + ')*\n\nSaldo sekarang: *' + rp(saldo) + '*')
  } catch (e) {
    return m.reply(aiFailText(e))
  }
}

handler.command = ['aiwallet', 'dompetai', 'aiwa', 'dom']
handler.help = ['aiwallet <catatan> <nominal>', 'aiwallet saldo', 'aiwallet log', 'aiwallet laporan', 'aiwallet budget <nominal>']
handler.tags = ['ai']

module.exports = handler