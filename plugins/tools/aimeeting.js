// Migrated from plugins-foreign/rara-rewrite/rara-otherB-aimeeting.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-aimeeting.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-aimeeting.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aimeeting.js): Mode rapat grup: start <menit> [topik] membuka pencatatan, stop menutup dan meminta AI menyusun notulen rapi dari baris chat yang dicatat, status melihat rapat aktif.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Referensi mengandalkan hook pesan global untuk merekam chat (tidak tersedia bagi plugin asing); rewrite ini mencatat baris lewat sub-command "tambah" — perilaku notulennya sama, cara isi catatannya manual.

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
  name: 'aimeeting',
  alias: ['aimeeting', 'mtn'],
  category: 'smart',
  description: 'Notulen rapat otomatis dari catatan chat',
  usage: '.aimeeting <start|tambah|stop|status>'
}

function getMeeting(gid) {
  const s = store()
  if (!s.aimeeting) s.aimeeting = {}
  return s.aimeeting[gid] || null
}
function saveMeeting(gid, data) {
  const s = store()
  if (!s.aimeeting) s.aimeeting = {}
  if (data) s.aimeeting[gid] = data; else delete s.aimeeting[gid]
  saveDb()
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const gid = m.chat
  const help = '📝 *AI Meeting*\n\n'
    + p + 'aimeeting start <menit> [topik] — mulai rapat\n'
    + p + 'aimeeting tambah <baris chat> — catat baris\n'
    + p + 'aimeeting stop — tutup & buat notulen\n'
    + p + 'aimeeting status — lihat rapat aktif\n\nContoh: ' + p + 'aimeeting start 10 bahas anggaran'

  if (sub === 'start' || sub === 'mulai') {
    if (!ctx.isOwner && !ctx.isAdmin) return m.reply('❌ Khusus admin grup atau owner.')
    const dur = parseInt(args[1] || '10', 10)
    if (!dur || dur < 1 || dur > 60) return m.reply('❌ Format: ' + p + 'aimeeting start <durasi menit 1-60>\nContoh: ' + p + 'aimeeting start 10')
    saveMeeting(gid, { active: true, startTime: Date.now(), duration: dur, lines: [], startedBy: m.sender, topic: args.slice(2).join(' ') || 'Meeting' })
    return m.reply('📝 *AI Meeting aktif!*\n\nTopik: ' + (args.slice(2).join(' ') || 'Meeting') + '\nDurasi: ' + dur + ' menit\n\nCatat baris chat dengan ' + p + 'aimeeting tambah <teks>, lalu ' + p + 'aimeeting stop untuk notulen.')
  }
  if (sub === 'tambah' || sub === 'catat' || sub === 'add') {
    const mt = getMeeting(gid)
    if (!mt || !mt.active) return m.reply('❌ Tidak ada rapat aktif. Mulai dulu: ' + p + 'aimeeting start 10')
    const line = args.slice(1).join(' ').trim()
    if (!line) return m.reply('❌ Tulis barisnya: ' + p + 'aimeeting tambah Budi: setuju anggaran naik')
    mt.lines.push(((m.pushName || '').trim() || String(m.sender).split('@')[0]) + ': ' + line)
    saveMeeting(gid, mt)
    return m.reply('✅ Baris dicatat (' + mt.lines.length + ' baris).')
  }
  if (sub === 'stop' || sub === 'selesai') {
    const mt = getMeeting(gid)
    if (!mt || !mt.active) return m.reply('❌ Tidak ada rapat aktif.')
    if (mt.lines.length < 3) return m.reply('❌ Terlalu sedikit catatan untuk notulen (minimal 3 baris). Tambah dengan ' + p + 'aimeeting tambah <teks>.')
    await m.reply('📝 Menggenerate notulen dari ' + mt.lines.length + ' baris...')
    try {
      const prompt = 'Buat notulen rapat yang rapi dan terstruktur dari catatan chat berikut.\nTopik: ' + mt.topic
        + '\n\nFormat:\n1. Ringkasan singkat\n2. Poin pembahasan\n3. Keputusan\n4. Tindak lanjut (siapa - apa)\n\nCatatan:\n' + mt.lines.join('\n')
      const notes = await askAI(prompt)
      saveMeeting(gid, null)
      return m.reply('📝 *Notulen: ' + mt.topic + '*\n\n' + notes)
    } catch (e) {
      return m.reply('❌ Gagal membuat notulen: ' + String(e?.message || e).slice(0, 180))
    }
  }
  if (sub === 'status' || sub === 'cek' || sub === 'lihat' || sub === 'show') {
    const mt = getMeeting(gid)
    if (!mt || !mt.active) return m.reply('📝 Tidak ada rapat aktif.\n\n' + help)
    const mins = Math.max(0, Math.round((mt.duration * 60000 - (Date.now() - mt.startTime)) / 60000))
    return m.reply('📝 *Rapat aktif*\n\nTopik: ' + mt.topic + '\nSisa waktu: ~' + mins + ' menit\nBaris tercatat: ' + mt.lines.length)
  }
  return m.reply(help)
}

handler.command = ['aimeeting', 'mtn']
handler.help = ['aimeeting <start|tambah|stop|status>']
handler.tags = ['smart']
module.exports = handler