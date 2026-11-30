// Migrated from plugins-foreign/rara-rewrite/rara-group-anti.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-anti.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-anti.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/anti*.js Rara-AI): saklar anti-konten grup —
// antivideo, antibug, antiforward, antifoto, antirvo, antivn, anti18plus,
// antibucin, antikasar, antinomorluar, antipollspam, antipromote, antiribut,
// anticaps, antihotword, antighost. Ditulis ulang dari nol: pengaturan per grup
// disimpan di file JSON tmp, daftar kata ditulis sendiri (bukan salinan pola
// Rara), subcommand `test` untuk memeriksa teks terhadap pola.
// BATASAN: penegakan otomatis (hapus/kick/warn saat pesan masuk) butuh hook
// dispatcher `before` yang tidak tersedia untuk plugin asing — file ini
// menyediakan pengaturan + fungsi cek ekspor `checkGroupText(chatId, text,
// kind)` yang bisa dipakai dispatcher bila dihubungkan. Yang berjalan lewat
// command: on/off/status, kelola kata/ambang, `test`, dan `scan`/`kick`
// antighost (kick memakai sock.groupParticipantsUpdate).
// Klaster: 275, 330, 331, 332, 333, 335, 336, 337, 338, 339, 340, 341, 342,
// 343, 344, 345. (334 antiflood DROP: bentrok target-commands.)
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STORE = path.join(os.tmpdir(), 'rara-group-anti.json')
const COMMANDS = ['antivid', 'antivideo', 'antibug', 'antiforward', 'antifoto', 'antirvo', 'antivn', 'anti18plus', 'antibucin', 'antikasar', 'antinomorluar', 'antipollspam', 'antipromote', 'antiribut', 'anticaps', 'antihotword', 'antighost']

const WORDS = {
  anti18plus: ['bokep', 'porno', 'pornhub', 'xxx', 'hentai', 'ngentot', 'memek', 'kontol', 'ngewe', 'colmek', 'sex'],
  antibucin: ['aku cinta kamu', 'aku sayang kamu', 'mau jadi pacar', 'jadian yuk', 'i love you', 'iloveyou', 'sayang banget'],
  antikasar: ['anjing', 'bangsat', 'asu', 'kontol', 'memek', 'ngentot', 'bajingan', 'tolol', 'goblok', 'kampret'],
  antiribut: ['ngajak ribut', 'berantem', 'maju sini', 'kita ribut', 'adu jotos', 'sini keluar', 'perang sini'],
  antihotword: ['judi', 'pinjol', 'slot gacor', 'togel', 'chip domino'],
}
const CAPS_DEFAULT = 70

function defaults() {
  return {
    antivideo: { on: false }, antibug: { on: false }, antiforward: { on: false },
    antifoto: { on: false }, antirvo: { on: false }, antivn: { on: false },
    anti18plus: { on: false, method: 'warn', warns: {} },
    antibucin: { on: false, action: 'warn', warns: {} },
    antikasar: { on: false, action: 'warn', warns: {} },
    antinomorluar: { on: false, prefixes: ['60', '44'] },
    antipollspam: { on: false, limit: 2, minutes: 30 },
    antipromote: { on: false, whitelist: [] },
    antiribut: { on: false, action: 'warn', warns: {} },
    anticaps: { on: false, threshold: CAPS_DEFAULT, warns: {} },
    antihotword: { on: false, words: [...WORDS.antihotword] },
    antighost: { on: false, days: 7 },
  }
}
function loadAll() {
  try { return JSON.parse(fs.readFileSync(STORE, 'utf8')) } catch { return {} }
}
function saveAll(s) { try { fs.writeFileSync(STORE, JSON.stringify(s, null, 2), { mode: 0o600 }) } catch {} }
function getChat(chat) {
  const all = loadAll()
  if (!all[chat]) { all[chat] = defaults(); saveAll(all) }
  return all[chat]
}
function setChat(chat, cfg) {
  const all = loadAll()
  all[chat] = cfg
  saveAll(all)
}
function onOff(v) { return v ? '✅ ON' : '❌ OFF' }
function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }
function hitWords(text, words) {
  const t = String(text || '').toLowerCase()
  return words.filter((w) => t.includes(String(w).toLowerCase()))
}
function capsRatio(text) {
  const letters = String(text || '').replace(/[^A-Za-z]/g, '')
  if (letters.length < 5) return 0
  const caps = letters.replace(/[^A-Z]/g, '').length
  return Math.round((caps / letters.length) * 100)
}

// Pelacak aktivitas terakhir (in-memory) untuk antighost scan.
const lastSeen = new Map() // chat -> Map(sender -> ts)
function noteGroupActivity(chat, sender) {
  if (!chat || !sender) return
  if (!lastSeen.has(chat)) lastSeen.set(chat, new Map())
  lastSeen.get(chat).set(String(sender), Date.now())
}
// Fungsi cek untuk dispatcher (bila dihubungkan ke hook pesan).
// `ignoreOn=true` dipakai subcommand `test` supaya pola bisa diuji walau fitur OFF.
function checkGroupText(chat, text, kind, ignoreOn = false) {
  const cfg = getChat(chat)[kind]
  if (!cfg || (!cfg.on && !ignoreOn)) return { hit: false }
  if (kind === 'anticaps') {
    const ratio = capsRatio(text)
    return { hit: ratio >= (cfg.threshold ?? CAPS_DEFAULT), ratio, threshold: cfg.threshold }
  }
  if (kind === 'antihotword') return { hit: hitWords(text, cfg.words || []).length > 0, words: hitWords(text, cfg.words || []) }
  const words = WORDS[kind] || []
  const hits = hitWords(text, words)
  return { hit: hits.length > 0, words: hits }
}

function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  const args = text.trim().split(/\s+/).filter(Boolean)
  return { command, text: text.trim(), args }
}
const isAdminLike = (m, ctx) => !!(m.isAdmin || ctx.isAdmin || m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)
const isOwnerLike = (m, ctx) => !!(m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)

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

const USAGE = {
  antivideo: '.antivideo on|off | .antivideo status — blokir video di grup',
  antibug: '.antibug on|off | .antibug status — blokir pesan bug WhatsApp di grup',
  antiforward: '.antiforward on|off | .antiforward status — blokir pesan terusan di grup',
  antifoto: '.antifoto on|off | .antifoto status — blokir foto/gambar di grup',
  antirvo: '.antirvo on|off | .antirvo status — blokir pesan sekali lihat (view once)',
  antivn: '.antivn on|off | .antivn status — blokir voice note/audio di grup',
  anti18plus: '.anti18plus on|off|status|test <teks> — deteksi konten 18+ (warn)',
  antibucin: '.antibucin on|off|status|test <teks> — deteksi kata bucin/gombal',
  antikasar: '.antikasar on|off|status|test <teks> — deteksi kata kasar',
  antinomorluar: '.antinomorluar on [prefix] | off | set <prefix, prefix> | status — blokir nomor prefix luar',
  antipollspam: '.antipollspam on [limit] [menit] | off | status — batasi poll per member',
  antipromote: '.antipromote on|off|status|whitelist @user — revert promote tanpa izin',
  antiribut: '.antiribut on|off|status|test <teks> — deteksi ajakan ribut',
  anticaps: '.anticaps on|off|status|set <persen>|test <teks> — warn caps lock berlebih',
  antihotword: '.antihotword on|off|status|add <kata>|del <kata>|list|test <teks> — alert kata kunci',
  antighost: '.antighost on [hari]|off|status|scan|kick — deteksi member ghost/lurker',
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'nt1': 'anti18plus', 'ntb': 'antibug', 'ntbc': 'antibucin', 'ntcp': 'anticaps', 'ntfr': 'antiforward', 'ntft': 'antifoto', 'ntg': 'antighost', 'nth': 'antihotword', 'ntk': 'antikasar', 'ntnm': 'antinomorluar', 'ntp': 'antipollspam', 'ntpr': 'antipromote', 'ntr': 'antirvo', 'ntrb': 'antiribut', 'ntv': 'antivid', 'ntvd': 'antivideo' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command === 'antivid' ? 'antivideo' : command
  try {
    if (!m.isGroup) { await m.reply('Perintah ini hanya bisa dipakai di grup.'); return }
    if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
    const cfg = getChat(m.chat)
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')
    const show = () => m.reply(`Pengaturan ${cmd} grup ini: ${onOff(cfg[cmd].on)}\n\n${USAGE[cmd]}\n\nCatatan: penegakan otomatis (hapus/kick saat pesan masuk) butuh hook dispatcher; pengaturan di sini tersimpan dan fungsi cek tersedia untuk dispatcher.`)
    if (!sub || sub === 'status') { await show(); return }
    if (sub === 'on' || sub === 'off') {
      const on = sub === 'on'
      if (cmd === 'antipollspam' && on) {
        const limit = parseInt(args[1], 10); const mins = parseInt(args[2], 10)
        if (limit) cfg.antipollspam.limit = Math.max(1, Math.min(20, limit))
        if (mins) cfg.antipollspam.minutes = Math.max(1, Math.min(1440, mins))
      }
      if (cmd === 'antighost' && on) {
        const days = parseInt(args[1], 10)
        if (days) cfg.antighost.days = Math.max(1, Math.min(90, days))
      }
      cfg[cmd].on = on
      setChat(m.chat, cfg)
      await m.reply(`${cmd} ${on ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'} untuk grup ini.${cmd === 'antipollspam' && on ? ` (limit ${cfg.antipollspam.limit} poll/${cfg.antipollspam.minutes} mnt)` : ''}${cmd === 'antighost' && on ? ` (ghost = tidak chat ${cfg.antighost.days} hari)` : ''}`)
      return
    }
    if (sub === 'test' && ['anti18plus', 'antibucin', 'antikasar', 'antiribut', 'antihotword', 'anticaps'].includes(cmd)) {
      if (!rest) { await m.reply(`Contoh: .${cmd} test <teks yang mau dicek>`); return }
      const r = checkGroupText(m.chat, rest, cmd, true)
      if (cmd === 'anticaps') {
        await m.reply(`Tes anticaps: ${r.ratio}% huruf kapital (ambang ${r.threshold}%) → ${r.hit ? 'KENA ⚠️' : 'aman'}.`)
      } else {
        await m.reply(`Tes ${cmd}: ${r.hit ? `KENA ⚠️ — kata terdeteksi: ${(r.words || []).join(', ')}` : 'aman, tidak ada kata terdeteksi.'}`)
      }
      return
    }
    if (cmd === 'anticaps' && sub === 'set') {
      const n = parseInt(args[1], 10)
      if (!n || n < 10 || n > 100) { await m.reply('Contoh: .anticaps set 70 (10–100)'); return }
      cfg.anticaps.threshold = n; setChat(m.chat, cfg)
      await m.reply(`Ambang anticaps diubah jadi ${n}% huruf kapital.`)
      return
    }
    if (cmd === 'antinomorluar' && sub === 'set') {
      const prefs = rest.split(/[,\s]+/).map((s) => s.replace(/^\+/, '')).filter((s) => /^\d{1,4}$/.test(s))
      if (!prefs.length) { await m.reply('Contoh: .antinomorluar set 60,44'); return }
      cfg.antinomorluar.prefixes = [...new Set(prefs)]; setChat(m.chat, cfg)
      await m.reply(`Prefix nomor luar yang diblokir: ${cfg.antinomorluar.prefixes.map((p) => '+' + p).join(', ')}`)
      return
    }
    if (cmd === 'antihotword' && (sub === 'add' || sub === 'del')) {
      const word = rest.toLowerCase()
      if (!word) { await m.reply(`Contoh: .antihotword ${sub} <kata>`); return }
      if (sub === 'add') {
        if (!cfg.antihotword.words.includes(word)) cfg.antihotword.words.push(word)
        await m.reply(`Kata "${word}" ditambahkan ke antihotword.`)
      } else {
        cfg.antihotword.words = cfg.antihotword.words.filter((w) => w !== word)
        await m.reply(`Kata "${word}" dihapus dari antihotword.`)
      }
      setChat(m.chat, cfg)
      return
    }
    if (cmd === 'antihotword' && sub === 'list') {
      await m.reply(`Kata yang dipantau antihotword (${cfg.antihotword.words.length}):\n${cfg.antihotword.words.map((w) => '• ' + w).join('\n') || '(kosong)'}`)
      return
    }
    if (cmd === 'antipromote' && sub === 'whitelist') {
      const target = m.mentionedJid?.[0] || (rest ? rest.replace(/[^0-9]/g, '') + '@s.whatsapp.net' : '')
      if (!target) { await m.reply('Contoh: .antipromote whitelist @user'); return }
      const wl = cfg.antipromote.whitelist
      if (wl.includes(target)) { cfg.antipromote.whitelist = wl.filter((x) => x !== target); await m.reply('User dihapus dari whitelist antipromote.') }
      else { wl.push(target); await m.reply('User ditambahkan ke whitelist antipromote (boleh promote/demote).') }
      setChat(m.chat, cfg)
      return
    }
    if (cmd === 'antighost' && (sub === 'scan' || sub === 'kick')) {
      const members = await participantsOf(m, ctx)
      const seen = lastSeen.get(m.chat) || new Map()
      const cutoff = Date.now() - cfg.antighost.days * 86400000
      const ghosts = members.filter((id) => { const t = seen.get(id); return !t || t < cutoff })
      if (!ghosts.length) { await m.reply('Tidak ada member ghost — semua member tercatat aktif.'); return }
      const names = ghosts.map((g) => '• @' + g.split('@')[0]).join('\n')
      if (sub === 'scan') {
        await m.reply(`Member ghost (${ghosts.length} — tidak chat ${cfg.antighost.days} hari / belum tercatat):\n${names}\n\nCatatan: pelacak aktivitas berjalan sejak bot restart; member yang chat sebelum itu ikut tercatat ghost.`)
        return
      }
      const sock = ctx.sock || ctx.conn?.sock || ctx.conn
      if (!sock?.groupParticipantsUpdate) { await m.reply('Kick ghost tidak bisa dijalankan: API grup tidak tersedia di koneksi ini.'); return }
      if (!ctx.isBotAdmin && !m.isBotAdmin) { await m.reply('Bot harus jadi admin grup untuk kick.'); return }
      const res = await sock.groupParticipantsUpdate(m.chat, ghosts, 'remove')
      await m.reply(`Kick ghost selesai: ${ghosts.length} member dikeluarkan.`)
      return
    }
    await show()
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'antivideo',
  alias: [...COMMANDS.slice(1), 'ntv', 'ntvd', 'ntb', 'ntfr', 'ntft', 'ntr', 'nt1', 'ntbc', 'ntk', 'ntnm', 'ntp', 'ntpr', 'ntrb', 'ntcp', 'nth', 'ntg'],
  category: 'group',
  description: 'Saklar anti-konten grup: video, bug, forward, foto, view-once, VN, kata 18+/kasar/bucin/ribut, caps, hotword, nomor luar, poll spam, promote, ghost',
  usage: Object.values(USAGE).join('\n'),
}
handler.command = [...COMMANDS, "nt1", "ntb", "ntbc", "ntcp", "ntfr", "ntft", "ntg", "nth", "ntk", "ntnm", "ntp", "ntpr", "ntr", "ntrb", "ntv", "ntvd"]
handler.help = Object.values(USAGE)
handler.tags = ['group']
handler.group = true
handler.admin = true

module.exports = handler
module.exports.noteGroupActivity = noteGroupActivity
module.exports.checkGroupText = checkGroupText
