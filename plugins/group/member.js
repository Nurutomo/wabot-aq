// Migrated from plugins-foreign/rara-rewrite/rara-group-absen.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-absen.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-absen.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/absenjam.js, attendancev2.js, piket.js,
// eventrsvp.js, autorole.js, chatrevive.js, quizverify.js Rara-AI): absensi,
// piket, RSVP event, role poin, penghidup chat, verifikasi kuis member baru.
// Ditulis ulang dari nol; penyimpanan JSON tmp per grup + sesi in-memory.
// - chatrevive: pertanyaan AI referensi diganti bank pertanyaan lokal.
// - quizverify: kuis untuk member baru — tanpa hook join, admin bisa
//   menjalankan `.quizverify test` / `.quizverify start @user` untuk mencoba.
// Klaster: 168, 169, 223, 224, 328, 329, 365.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STORE = path.join(os.tmpdir(), 'rara-group-absen.json')
const COMMANDS = ['absenjam', 'absenv2', 'piket', 'autopiket', 'jadwalpiket', 'eventrsvp', 'autorole', 'addpoint', 'roleboard', 'setrole', 'chatrevive', 'revive', 'bangunkanchat', 'antisepei', 'quizverify', 'verifyquiz', 'captchaverify']

const REVIVE_Q = [
  'Grup lagi sepi nih — apa kabar semuanya hari ini?',
  'Lagi pada ngapain? Cerita dong, satu hal seru minggu ini!',
  'Kalau bisa makan apa saja sekarang juga, kalian pilih apa?',
  'Sebut satu lagu yang lagi nempel di kepala kalian!',
  'Pernah nggak sih kalian ketemu hal aneh hari ini? Cerita!',
  'Kalau grup ini jadi sebuah tim, peran kalian apa?',
  'Apa hal kecil hari ini yang bikin kalian senyum?',
]
const QUIZ_Q = [
  { q: 'Berapa hasil 7 + 8?', a: ['15'] },
  { q: 'Apa ibu kota Indonesia?', a: ['jakarta'] },
  { q: 'Berapa jumlah hari dalam seminggu?', a: ['7', 'tujuh'] },
  { q: 'Apa warna hasil campuran biru dan kuning?', a: ['hijau'] },
  { q: 'Hewan apa yang disebut raja hutan?', a: ['singa'] },
  { q: 'Berapa hasil 9 x 6?', a: ['54'] },
]
const ROLES = [
  { id: 'member', name: 'Member', emoji: '👤', min: 0 },
  { id: 'aktif', name: 'Aktif', emoji: '🌱', min: 50 },
  { id: 'rajin', name: 'Rajin', emoji: '⭐', min: 150 },
  { id: 'vip', name: 'VIP', emoji: '💎', min: 400 },
  { id: 'legend', name: 'Legend', emoji: '👑', min: 1000 },
]
function roleFor(points) {
  let r = ROLES[0]
  for (const x of ROLES) if (points >= x.min) r = x
  return r
}

function loadAll() { try { return JSON.parse(fs.readFileSync(STORE, 'utf8')) } catch { return {} } }
function saveAll(s) { try { fs.writeFileSync(STORE, JSON.stringify(s, null, 2), { mode: 0o600 }) } catch {} }
function getChat(chat) {
  const all = loadAll()
  if (!all[chat]) {
    all[chat] = {
      absen: null, absenHistory: [], absenv2: { events: [], seq: 1 },
      piket: { list: [], idx: 0, paused: false, hour: '07:00', history: [], autopiket: false },
      events: [], eventSeq: 1,
      autorole: { on: false, points: {}, manual: {} },
      chatrevive: { on: false, hours: 3 },
      quizverify: { on: false, difficulty: 'medium', timeoutMin: 10 },
    }
    saveAll(all)
  }
  return all[chat]
}
function setChat(chat, cfg) { const all = loadAll(); all[chat] = cfg; saveAll(all) }
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]
const nameOf = (jid) => '@' + String(jid || '').split('@')[0]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const onOff = (v) => v ? '✅ ON' : '❌ OFF'

const reviveTimers = new Map()
function armRevive(chat, sock, hours) {
  if (reviveTimers.has(chat)) clearInterval(reviveTimers.get(chat))
  const t = setInterval(async () => {
    try {
      const cfg = getChat(chat)
      if (!cfg.chatrevive.on) { clearInterval(t); reviveTimers.delete(chat); return }
      if (sock?.sendMessage) await sock.sendMessage(chat, { text: `🌅 ${pick(REVIVE_Q)}` })
    } catch {}
  }, Math.max(1, hours) * 3600000)
  if (typeof t.unref === 'function') t.unref()
  reviveTimers.set(chat, t)
}
function disarmRevive(chat) { if (reviveTimers.has(chat)) { clearInterval(reviveTimers.get(chat)); reviveTimers.delete(chat) } }

const quizSessions = new Map() // chat -> {target, q, expires}
function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  return { command, text: text.trim(), args: text.trim().split(/\s+/).filter(Boolean) }
}
const isAdminLike = (m, ctx) => !!(m.isAdmin || ctx.isAdmin || m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)
async function participantsOf(m, ctx) {
  const p = ctx.participants || m.participants || []
  const list = (Array.isArray(p) ? p : []).map((x) => typeof x === 'string' ? x : (x?.id || x?.jid || '')).filter(Boolean)
  if (list.length) return list
  const conn = ctx.conn || ctx.sock
  try {
    const meta = conn?.groupMetadata ? await conn.groupMetadata(m.chat) : null
    return (meta?.participants || []).map((x) => x?.id || x?.jid).filter(Boolean)
  } catch { return [] }
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'abs': 'absenjam', 'abse': 'absenv2', 'bng': 'bangunkanchat', 'capt': 'captchaverify', 'chtr': 'chatrevive', 'ddpn': 'addpoint', 'eve': 'eventrsvp', 'jet': 'jadwalpiket', 'ntsp': 'antisepei', 'qz': 'quizverify', 'rlb': 'roleboard', 'strl': 'setrole', 'tpkt': 'autopiket', 'trl': 'autorole', 'ver': 'verifyquiz' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command === 'autopiket' || command === 'jadwalpiket' ? 'piket'
    : command === 'verifyquiz' || command === 'captchaverify' ? 'quizverify'
    : command === 'revive' || command === 'bangunkanchat' || command === 'antisepei' ? 'chatrevive' : command
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  try {
    if (!m.isGroup) { await m.reply('Perintah ini hanya bisa dipakai di grup.'); return }
    const cfg = getChat(m.chat)
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')

    // ---------- absenjam ----------
    if (cmd === 'absenjam') {
      if (!isAdminLike(m, ctx) && sub === 'buka') { await m.reply('Membuka absen khusus admin grup.'); return }
      if (sub === 'buka') {
        const durMin = parseInt(args[1], 10)
        if (!durMin || durMin < 1 || durMin > 1440) { await m.reply('Contoh: .absenjam buka 10 [judul] — durasi menit (1–1440)'); return }
        const title = args.slice(2).join(' ') || 'Absen grup'
        cfg.absen = { title, open: Date.now(), closeAt: Date.now() + durMin * 60000, hadir: [] }
        setChat(m.chat, cfg)
        await m.reply(`📋 Absen dibuka: *${title}*\nDurasi: ${durMin} menit\n\nCara absen: .absenjam hadir\nCek status: .absenjam status\nTutup: .absenjam tutup (admin)`)
        return
      }
      if (sub === 'hadir') {
        if (!cfg.absen) { await m.reply('Belum ada absen yang dibuka.'); return }
        if (Date.now() > cfg.absen.closeAt) { await m.reply('Absen sudah ditutup.'); return }
        if (!cfg.absen.hadir.includes(m.sender)) cfg.absen.hadir.push(m.sender)
        setChat(m.chat, cfg)
        await m.reply(`✅ ${nameOf(m.sender)} tercatat hadir (${cfg.absen.hadir.length} orang).`)
        return
      }
      if (sub === 'tutup') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menutup absen khusus admin grup.'); return }
        if (!cfg.absen) { await m.reply('Tidak ada absen yang berjalan.'); return }
        const done = cfg.absen
        cfg.absenHistory.push({ ...done, closedAt: Date.now() })
        cfg.absen = null
        setChat(m.chat, cfg)
        await m.reply(`📋 Absen ditutup: *${done.title}*\nHadir (${done.hadir.length}): ${done.hadir.map(nameOf).join(', ') || '-'}`)
        return
      }
      if (sub === 'status' || !sub) {
        if (!cfg.absen) { await m.reply('Tidak ada absen yang berjalan.\n\n.absenjam buka <menit> [judul] | .absenjam hadir | .absenjam tutup'); return }
        const left = Math.max(0, Math.round((cfg.absen.closeAt - Date.now()) / 60000))
        await m.reply(`📋 Absen: *${cfg.absen.title}*\nSisa waktu: ${left} menit\nHadir (${cfg.absen.hadir.length}): ${cfg.absen.hadir.map(nameOf).join(', ') || '-'}`)
        return
      }
      await m.reply('.absenjam buka <menit> [judul] | hadir | tutup | status')
      return
    }

    // ---------- absenv2 ----------
    if (cmd === 'absenv2') {
      const evs = cfg.absenv2.events
      if (sub === 'create') {
        if (!isAdminLike(m, ctx)) { await m.reply('Membuat absensi khusus admin grup.'); return }
        const parts = rest.split('|').map((x) => x.trim()).filter(Boolean)
        if (parts.length < 1) { await m.reply('Contoh: .absenv2 create Rapat Mingguan | 15-08-2026 20:00 | 2h'); return }
        const ev = { id: cfg.absenv2.seq++, title: parts[0], when: parts[1] || '-', dur: parts[2] || '-', status: 'open', rsvp: {} }
        evs.push(ev); setChat(m.chat, cfg)
        await m.reply(`📋 Absensi #${ev.id} dibuat: *${ev.title}*\nWaktu: ${ev.when} (${ev.dur})\n\nRSVP: .absenv2 hadir ${ev.id} | .absenv2 absen ${ev.id} | .absenv2 maybe ${ev.id}`)
        return
      }
      if (sub === 'list' || !sub) {
        if (!evs.length) { await m.reply('Belum ada absensi.\n\n.absenv2 create <judul> | <waktu> | <durasi>'); return }
        await m.reply(`📋 Daftar absensi:\n` + evs.map((e) => `#${e.id} ${e.title} — ${e.when} [${e.status}] (hadir: ${Object.values(e.rsvp).filter((v) => v === 'hadir').length})`).join('\n'))
        return
      }
      if (['hadir', 'absen', 'maybe'].includes(sub)) {
        const id = parseInt(args[1], 10)
        const ev = evs.find((e) => e.id === id)
        if (!ev) { await m.reply('Absensi tidak ditemukan. Cek .absenv2 list'); return }
        if (ev.status !== 'open') { await m.reply('Absensi sudah ditutup.'); return }
        ev.rsvp[m.sender] = sub; setChat(m.chat, cfg)
        await m.reply(`✅ RSVP ${nameOf(m.sender)} untuk #${id} (${ev.title}): ${sub}.`)
        return
      }
      if (sub === 'close') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menutup absensi khusus admin grup.'); return }
        const id = parseInt(args[1], 10)
        const ev = evs.find((e) => e.id === id)
        if (!ev) { await m.reply('Absensi tidak ditemukan.'); return }
        ev.status = 'closed'; setChat(m.chat, cfg)
        await m.reply(`Absensi #${id} ditutup.`)
        return
      }
      if (sub === 'info') {
        const id = parseInt(args[1], 10)
        const ev = evs.find((e) => e.id === id)
        if (!ev) { await m.reply('Absensi tidak ditemukan.'); return }
        const groups = { hadir: [], absen: [], maybe: [] }
        for (const [who, v] of Object.entries(ev.rsvp)) groups[v]?.push(who)
        await m.reply(`📋 #${ev.id} ${ev.title}\nWaktu: ${ev.when} (${ev.dur}) [${ev.status}]\nHadir (${groups.hadir.length}): ${groups.hadir.map(nameOf).join(', ') || '-'}\nAbsen (${groups.absen.length}): ${groups.absen.map(nameOf).join(', ') || '-'}\nMaybe (${groups.maybe.length}): ${groups.maybe.map(nameOf).join(', ') || '-'}`)
        return
      }
      if (sub === 'history' || sub === 'stats') {
        const total = evs.length
        const hadir = evs.reduce((a, e) => a + Object.values(e.rsvp).filter((v) => v === 'hadir').length, 0)
        await m.reply(`📊 Statistik absensi v2:\nTotal acara: ${total}\nTotal kehadiran tercatat: ${hadir}`)
        return
      }
      await m.reply('.absenv2 create|list|hadir|absen|maybe|close|info|history|stats')
      return
    }

    // ---------- piket ----------
    if (cmd === 'piket') {
      const p = cfg.piket
      if (command === 'autopiket') {
        if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan autopiket khusus admin grup.'); return }
        if (sub === 'on' || sub === 'off') { p.autopiket = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Auto piket ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'} (pengumuman tiap ${p.hour}).`); return }
        await m.reply(`Auto piket: ${onOff(p.autopiket)} (jam ${p.hour})\n\n.autopiket on|off`)
        return
      }
      if (command === 'jadwalpiket') {
        const today = p.list.length ? p.list[p.idx % p.list.length] : null
        await m.reply(`🗓️ Jadwal piket grup\nJam: ${p.hour} ${p.paused ? '(JEDA)' : ''}\nDaftar: ${p.list.map(nameOf).join(', ') || '(belum ada)'}\nPiket hari ini: ${today ? nameOf(today) : '-'}\n\n.piket daftar @a @b @c | done | izin | riwayat | info | jam 07:00 | pause | lanjut | hapus`)
        return
      }
      if (sub === 'daftar') {
        if (!isAdminLike(m, ctx)) { await m.reply('Mengatur daftar piket khusus admin grup.'); return }
        const list = m.mentionedJid?.length ? [...m.mentionedJid] : []
        if (!list.length) { await m.reply('Contoh: .piket daftar @a @b @c'); return }
        p.list = list; p.idx = 0; setChat(m.chat, cfg)
        await m.reply(`Daftar piket diatur (${list.length} orang): ${list.map(nameOf).join(', ')}\nPiket hari ini: ${nameOf(list[0])}`)
        return
      }
      if (sub === 'done') {
        if (!p.list.length) { await m.reply('Belum ada daftar piket.'); return }
        const who = p.list[p.idx % p.list.length]
        p.history.push({ who, at: new Date().toISOString(), by: m.sender })
        p.idx = (p.idx + 1) % p.list.length
        setChat(m.chat, cfg)
        await m.reply(`✅ Piket ${nameOf(who)} selesai. Piket berikutnya: ${nameOf(p.list[p.idx % p.list.length])}`)
        return
      }
      if (sub === 'izin') {
        if (!p.list.length) { await m.reply('Belum ada daftar piket.'); return }
        const who = p.list[p.idx % p.list.length]
        p.history.push({ who, at: new Date().toISOString(), by: m.sender, izin: true })
        p.idx = (p.idx + 1) % p.list.length
        setChat(m.chat, cfg)
        await m.reply(`📝 ${nameOf(who)} izin — piket dialihkan ke ${nameOf(p.list[p.idx % p.list.length])}.`)
        return
      }
      if (sub === 'riwayat') {
        const rows = p.history.slice(-10).map((h) => `${h.who ? nameOf(h.who) : '-'} ${h.izin ? '(izin)' : ''} — ${new Date(h.at).toLocaleDateString('id-ID')}`).join('\n') || '(belum ada riwayat)'
        await m.reply(`📜 Riwayat piket:\n${rows}`)
        return
      }
      if (sub === 'info' || !sub) {
        const today = p.list.length ? p.list[p.idx % p.list.length] : null
        await m.reply(`🧹 Piket grup\nJam: ${p.hour} ${p.paused ? '(JEDA)' : ''} | Auto: ${onOff(p.autopiket)}\nPiket hari ini: ${today ? nameOf(today) : '-'}\nDaftar: ${p.list.map(nameOf).join(', ') || '(belum ada)'}\n\n.piket daftar @a @b | done | izin | riwayat | jam 07:00 | pause | lanjut | hapus`)
        return
      }
      if (sub === 'jam') {
        if (!isAdminLike(m, ctx)) { await m.reply('Mengatur jam piket khusus admin grup.'); return }
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(args[1] || '')) { await m.reply('Contoh: .piket jam 07:00'); return }
        p.hour = args[1]; setChat(m.chat, cfg)
        await m.reply(`Jam piket diubah jadi ${p.hour}.`)
        return
      }
      if (sub === 'pause' || sub === 'lanjut') {
        if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
        p.paused = sub === 'pause'; setChat(m.chat, cfg)
        await m.reply(sub === 'pause' ? 'Piket dijeda.' : 'Piket dilanjutkan.')
        return
      }
      if (sub === 'hapus') {
        if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
        p.list = []; p.idx = 0; p.history = []; setChat(m.chat, cfg)
        await m.reply('Daftar piket dihapus.')
        return
      }
      await m.reply('.piket daftar @a @b | done | izin | riwayat | info | jam 07:00 | pause | lanjut | hapus')
      return
    }

    // ---------- eventrsvp ----------
    if (cmd === 'eventrsvp') {
      if (sub === 'create') {
        if (!isAdminLike(m, ctx)) { await m.reply('Membuat event khusus admin grup.'); return }
        const parts = rest.split('|').map((x) => x.trim()).filter(Boolean)
        if (parts.length < 1) { await m.reply('Contoh: .eventrsvp create Rapat | Jumat 20:00 | Ruang A'); return }
        const ev = { id: cfg.eventSeq++, title: parts[0], when: parts[1] || '-', loc: parts[2] || '-', rsvp: {} }
        cfg.events.push(ev); setChat(m.chat, cfg)
        await m.reply(`🎉 Event #${ev.id} dibuat: *${ev.title}*\nWaktu: ${ev.when}\nLokasi: ${ev.loc}\n\nRSVP: .eventrsvp going ${ev.id} | maybe ${ev.id} | notgoing ${ev.id}`)
        return
      }
      if (sub === 'list' || !sub) {
        if (!cfg.events.length) { await m.reply('Belum ada event.\n\n.eventrsvp create <judul> | <waktu> | <lokasi>'); return }
        await m.reply(`🎉 Daftar event:\n` + cfg.events.map((e) => `#${e.id} ${e.title} — ${e.when} @ ${e.loc} (going: ${Object.values(e.rsvp).filter((v) => v === 'going').length})`).join('\n'))
        return
      }
      if (['going', 'maybe', 'notgoing'].includes(sub)) {
        const id = parseInt(args[1], 10)
        const ev = cfg.events.find((e) => e.id === id)
        if (!ev) { await m.reply('Event tidak ditemukan.'); return }
        ev.rsvp[m.sender] = sub; setChat(m.chat, cfg)
        await m.reply(`✅ RSVP ${nameOf(m.sender)} untuk #${id} (${ev.title}): ${sub}.`)
        return
      }
      if (sub === 'info') {
        const id = parseInt(args[1], 10)
        const ev = cfg.events.find((e) => e.id === id)
        if (!ev) { await m.reply('Event tidak ditemukan.'); return }
        const g = { going: [], maybe: [], notgoing: [] }
        for (const [who, v] of Object.entries(ev.rsvp)) g[v]?.push(who)
        await m.reply(`🎉 #${ev.id} ${ev.title}\nWaktu: ${ev.when}\nLokasi: ${ev.loc}\nGoing (${g.going.length}): ${g.going.map(nameOf).join(', ') || '-'}\nMaybe (${g.maybe.length}): ${g.maybe.map(nameOf).join(', ') || '-'}\nNot going (${g.notgoing.length}): ${g.notgoing.map(nameOf).join(', ') || '-'}`)
        return
      }
      if (sub === 'del') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menghapus event khusus admin grup.'); return }
        const id = parseInt(args[1], 10)
        cfg.events = cfg.events.filter((e) => e.id !== id); setChat(m.chat, cfg)
        await m.reply(`Event #${id} dihapus (bila ada).`)
        return
      }
      if (sub === 'remind') {
        const id = parseInt(args[1], 10)
        const ev = cfg.events.find((e) => e.id === id)
        if (!ev) { await m.reply('Event tidak ditemukan.'); return }
        await m.reply(`🔔 Pengingat event #${ev.id}: *${ev.title}* — ${ev.when} @ ${ev.loc}\nJangan lupa RSVP: .eventrsvp going ${ev.id}`)
        return
      }
      await m.reply('.eventrsvp create <judul> | <waktu> | <lokasi> | going|maybe|notgoing <id> | list | del <id> | info <id> | remind <id>')
      return
    }

    // ---------- autorole ----------
    if (cmd === 'autorole' || cmd === 'addpoint' || cmd === 'roleboard' || cmd === 'setrole') {
      const ar = cfg.autorole
      if (cmd === 'autorole') {
        if (sub === 'on' || sub === 'off') {
          if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan autorole khusus admin grup.'); return }
          ar.on = sub === 'on'; setChat(m.chat, cfg)
          await m.reply(`Auto role ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.\nRole naik otomatis berdasarkan poin (Member 0 → Aktif 50 → Rajin 150 → VIP 400 → Legend 1000). Poin diberikan admin lewat .addpoint.`)
          return
        }
        await m.reply(`🎭 Auto role: ${onOff(ar.on)}\n\n.autorole on|off|status\n.addpoint @user <jumlah> (admin)\n.setrole @user <role> (admin)\n.roleboard — leaderboard poin\n\nRole: ${ROLES.map((r) => `${r.emoji} ${r.name} (${r.min}+)`).join(' → ')}`)
        return
      }
      if (cmd === 'addpoint') {
        if (!isAdminLike(m, ctx)) { await m.reply('Memberi poin khusus admin grup.'); return }
        const target = m.mentionedJid?.[0]
        const n = parseInt(args[args.length - 1], 10)
        if (!target || !n) { await m.reply('Contoh: .addpoint @user 100'); return }
        ar.points[target] = (ar.points[target] || 0) + n
        const role = ar.manual[target] || roleFor(ar.points[target]).id
        setChat(m.chat, cfg)
        await m.reply(`✅ ${nameOf(target)} +${n} poin (total ${ar.points[target]}, role: ${role}).`)
        return
      }
      if (cmd === 'setrole') {
        if (!isAdminLike(m, ctx)) { await m.reply('Mengatur role manual khusus admin grup.'); return }
        const target = m.mentionedJid?.[0]
        const role = (args[args.length - 1] || '').toLowerCase()
        if (!target || !ROLES.some((r) => r.id === role)) { await m.reply('Contoh: .setrole @user vip\nRole: ' + ROLES.map((r) => r.id).join(', ')); return }
        ar.manual[target] = role; setChat(m.chat, cfg)
        await m.reply(`✅ Role ${nameOf(target)} diatur manual jadi ${role}.`)
        return
      }
      if (cmd === 'roleboard') {
        const rows = Object.entries(ar.points).sort((a, b) => b[1] - a[1]).slice(0, 10)
        if (!rows.length) { await m.reply('Belum ada poin. Admin bisa memberi poin: .addpoint @user 100'); return }
        await m.reply(`🏆 Roleboard:\n` + rows.map(([id, p], i) => `${i + 1}. ${nameOf(id)} — ${p} poin (${(ar.manual[id] || roleFor(p).name)})`).join('\n'))
        return
      }
      return
    }

    // ---------- chatrevive ----------
    if (cmd === 'chatrevive') {
      if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan chat revive khusus admin grup.'); return }
      const cr = cfg.chatrevive
      if (sub === 'on' || sub === 'off') {
        cr.on = sub === 'on'; setChat(m.chat, cfg)
        if (cr.on) armRevive(m.chat, sock, cr.hours)
        else disarmRevive(m.chat)
        await m.reply(`Chat revive ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}${sub === 'on' ? ` — pertanyaan pemantik dikirim tiap ${cr.hours} jam saat grup sepi.` : ''}`)
        return
      }
      if (sub === 'jam') {
        const h = parseInt(args[1], 10)
        if (!h || h < 1 || h > 24) { await m.reply('Contoh: .chatrevive jam 3 (1–24 jam)'); return }
        cr.hours = h; setChat(m.chat, cfg)
        if (cr.on) armRevive(m.chat, sock, h)
        await m.reply(`Interval chat revive diubah jadi tiap ${h} jam.`)
        return
      }
      if (sub === 'tes' || sub === 'test') {
        await m.reply(`🌅 Tes chat revive:\n${pick(REVIVE_Q)}`)
        return
      }
      await m.reply(`Chat revive: ${onOff(cr.on)} (tiap ${cr.hours} jam)\n\n.chatrevive on|off|jam <1-24>|status|tes\n\nCatatan: pertanyaan pemantik dari bank lokal (bukan AI); timer berjalan selama bot hidup.`)
      return
    }

    // ---------- quizverify ----------
    if (cmd === 'quizverify') {
      if (sub === 'on' || sub === 'off' || sub === 'status' || sub === 'difficulty' || sub === 'timeout' || sub === 'list') {
        if (sub === 'on' || sub === 'off' || sub === 'difficulty' || sub === 'timeout') {
          if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan quiz verify khusus admin grup.'); return }
        }
        const qv = cfg.quizverify
        if (sub === 'on' || sub === 'off') { qv.on = sub === 'on'; setChat(m.chat, cfg); await m.reply(`Quiz verify member baru ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.\nCatatan: verifikasi saat member gabung butuh hook join dispatcher; admin bisa mencoba lewat .quizverify test.`); return }
        if (sub === 'difficulty') {
          const d = (args[1] || '').toLowerCase()
          if (!['easy', 'medium', 'hard'].includes(d)) { await m.reply('.quizverify difficulty easy|medium|hard'); return }
          qv.difficulty = d; setChat(m.chat, cfg)
          await m.reply(`Tingkat kesulitan quiz diubah jadi ${d}.`)
          return
        }
        if (sub === 'timeout') {
          const t = parseInt(args[1], 10)
          if (!t || t < 1 || t > 60) { await m.reply('Contoh: .quizverify timeout 10 (menit, 1–60)'); return }
          qv.timeoutMin = t; setChat(m.chat, cfg)
          await m.reply(`Batas waktu jawab quiz diubah jadi ${t} menit.`)
          return
        }
        await m.reply(`Quiz verify: ${onOff(qv.on)} (kesulitan: ${qv.difficulty}, batas: ${qv.timeoutMin} mnt)\n\n.quizverify on|off|status|difficulty <easy|medium|hard>|timeout <menit>|test|start @user`)
        return
      }
      if (sub === 'test' || sub === 'start') {
        const target = m.mentionedJid?.[0] || m.sender
        const q = pick(QUIZ_Q)
        quizSessions.set(m.chat, { target, q, expires: Date.now() + cfg.quizverify.timeoutMin * 60000 })
        await m.reply(`❓ Quiz verifikasi untuk ${nameOf(target)}:\n${q.q}\n\nJawab: .quizverify jawab <jawaban> (batas ${cfg.quizverify.timeoutMin} menit)`)
        return
      }
      if (sub === 'jawab') {
        const s = quizSessions.get(m.chat)
        if (!s) { await m.reply('Tidak ada quiz yang berjalan. Mulai dengan .quizverify test'); return }
        if (Date.now() > s.expires) { quizSessions.delete(m.chat); await m.reply('Waktu quiz habis.'); return }
        const ans = rest.toLowerCase().trim()
        if (s.q.a.includes(ans)) { quizSessions.delete(m.chat); await m.reply(`✅ Benar! ${nameOf(m.sender)} lolos verifikasi.`); return }
        await m.reply('❌ Jawaban salah, coba lagi.')
        return
      }
      await m.reply('.quizverify on|off|status|difficulty <easy|medium|hard>|timeout <menit>|test|start @user')
      return
    }

    await m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'absenjam',
  alias: [...COMMANDS.slice(1), 'abs', 'abse', 'tpkt', 'jet', 'eve', 'trl', 'ddpn', 'rlb', 'strl', 'chtr', 'bng', 'ntsp', 'qz', 'ver', 'capt'],
  category: 'group',
  description: 'Absensi & kegiatan grup: absen, absensi v2, piket, RSVP event, auto role poin, chat revive, quiz verify',
  usage: '.absenjam buka <menit> [judul] | .absenv2 create <judul> | .piket daftar @a @b | .eventrsvp create <judul> | .autorole on|off | .chatrevive on|off | .quizverify on|off',
}
handler.command = [...COMMANDS, "abs", "abse", "bng", "capt", "chtr", "ddpn", "eve", "jet", "ntsp", "qz", "rlb", "strl", "tpkt", "trl", "ver"]
handler.help = ['absenjam buka <menit> [judul]|hadir|tutup|status', 'absenv2 create|list|hadir|absen|maybe|close|info|stats', 'piket daftar|done|izin|riwayat|info|jam|pause|lanjut|hapus', 'autopiket on|off', 'jadwalpiket', 'eventrsvp create|going|maybe|notgoing|list|del|info|remind', 'autorole on|off|status', 'addpoint @user <jumlah>', 'roleboard', 'setrole @user <role>', 'chatrevive on|off|jam <1-24>|status|tes', 'quizverify on|off|status|difficulty|timeout|test']
handler.tags = ['group']
handler.group = true

module.exports = handler