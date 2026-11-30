// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autoquote.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autoquote.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autoquote.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autoquote.js): Kirim satu quote motivasi acak (kategori: motivasi/semangat/sukses/sabar); on/off/kategori/status/now mengatur pengiriman otomatis tiap pagi.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Semua quote ditulis sendiri; pengiriman otomatis butuh penjadwal — "now" mengirim satu quote sekarang.

// Penyimpanan di global.db bot (lowdb, ditulis berkala oleh main.js); bila
// tidak ada (mis. smoke test), jatuh ke memori proses.
const MEM = (globalThis.__raraOtherB || (globalThis.__raraOtherB = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherB || typeof d.raraOtherB !== 'object') d.raraOtherB = {}
      return d.raraOtherB
    }
  } catch {}
  return MEM
}
function saveDb() {
  try {
    const p = global.db && global.db.write && global.db.write()
    if (p && typeof p.catch === 'function') p.catch(() => {})
  } catch {}
}

const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const todayWIB = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10)

const config = {
  name: 'autoquote',
  alias: ['autoquote', 'tqt'],
  category: 'smart',
  description: 'Quote motivasi harian',
  usage: '.autoquote <on|off|now|kategori>'
}

const QUOTES = {
  motivasi: ['Langkah kecil hari ini lebih berarti daripada rencana besar yang tak dimulai.', 'Tidak perlu cepat, yang penting terus bergerak.', 'Kamu tidak harus hebat untuk memulai, tapi harus memulai untuk jadi hebat.', 'Fokus pada proses, hasil akan mengikuti.', 'Satu halaman yang dibaca hari ini lebih baik dari buku yang tak pernah dibuka.'],
  semangat: ['Capek itu wajar, menyerah itu pilihan.', 'Badai pasti berlalu, yang bertahan akan melihat langit cerah.', 'Jangan bandingkan bab 1-mu dengan bab 20 orang lain.', 'Semangat itu seperti otot: makin dilatih makin kuat.', 'Hari ini berat, tapi kamu lebih kuat dari kemarin.'],
  sukses: ['Sukses adalah akumulasi dari kebiasaan kecil yang konsisten.', 'Orang sukses bukan yang tak pernah gagal, tapi yang bangkit sekali lagi.', 'Mimpi tanpa rencana hanya angan; rencana tanpa aksi hanya kertas.', 'Kerja keras mengalahkan bakat bila bakat malas berlatih.', 'Kesempatan datang pada yang siap, bukan yang menunggu.'],
  sabar: ['Sabar bukan diam, tapi tetap berusaha sambil menunggu waktu.', 'Semua yang besar butuh waktu untuk tumbuh.', 'Tenanglah, yang terburu-buru sering tersandung.', 'Kesabaran hari ini adalah kekuatan esok hari.', 'Tidak semua jawaban datang cepat; sebagian datang saat kita siap.']
}
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)] }

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const s = store()
  if (!s.autoquote) s.autoquote = {}
  const cfg = s.autoquote[m.chat] || (s.autoquote[m.chat] = { enabled: false, category: 'motivasi' })
  if (sub === 'on' || sub === 'enable') {
    if (!ctx.isOwner && !ctx.isAdmin) return m.reply('❌ Khusus admin grup atau owner.')
    cfg.enabled = true; saveDb()
    return m.reply('💬 Auto Quote AKTIF!\nKategori: ' + cfg.category + '\nQuote dikirim tiap pagi (bila penjadwal aktif). Kirim sekarang: ' + p + 'autoquote now')
  }
  if (sub === 'off' || sub === 'disable') {
    if (!ctx.isOwner && !ctx.isAdmin) return m.reply('❌ Khusus admin grup atau owner.')
    cfg.enabled = false; saveDb()
    return m.reply('💬 Auto Quote dimatikan.')
  }
  if (sub === 'kategori' || sub === 'category') {
    const cat = (args[1] || '').toLowerCase()
    if (!QUOTES[cat]) return m.reply('❌ Kategori: ' + Object.keys(QUOTES).join(', ') + '\nContoh: ' + p + 'autoquote kategori sukses')
    cfg.category = cat; saveDb()
    return m.reply('💬 Kategori quote diset: ' + cat)
  }
  if (sub === 'status' || sub === 'cek') {
    return m.reply('💬 *Auto Quote*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + '\nKategori: ' + cfg.category + '\nKategori tersedia: ' + Object.keys(QUOTES).join(', '))
  }
  if (sub === 'now' || sub === 'kirim' || !sub) {
    const cat = QUOTES[cfg.category] ? cfg.category : 'motivasi'
    const q = pick(QUOTES[cat])
    return m.reply('💬 *Quote ' + cat + '*\n\n"' + q + '"')
  }
  return m.reply('💬 *Auto Quote*\n\n' + p + 'autoquote now — kirim quote\n' + p + 'autoquote on/off — jadwal pagi\n' + p + 'autoquote kategori <nama>\n' + p + 'autoquote status')
}

handler.command = ['autoquote', 'tqt']
handler.help = ['.autoquote <on|off|now|kategori>']
handler.tags = ['smart']
module.exports = handler