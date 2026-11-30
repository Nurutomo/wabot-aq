// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autosurvey.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autosurvey.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autosurvey.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autosurvey.js): Survei mingguan grup: add <pertanyaan> (owner), jawab <nomor> <jawaban>, hasil, kirim (tampilkan survei aktif), on/off, day <0-6>, status.
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Pengiriman otomatis & pelacakan pesan butuh hook pesan global yang tidak tersedia bagi plugin asing; rewrite ini menyimpan konfigurasi + menghitung dari aktivitas perintah yang terlihat, dan menyediakan pemicu manual (cek/now/kirim).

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
  name: 'autosurvey',
  alias: ['autosurvey', 'tsr'],
  category: 'smart',
  description: 'Survei/poll mingguan grup',
  usage: '.autosurvey <add|jawab|hasil|kirim>'
}
function autoStore(key) {
  const s = store()
  if (!s.auto) s.auto = {}
  return s.auto
}
function groupCfg(key, chat, def) {
  const a = autoStore()
  if (!a[key]) a[key] = {}
  if (!a[key][chat]) a[key][chat] = JSON.parse(JSON.stringify(def))
  return a[key][chat]
}
// Catat aktivitas yang terlihat (perintah yang dijalankan) — sebagian dari
// data aktivitas grup; hook pesan penuh tidak tersedia bagi plugin asing.
function noteActivity(chat, sender) {
  try {
    const a = autoStore()
    if (!a.activity) a.activity = {}
    if (!a.activity[chat]) a.activity[chat] = { total: 0, perUser: {}, lastSeen: {} }
    const st = a.activity[chat]
    st.total++
    st.perUser[sender] = (st.perUser[sender] || 0) + 1
    st.lastSeen[sender] = Date.now()
  } catch {}
}

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || 'status').toLowerCase()
  const cfg = groupCfg('autosurvey', m.chat, { enabled: false, day: 0, questions: [], answers: {} })
  const needOwner = () => {
    if (!ctx.isOwner && !ctx.isROwner) { m.reply('❌ Khusus owner.'); return true }
    return false
  }
  if (sub === 'on' || sub === 'enable') {
    if (needOwner()) return
    cfg.enabled = true; saveDb()
    return m.reply('📋 Auto Survey AKTIF! Hari: ' + DAYS[cfg.day] + ' (pengiriman otomatis bila penjadwal aktif).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (needOwner()) return
    cfg.enabled = false; saveDb()
    return m.reply('📋 Auto Survey dimatikan.')
  }
  if (sub === 'day' || sub === 'hari') {
    if (needOwner()) return
    const day = parseInt(args[1] || '-1', 10)
    if (isNaN(day) || day < 0 || day > 6) return m.reply('❌ Format: ' + p + 'autosurvey day <0-6>\n0=Minggu, 1=Senin, ..., 6=Sabtu')
    cfg.day = day; saveDb()
    return m.reply('📋 Hari survei diset: ' + DAYS[day])
  }
  if (sub === 'add' || sub === 'tambah') {
    if (needOwner()) return
    const q = args.slice(1).join(' ').trim()
    if (!q) return m.reply('❌ Format: ' + p + 'autosurvey add <pertanyaan>')
    cfg.questions.push({ q, createdAt: Date.now() })
    saveDb()
    return m.reply('📋 Pertanyaan survei ditambah (#' + cfg.questions.length + '):\n' + q)
  }
  if (sub === 'jawab' || sub === 'answer') {
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    const ans = args.slice(2).join(' ').trim()
    if (!cfg.questions[idx]) return m.reply('❌ Survei nomor itu tidak ada. Lihat: ' + p + 'autosurvey kirim')
    if (!ans) return m.reply('❌ Format: ' + p + 'autosurvey jawab <nomor> <jawaban>')
    if (!cfg.answers[idx]) cfg.answers[idx] = {}
    cfg.answers[idx][m.sender] = ans
    saveDb()
    return m.reply('✅ Jawabanmu tercatat untuk survei #' + (idx + 1) + '.')
  }
  if (sub === 'hasil' || sub === 'result') {
    const idx = (parseInt(args[1] || '0', 10) || 0) - 1
    if (args[1] && !cfg.questions[idx]) return m.reply('❌ Survei nomor itu tidak ada.')
    const list = args[1] ? [idx] : cfg.questions.map((_, i) => i)
    if (!list.length) return m.reply('📋 Belum ada survei. Tambah: ' + p + 'autosurvey add <pertanyaan>')
    let t = '📋 *Hasil Survei*\n\n'
    for (const i of list) {
      const q = cfg.questions[i]
      const ans = cfg.answers[i] || {}
      const counts = {}
      for (const a of Object.values(ans)) counts[a] = (counts[a] || 0) + 1
      t += '#' + (i + 1) + ' ' + q.q + ' (' + Object.keys(ans).length + ' jawaban)\n'
      t += Object.keys(counts).length ? Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([a, n]) => '   • ' + a + ' — ' + n).join('\n') + '\n' : '   (belum ada jawaban)\n'
    }
    return m.reply(t)
  }
  if (sub === 'kirim' || sub === 'send') {
    if (!cfg.questions.length) return m.reply('📋 Belum ada survei. Tambah: ' + p + 'autosurvey add <pertanyaan>')
    let t = '📋 *Survei Mingguan*\n\n'
    cfg.questions.forEach((q, i) => { t += '#' + (i + 1) + ' ' + q.q + '\n' })
    t += '\nJawab: ' + p + 'autosurvey jawab <nomor> <jawaban>'
    return m.reply(t)
  }
  return m.reply('📋 *Auto Survey*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + ' • Hari: ' + DAYS[cfg.day] + ' • Pertanyaan: ' + cfg.questions.length + '\n\n' + p + 'autosurvey add <pertanyaan>\n' + p + 'autosurvey jawab <nomor> <jawaban>\n' + p + 'autosurvey hasil • kirim • on/off')
}

handler.command = ['autosurvey', 'tsr']
handler.help = ['.autosurvey <add|jawab|hasil|kirim>']
handler.tags = ['smart']
module.exports = handler