// Migrated from plugins-foreign/rara-rewrite/rara-otherA-emergency.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherA-emergency.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherA-emergency.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/smart/aiemergency.js): emergency watch grup —
// deteksi kata darurat di pesan lalu alert admin, plus daftar nomor darurat
// Indonesia. BATASAN JUJUR: deteksi live butuh hook `before` pada tiap pesan,
// dan loader plugin asing menolak hook global (hanya allowlist game). Jadi
// perintah ini ditulis ulang sebagai: konfigurasi (on/off, kata kunci, admin),
// daftar kontak darurat, dan status. Bila hook tersedia di masa depan, deteksi
// bisa diaktifkan — sampai saat itu mode on hanya menyimpan preferensi.
const COMMANDS = ['aiemergency', 'emergency']

const config = {
  name: 'aiemergency',
  alias: ['emergency', 'mrg', 'eme'],
  category: 'smart',
  description: 'Emergency watch grup — kontak darurat + konfigurasi kata kunci (deteksi live belum aktif)',
  usage: 'emergency on/off | emergency kontak | emergency keyword <tambah|hapus|list> | emergency status'
}

const DEFAULT_KEYWORDS = [
  'tolong', 'darurat', 'emergency', 'kecelakaan', 'kebakaran',
  'banjir', 'gempa', 'tabrakan', 'keracunan', 'pingsan',
  'tenggelam', 'jatuh', 'berdarah', 'kejahatan', 'maling',
  'pencurian', 'rampok', 'celaka', 'korban'
]
const KONTAK = {
  polisi: { nama: 'Polisi', nomor: '110', desc: 'Kejahatan, pencurian, kecelakaan' },
  pemadam: { nama: 'Pemadam Kebakaran', nomor: '113', desc: 'Kebakaran, rescue' },
  ambulans: { nama: 'Ambulans', nomor: '118', desc: 'Emergency medis' },
  sar: { nama: 'SAR/BASARNAS', nomor: '115', desc: 'Hilang, bencana alam' },
  pln: { nama: 'PLN', nomor: '123', desc: 'Gangguan listrik' },
  posko: { nama: 'Posko Bencana', nomor: '117', desc: 'Bencana alam' }
}
const store = new Map() // gid -> { enabled, keywords, admins, alertCount, lastAlert }
const isAdminLike = (m) => !!(m.isAdmin || m.isOwner || m.isROwner)

function getState(gid) {
  if (!store.has(gid)) store.set(gid, { enabled: false, keywords: [...DEFAULT_KEYWORDS], admins: [], alertCount: 0, lastAlert: 0 })
  return store.get(gid)
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const gid = m.chat
  const args = (ctx.args?.length ? ctx.args : String(ctx.text ?? '').split(/\s+/).filter(Boolean))
  const sub = String(args[0] || '').toLowerCase()
  const isGroup = !!m.isGroup || String(gid || '').endsWith('@g.us')
  if (!isGroup) {
    await m.reply('👥 Emergency watch hanya bisa dipakai di grup.')
    return
  }
  const st = getState(gid)
  if (sub === 'on' || sub === 'enable') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    st.enabled = true
    if (!st.admins.includes(m.sender)) st.admins.push(m.sender)
    await m.reply(
      `🚨 *EMERGENCY WATCH: AKTIF (preferensi tersimpan)*\n\n` +
      `⚠️ Deteksi live belum berjalan — loader plugin asing menolak hook pesan, jadi kata darurat belum bisa terdeteksi otomatis.\n` +
      `Yang aktif sekarang: daftar kontak darurat (${p}emergency kontak) dan konfigurasi kata kunci.\n` +
      `Admin penerima alert (bila hook tersedia): ${st.admins.length} orang.`
    )
    return
  }
  if (sub === 'off' || sub === 'disable') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    st.enabled = false
    await m.reply('🚨 *EMERGENCY WATCH: MATI*')
    return
  }
  if (sub === 'addadmin' || sub === 'admin') {
    if (!isAdminLike(m)) { await m.reply('❌ Khusus admin/owner.'); return }
    const target = (m.mentionedJid && m.mentionedJid[0]) || (args[1] ? args[1].replace(/[^0-9]/g, '') + '@s.whatsapp.net' : null)
    if (!target) { await m.reply(`Format: ${p}emergency addadmin @user`); return }
    if (!st.admins.includes(target)) st.admins.push(target)
    await m.reply(`✅ ${target.split('@')[0]} ditambahkan sebagai admin penerima alert darurat.`)
    return
  }
  if (sub === 'keyword' || sub === 'kata') {
    const act = String(args[1] || 'list').toLowerCase()
    const word = String(args[2] || '').toLowerCase()
    if (act === 'list' || !word) {
      await m.reply(`🔑 *KATA KUNCI DARURAT* (${st.keywords.length})\n\n${st.keywords.join(', ')}\n\nTambah: ${p}emergency keyword tambah <kata>\nHapus: ${p}emergency keyword hapus <kata>`)
      return
    }
    if (act === 'tambah' || act === 'add') {
      if (!st.keywords.includes(word)) st.keywords.push(word)
      await m.reply(`✅ Kata kunci "${word}" ditambahkan.`)
      return
    }
    if (act === 'hapus' || act === 'del') {
      st.keywords = st.keywords.filter((k) => k !== word)
      await m.reply(`🗑️ Kata kunci "${word}" dihapus.`)
      return
    }
    await m.reply(`Format: ${p}emergency keyword <tambah|hapus|list> [kata]`)
    return
  }
  if (sub === 'kontak' || sub === 'darurat' || sub === 'nomor') {
    const lines = ['🚨 *NOMOR DARURAT INDONESIA*', '']
    for (const k of Object.keys(KONTAK)) {
      const c = KONTAK[k]
      lines.push(`▪ ${c.nama}: *${c.nomor}* — ${c.desc}`)
    }
    lines.push('', '_Simpan nomor ini. Dalam keadaan darurat, hubungi langsung nomor di atas._')
    await m.reply(lines.join('\n'))
    return
  }
  // status (default)
  await m.reply(
    `🚨 *EMERGENCY WATCH — STATUS*\n\n` +
    `▪ Status: ${st.enabled ? '✅ AKTIF (preferensi)' : '❌ MATI'}\n` +
    `▪ Deteksi live: ❌ belum aktif (butuh hook pesan)\n` +
    `▪ Kata kunci: ${st.keywords.length} kata\n` +
    `▪ Admin alert: ${st.admins.length} orang\n` +
    `▪ Alert terkirim: ${st.alertCount}\n\n` +
    `Perintah: ${p}emergency on/off · ${p}emergency kontak · ${p}emergency keyword list`
  )
}

handler.command = [...COMMANDS, "eme", "mrg"]
handler.help = ['emergency kontak', 'emergency status', 'emergency on']
handler.tags = ['smart']

module.exports = handler