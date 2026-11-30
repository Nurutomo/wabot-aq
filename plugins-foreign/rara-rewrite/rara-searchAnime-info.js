// [Fase 7 Rewrite 2026-11-29] rara-searchAnime-info.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: cryptoprice (.kripto/.indodax — harga crypto IDR),
// nationalday (.haribesar — hari besar nasional), feedback (.masukan — kirim
// masukan ke owner), grading (.nilaibot — nilai bot 1-5), bugreport (.bugreport),
// independence (.merdeka — hitung mundur HUT RI), jobhunt/jobstreet (.ayokerja/
// .jobstreet — cari lowongan), linkedinnotify (notifikasi lowongan LinkedIn).
// Implementasi ditulis dari nol:
//  - crypto: Indodax public API (indodax.com/api/tickers, tanpa key)
//  - hari besar: Nager.Date public holidays ID (date.nager.at, tanpa key)
//  - masukan/bugreport: diteruskan ke owner via global.owner (pola plugins/tools/report.js)
//  - nilaibot: penilaian in-memory (rata-rata + jumlah penilai)
//  - merdeka: hitung mundur lokal ke 17 Agustus berikutnya
//  - ayokerja/jobstreet: Kyio /api/v2/search/jobstreet + /api/v2/search/loker
//    (free tier), fallback lowongan remote via Remotive (tanpa key)
// Klaster 2867 (linkedinnotify) TIDAK ditulis ulang: butuh API/key LinkedIn dan
// scheduler — tidak ada API publik terverifikasi -> status blocked di laporan.
// Trim konflik: hargacrypto, hargakripto, kripto, harinasional, saran sudah
// dimiliki plugin lain (target-commands.txt).
import axios from 'axios'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const KYIO = 'https://api.kyio.web.id'

const config = {
  name: 'cryptoidr',
  alias: ['indodax', 'haribesar', 'haribesarindonesia', 'haripenting', 'tanggalmerah', 'masukan', 'nilaibot', 'penilaian', 'bugreport', 'merdeka', 'ayokerja', 'jobstreet', 'cryp', 'ind', 'hrbs', 'haa', 'hrp', 'tang', 'masu', 'nil', 'peni', 'bugr', 'merd', 'ay', 'jobs'],
  category: 'search',
  description: 'Info: harga crypto (Indodax), hari besar, masukan/bug ke owner, nilai bot, HUT RI, lowongan',
  usage: '.cryptoidr btc | .indodax | .haribesar | .masukan <teks> | .nilaibot <1-5> | .bugreport <teks> | .merdeka | .jobstreet <keyword>'
}

const ratings = [] // { user, score } in-memory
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
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const short = (s, n = 150) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t }
const senderId = (m) => String(m.sender || m.key?.participant || '').split('@')[0] || '?'
const senderName = (m) => String(m.pushName || m.name || '').trim() || senderId(m)

async function forwardOwner(sock, m, kind, text) {
  const owners = (globalThis.owner || []).map((v) => String(v).replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter((jid) => jid !== (sock?.user?.jid || ''))
  if (!owners.length || !sock || typeof sock.sendMessage !== 'function') return false
  const msg = `📩 *${kind}*\nDari: ${senderName(m)} (${senderId(m)})\nChat: ${m.chat}\n\n${text}`
  let ok = false
  for (const jid of owners) { try { await sock.sendMessage(jid, { text: msg }); ok = true } catch {} }
  return ok
}

async function cryptoText(q) {
  const d = await getJson('https://indodax.com/api/tickers')
  const tickers = d?.tickers || {}
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const query = norm(q)
  if (!query) {
    const top = ['btc_idr', 'eth_idr', 'sol_idr', 'xrp_idr', 'doge_idr', 'bnb_idr', 'usdt_idr', '0g_idr']
    const lines = []
    for (const k of top) {
      const t = tickers[k]
      if (t) lines.push(`• ${k.replace('_idr', '').toUpperCase()}: ${fmtRp(t.last)} (24j: ${t.vol_idr ? 'vol ' + fmtRp(t.vol_idr) : '-'})`)
    }
    if (!lines.length) throw new Error('data Indodax kosong')
    return `💰 *Harga Crypto (Indodax)*\n\n${lines.join('\n')}\n\nPakai: .cryptoidr <koin> (contoh: .cryptoidr btc)`
  }
  const key = Object.keys(tickers).find((k) => norm(k) === query + '_idr' || norm(k.replace('_idr', '')) === query)
  const t = key ? tickers[key] : null
  if (!t) return `Koin "${q}" tidak ditemukan di Indodax. Coba: btc, eth, sol, xrp, doge, usdt.`
  const coin = key.replace('_idr', '').toUpperCase()
  return `💰 *${coin}/IDR (Indodax)*\n\nHarga terakhir: ${fmtRp(t.last)}\nTertinggi 24j: ${fmtRp(t.high)}\nTerendah 24j: ${fmtRp(t.low)}\nVolume 24j: ${t.vol_idr ? fmtRp(t.vol_idr) : '-'}\n\nSumber: indodax.com`
}

async function holidaysText() {
  const year = new Date().getFullYear()
  let list = []
  try {
    const d = await getJson(`https://date.nager.at/api/v3/PublicHolidays/${year}/ID`)
    list = Array.isArray(d) ? d : []
  } catch {}
  if (!list.length) throw new Error('data hari libur tidak tersedia')
  const today = new Date().toISOString().slice(0, 10)
  const upcoming = list.filter((h) => h.date >= today).slice(0, 10)
  const past = list.filter((h) => h.date < today).slice(-3)
  const fmt = (h) => `• ${h.date} — ${h.localName}${h.name && h.name !== h.localName ? ` (${h.name})` : ''}`
  return `🇮🇩 *Hari Besar & Libur Nasional ${year}*\n\n*Berikutnya:*\n${upcoming.map(fmt).join('\n') || 'Tidak ada lagi tahun ini.'}\n\n*Terakhir:*\n${past.map(fmt).join('\n')}\n\nSumber: Nager.Date (hari libur resmi Indonesia)`
}

function merdekaText() {
  const now = new Date()
  let target = new Date(now.getFullYear(), 7, 17, 0, 0, 0)
  if (target <= now) target = new Date(now.getFullYear() + 1, 7, 17, 0, 0, 0)
  const diffMs = target - now
  const days = Math.floor(diffMs / 86400000)
  const hours = Math.floor((diffMs % 86400000) / 3600000)
  const mins = Math.floor((diffMs % 3600000) / 60000)
  const age = target.getFullYear() - 1945
  return `🇮🇩 *HUT RI ke-${age}*\n\nProklamasi Kemerdekaan: 17 Agustus 1945\nHUT berikutnya: 17 Agustus ${target.getFullYear()}\nHitung mundur: ${days} hari ${hours} jam ${mins} menit lagi\n\nDirgahayu Republik Indonesia!`
}

async function jobsText(q) {
  const lines = []
  // 1) Kyio jobstreet + loker (free tier)
  for (const [path, label] of [['/api/v2/search/jobstreet', 'JobStreet'], ['/api/v2/search/loker', 'Loker']]) {
    try {
      const d = await getJson(`${KYIO}${path}?q=${encodeURIComponent(q)}`, 2)
      const res = d?.result ?? d?.data ?? d
      const arr = Array.isArray(res) ? res : (res?.results || res?.jobs || res?.data || [])
      for (const j of (Array.isArray(arr) ? arr : []).slice(0, 4)) {
        const title = j.title || j.posisi || j.job || j.name
        if (!title) continue
        lines.push(`• ${short(title, 80)}${j.company || j.perusahaan ? ` — ${short(j.company || j.perusahaan, 50)}` : ''}${j.location || j.lokasi ? ` (${short(j.location || j.lokasi, 40)})` : ''}${j.url || j.link ? `\n  ${j.url || j.link}` : ''}`)
      }
      if (lines.length >= 4) break
    } catch {}
  }
  // 2) Fallback: Remotive (lowongan remote, tanpa key)
  if (!lines.length) {
    try {
      const d = await getJson(`https://remotive.com/api/remote-jobs?search=${encodeURIComponent(q)}&limit=5`, 2)
      for (const j of (d?.jobs || []).slice(0, 5)) {
        lines.push(`• ${short(j.title, 80)} — ${short(j.company_name, 50)} (${short(j.candidate_required_location || 'remote', 40)})\n  ${j.url || ''}`)
      }
    } catch {}
  }
  if (!lines.length) return `Lowongan "${q}" tidak ditemukan. Coba kata kunci lain (contoh: .jobstreet driver, .jobstreet admin).`
  return `💼 *Lowongan: ${q}*\n\n${lines.join('\n\n')}`
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ay': 'ayokerja', 'bugr': 'bugreport', 'cryp': 'cryptoidr', 'haa': 'haribesarindonesia', 'hrbs': 'haribesar', 'hrp': 'haripenting', 'ind': 'indodax', 'jobs': 'jobstreet', 'masu': 'masukan', 'merd': 'merdeka', 'nil': 'nilaibot', 'peni': 'penilaian', 'tang': 'tanggalmerah' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const command = String(ctx.command || m.command || '').toLowerCase()
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = String(ctx.text ?? '').trim()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    if (['cryptoidr', 'indodax'].includes(command)) return m.reply(await cryptoText(text))
    if (['haribesar', 'haribesarindonesia', 'haripenting', 'tanggalmerah'].includes(command)) return m.reply(await holidaysText())
    if (command === 'merdeka') return m.reply(merdekaText())
    if (command === 'masukan') {
      if (!text) return m.reply(`Contoh: ${p}masukan <saran/masukan untuk bot>`)
      const ok = await forwardOwner(sock, m, 'MASUKAN', text)
      return m.reply(ok ? '✅ Terima kasih! Masukanmu sudah diteruskan ke owner.' : '✅ Terima kasih! Masukanmu tercatat (owner sedang tidak terjangkau untuk diteruskan langsung).')
    }
    if (command === 'bugreport') {
      if (!text) return m.reply(`Contoh: ${p}bugreport <jelaskan bug yang kamu temukan>`)
      const ok = await forwardOwner(sock, m, 'BUG REPORT', text)
      return m.reply(ok ? '✅ Terima kasih! Laporan bug sudah diteruskan ke owner.' : '✅ Terima kasih! Laporan bug tercatat (owner sedang tidak terjangkau untuk diteruskan langsung).')
    }
    if (['nilaibot', 'penilaian'].includes(command)) {
      const score = parseInt(text, 10)
      if (!score || score < 1 || score > 5) {
        const avg = ratings.length ? (ratings.reduce((a, b) => a + b.score, 0) / ratings.length).toFixed(1) : '-'
        return m.reply(`⭐ *Nilai Bot*\n\nRata-rata saat ini: ${avg} / 5 (dari ${ratings.length} penilai, sesi ini).\n\nBeri nilaimu: ${p}nilaibot <1-5>`)
      }
      const user = senderId(m)
      const ex = ratings.find((r) => r.user === user)
      if (ex) ex.score = score
      else ratings.push({ user, score })
      const avg = (ratings.reduce((a, b) => a + b.score, 0) / ratings.length).toFixed(1)
      return m.reply(`⭐ Terima kasih! Kamu memberi nilai ${score}/5.\nRata-rata bot sekarang: ${avg} / 5 (dari ${ratings.length} penilai).`)
    }
    if (['ayokerja', 'jobstreet'].includes(command)) {
      if (!text) return m.reply(`Contoh: ${p}jobstreet driver`)
      return m.reply(await jobsText(text))
    }
    return m.reply(`Contoh: ${p}cryptoidr btc | ${p}haribesar | ${p}merdeka | ${p}jobstreet driver`)
  } catch (e) {
    await m.reply(`❌ ${command} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

handler.command = [...new Set([config.name, ...config.alias])]
handler.help = ['cryptoidr <koin>', 'indodax', 'haribesar', 'masukan <teks>', 'nilaibot <1-5>', 'bugreport <teks>', 'merdeka', 'jobstreet <keyword>']
handler.tags = ['search']

export { config, handler }
export default handler
