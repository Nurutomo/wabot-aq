// Diadaptasi untuk wabot-aq dari HITOSHIMD-V4 (plugins/group/joinreq.js) — lisensi MIT
// Tanggal adaptasi: 2026-11-28
// Adaptasi: ditulis ulang ke kontrak target (handler + module.exports); akses grup
// lewat sock Baileys mentah (groupRequestParticipantsList/Update, tersedia di
// Baileys 7.0.0-rc14); guard admin/botAdmin memakai properti handler target
// (handler.group/admin/botAdmin) sehingga pemeriksaan manual sumber tidak dibawa.
'use strict'

const CHUNK = 20
const SHOW = 15
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const digits = (j) => String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '')
const normNum = (n) => { let d = String(n || '').replace(/\D/g, ''); if (d.startsWith('0')) d = '62' + d.slice(1); return d }
const phoneOf = (r) => digits(r.phone_number || r.pn || r.jid)
const via = (r) => {
  const v = String(r.request_method || '').toLowerCase()
  if (v.includes('invite')) return 'lewat link'
  if (v.includes('linked')) return 'lewat komunitas'
  if (v.includes('non_admin')) return 'ditambah member'
  return ''
}
const wib = (t) => {
  t = Number(t); if (!Number.isFinite(t) || t <= 0) return ''
  return new Date((t < 1e12 ? t * 1000 : t) + 7 * 3600e3).toISOString().replace('T', ' ').slice(0, 16) + ' WIB'
}

let handler = async (m, { conn, command, args, usedPrefix }) => {
  const _ALIASMAP = { 'li': 'listreq', 'tol': 'tolakreq' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = (conn && conn.sock) || conn
  if (!sock || typeof sock.groupRequestParticipantsList !== 'function') throw 'Fitur permintaan bergabung tidak tersedia di koneksi ini.'
  const cmd = String(command).toLowerCase()
  const p = usedPrefix || '.'

  let list
  try {
    list = await sock.groupRequestParticipantsList(m.chat)
    if (!Array.isArray(list)) list = []
    list = list.filter((r) => r && r.jid)
  } catch (e) {
    throw 'Gagal membaca permintaan. Pastikan fitur "Setujui anggota baru" aktif di grup ini.'
  }

  if (cmd === 'listreq') {
    if (!list.length) return m.reply('✅ Tidak ada permintaan bergabung yang menunggu.')
    const rows = list.slice(0, SHOW).map((r, i) => `${i + 1}. +${phoneOf(r)}${via(r) ? ` · ${via(r)}` : ''}${wib(r.request_time) ? `\n    ${wib(r.request_time)}` : ''}`).join('\n')
    return m.reply(`📥 *PERMINTAAN BERGABUNG* (${list.length})\n\n${rows}${list.length > SHOW ? `\n…dan ${list.length - SHOW} lainnya` : ''}\n\n${p}accreq all | <jumlah> | <nomor>\n${p}tolakreq all | <jumlah> | <nomor>`)
  }

  const action = cmd === 'accreq' ? 'approve' : 'reject'
  const label = action === 'approve' ? 'diterima' : 'ditolak'
  const arg = String(args[0] || '').toLowerCase()
  if (!arg) throw `Format: ${p}${cmd} all | <jumlah> | <nomor>\nContoh: ${p}${cmd} 5 (5 pertama) atau ${p}${cmd} 08123456789`
  if (!list.length) return m.reply('✅ Tidak ada permintaan bergabung yang menunggu.')

  let target
  if (arg === 'all' || arg === 'semua') target = list
  else if (/^\d{1,3}$/.test(arg)) target = list.slice(0, Math.max(1, parseInt(arg, 10)))
  else {
    const want = normNum(arg)
    target = list.filter((r) => phoneOf(r) === want || digits(r.jid) === want)
    if (!target.length) throw `Nomor ${want} tidak ada di daftar permintaan. Lihat *${p}listreq*.`
  }

  let ok = 0, fail = 0
  for (let i = 0; i < target.length; i += CHUNK) {
    const part = target.slice(i, i + CHUNK).map((r) => r.jid)
    try { await sock.groupRequestParticipantsUpdate(m.chat, part, action); ok += part.length } catch { fail += part.length }
    if (i + CHUNK < target.length) await sleep(1500)
  }
  return m.reply(`${action === 'approve' ? '✅' : '🚫'} ${ok} permintaan ${label}${fail ? `, ${fail} gagal` : ''}.`)
}
handler.help = ['listreq', 'accreq all|<jumlah>|<nomor>', 'tolakreq all|<jumlah>|<nomor>']
handler.tags = ['group']
handler.command = /^(listreq|accreq|tolakreq|li|tol)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler
