// Migrated from plugins-foreign/rara-rewrite/rara-otherB-autoholiday.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherB-autoholiday.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherB-autoholiday.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/autoholiday.js): Ucapan hari besar otomatis: on/off, list hari besar (tanggal tetap), hariini/cek (apakah hari ini hari besar), test (kirim ucapan contoh).
// Implementasi ditulis dari nol untuk kontrak wabot-aq ({config, handler} +
// export default handler; handler.command array string; help tanpa prefix).
// Tabel tanggal memakai hari besar bertanggal tetap yang benar (17 Agustus, 1 Juni, dsb.); sumber memakai beberapa tanggal yang salah — tidak diikuti.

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
  name: 'autoholiday',
  alias: ['autoholiday', 'thld'],
  category: 'smart',
  description: 'Ucapan otomatis hari besar nasional',
  usage: '.autoholiday <on|off|list|hariini>'
}

const HOLIDAYS = [
  { date: '01-01', name: 'Tahun Baru', greet: 'Selamat Tahun Baru! Semoga tahun ini membawa keberkahan dan kebahagiaan untuk kita semua.' },
  { date: '03-08', name: 'Hari Perempuan Internasional', greet: 'Selamat Hari Perempuan Internasional untuk semua perempuan hebat!' },
  { date: '05-01', name: 'Hari Buruh Internasional', greet: 'Selamat Hari Buruh! Hormat untuk semua pekerja.' },
  { date: '05-02', name: 'Hari Pendidikan Nasional', greet: 'Selamat Hari Pendidikan Nasional! Pendidikan adalah kunci masa depan.' },
  { date: '05-20', name: 'Hari Kebangkitan Nasional', greet: 'Selamat Hari Kebangkitan Nasional! Mari bangkit bersama.' },
  { date: '06-01', name: 'Hari Lahir Pancasila', greet: 'Selamat Hari Lahir Pancasila. Mari jaga nilai-nilai Pancasila.' },
  { date: '08-17', name: 'Hari Kemerdekaan RI', greet: 'Dirgahayu Republik Indonesia! Merdeka!' },
  { date: '10-01', name: 'Hari Kesaktian Pancasila', greet: 'Selamat Hari Kesaktian Pancasila.' },
  { date: '10-02', name: 'Hari Batik Nasional', greet: 'Selamat Hari Batik Nasional! Bangga pakai batik.' },
  { date: '10-28', name: 'Hari Sumpah Pemuda', greet: 'Selamat Hari Sumpah Pemuda! Satu nusa, satu bangsa, satu bahasa.' },
  { date: '11-10', name: 'Hari Pahlawan', greet: 'Selamat Hari Pahlawan. Mengenang jasa para pahlawan.' },
  { date: '12-22', name: 'Hari Ibu', greet: 'Selamat Hari Ibu! Terima kasih untuk semua ibu.' },
  { date: '12-25', name: 'Hari Raya Natal', greet: 'Selamat Hari Raya Natal! Damai dan bahagia untuk semua.' }
]
function todayMD() {
  const n = new Date(Date.now() + 7 * 3600 * 1000)
  return String(n.getUTCMonth() + 1).padStart(2, '0') + '-' + String(n.getUTCDate()).padStart(2, '0')
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || '.'
  const args = esc(ctx.text ?? '').split(/\s+/).filter(Boolean)
  const sub = (args[0] || '').toLowerCase()
  const s = store()
  if (!s.autoholiday) s.autoholiday = {}
  const cfg = s.autoholiday[m.chat] || (s.autoholiday[m.chat] = { enabled: false })
  if (sub === 'on' || sub === 'enable') {
    if (!ctx.isOwner && !ctx.isAdmin) return m.reply('❌ Khusus admin grup atau owner.')
    cfg.enabled = true; saveDb()
    return m.reply('🎉 Auto Holiday AKTIF!\nBot mengucapkan hari besar nasional otomatis (bila penjadwal aktif).')
  }
  if (sub === 'off' || sub === 'disable') {
    if (!ctx.isOwner && !ctx.isAdmin) return m.reply('❌ Khusus admin grup atau owner.')
    cfg.enabled = false; saveDb()
    return m.reply('🎉 Auto Holiday dimatikan.')
  }
  if (sub === 'list') {
    let t = '🎉 *Hari Besar (tanggal tetap)*\n\n'
    HOLIDAYS.forEach((h) => { t += h.date + ' — ' + h.name + '\n' })
    t += '\nHari besar berbasis Hijriah/Imlek tidak masuk daftar tanggal tetap.'
    return m.reply(t)
  }
  if (sub === 'hariini' || sub === 'today' || sub === 'cek') {
    const h = HOLIDAYS.find((x) => x.date === todayMD())
    if (!h) return m.reply('🎉 Hari ini (' + todayMD() + ') bukan hari besar dalam daftar tanggal tetap.')
    return m.reply('🎉 *Hari ini: ' + h.name + '*\n\n' + h.greet)
  }
  if (sub === 'test') {
    const h = HOLIDAYS[Math.floor(Math.random() * HOLIDAYS.length)]
    return m.reply('🎉 *Contoh ucapan — ' + h.name + '*\n\n' + h.greet)
  }
  return m.reply('🎉 *Auto Holiday*\n\nStatus: ' + (cfg.enabled ? 'AKTIF' : 'MATI') + '\n\n' + p + 'autoholiday on/off\n' + p + 'autoholiday list\n' + p + 'autoholiday hariini\n' + p + 'autoholiday test')
}

handler.command = ['autoholiday', 'thld']
handler.help = ['.autoholiday <on|off|list|hariini>']
handler.tags = ['smart']
module.exports = handler