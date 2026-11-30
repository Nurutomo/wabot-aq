// Migrated from plugins-foreign/rara-rewrite/rara-group-admin.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-group-admin.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-group-admin.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi (plugins/group/setgroup*.js, approvalmember.js, pin.js,
// checklink.js, listonline.js, rentinfo.js, smartremind.js, tagnotify.js,
// salatnotify.js, groupdashboard.js, statscard.js, topmembers.js,
// reaction.js, blacklistscammer.js Rara-AI): pengaturan & info grup.
// Ditulis ulang dari nol.
// - setgroupicon mengikuti perilaku referensi: memakai emoji sebagai subject
//   grup (bukan foto profil — itu setgrouppp).
// - setgrouppp memakai foto dari pesan yang di-reply (conn.updateProfilePicture).
// - approvalmember memakai sock.groupJoinApprovalMode (Baileys 7).
// - checklink memakai heuristik lokal (tanpa AI/key): skor risiko URL.
// - notifsholat `now` memakai API Aladhan gratis tanpa key.
// - statscard memakai sharp (SVG → PNG) bila tersedia, fallback teks.
// - sewainfo berisi info generik tanpa harga (harga sewa milik owner).
// - blacklistscammer adalah registry lokal grup (tambah/cek/daftar/hapus);
//   bukan daftar publik — penambahan butuh bukti di argumen.
// BATASAN: notifgantitag & auto-shield checklink butuh hook dispatcher.
// Klaster: 227, 228, 277, 363, 370, 373, 375, 377, 380, 386, 387, 388, 389,
// 391, 392, 396. (368 guardian, 374 notifmakan, 376 notiftidur, 382
// resetrulesgrup, 384 rulesgrup, 390 setrulesgrup DROP: bentrok target.)
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const STORE = path.join(os.tmpdir(), 'rara-group-admin.json')
const SCAM_STORE = path.join(os.tmpdir(), 'rara-group-scammer.json')
const COMMANDS = ['setgroupdesc', 'setgroupicon', 'setgroupname', 'setgrouppp', 'approvalmember', 'pin', 'checklink', 'liston', 'sewainfo', 'smartremind', 'notifgantitag', 'notifsholat', 'grupdashboard', 'gdash', 'gdashboard', 'statscard', 'groupcard', 'grupcard', 'tam', 'reaction', 'blacklistscammer', 'scammerblacklist']

const activity = new Map() // chat -> Map(sender -> count)
function noteGroupActivity(chat, sender) {
  if (!chat || !sender) return
  if (!activity.has(chat)) activity.set(chat, new Map())
  const m = activity.get(chat)
  m.set(String(sender), (m.get(String(sender)) || 0) + 1)
}

function loadJson(p, fb) { try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fb } }
function saveJson(p, v) { try { fs.writeFileSync(p, JSON.stringify(v, null, 2), { mode: 0o600 }) } catch {} }
function getCfg(chat) {
  const all = loadJson(STORE, {})
  if (!all[chat]) { all[chat] = { checklink: { on: false, autodel: false }, notifgantitag: { on: false }, notifsholat: { on: false, city: 'Jakarta' }, smartremind: { auto: false, items: [] } }; saveJson(STORE, all) }
  return all[chat]
}
function setCfg(chat, cfg) { const all = loadJson(STORE, {}); all[chat] = cfg; saveJson(STORE, all) }
function onOff(v) { return v ? '✅ ON' : '❌ OFF' }
const nameOf = (jid) => '@' + String(jid || '').split('@')[0]
const digitsOnly = (s) => String(s || '').replace(/[^0-9]/g, '')

function parseArgs(m, ctx) {
  const command = String(ctx.command || m.command || '').toLowerCase()
  let text = String(ctx.text ?? '')
  if (!text && typeof m.text === 'string') text = m.text.replace(/^\S+\s*/, '')
  if (!text && Array.isArray(ctx.args)) text = ctx.args.join(' ')
  return { command, text: text.trim(), args: text.trim().split(/\s+/).filter(Boolean) }
}
const isAdminLike = (m, ctx) => !!(m.isAdmin || ctx.isAdmin || m.isOwner || ctx.isOwner || m.isROwner || ctx.isROwner)
const sockOf = (ctx) => ctx.sock || ctx.conn?.sock || ctx.conn
const connOf = (ctx) => ctx.conn || ctx.sock

async function participantsOf(m, ctx) {
  const p = ctx.participants || m.participants || []
  const list = (Array.isArray(p) ? p : []).map((x) => typeof x === 'string' ? x : (x?.id || x?.jid || '')).filter(Boolean)
  if (list.length) return list
  const conn = connOf(ctx)
  try {
    const meta = conn?.groupMetadata ? await conn.groupMetadata(m.chat) : null
    return (meta?.participants || []).map((x) => x?.id || x?.jid).filter(Boolean)
  } catch { return [] }
}
async function groupSubject(m, ctx) {
  const conn = connOf(ctx)
  try {
    const meta = conn?.groupMetadata ? await conn.groupMetadata(m.chat) : null
    return meta?.subject || ''
  } catch { return '' }
}

// ---- checklink: heuristik lokal ----
const SHORTENERS = ['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 's.id', 'cutt.ly', 'is.gd', 'shorturl.at', 'rebrand.ly']
const SUSPICIOUS_TLDS = ['.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.club', '.buzz', '.online', '.site']
const RISKY_WORDS = ['login', 'verify', 'verifikasi', 'gratis', 'giveaway', 'hadiah', 'menang', 'bonus', 'claim', 'klaim', 'update-akun', 'secure-login', 'wallet', 'airdrop']
function checkUrl(raw) {
  let url = String(raw || '').trim()
  if (!/^https?:\/\//i.test(url)) url = 'http://' + url
  let u
  try { u = new URL(url) } catch { return { ok: false, score: 0, verdict: 'URL tidak valid', reasons: ['Format URL tidak bisa dipahami'] } }
  const reasons = []
  let score = 0
  const host = u.hostname.toLowerCase()
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) { score += 30; reasons.push('Host berupa alamat IP (bukan domain)') }
  if (host.includes('xn--')) { score += 25; reasons.push('Domain punycode (karakter tersamar)') }
  if (SHORTENERS.some((s) => host === s || host.endsWith('.' + s))) { score += 20; reasons.push('URL shortener — tujuan asli tersembunyi') }
  if (SUSPICIOUS_TLDS.some((t) => host.endsWith(t))) { score += 15; reasons.push('TLD sering dipakai situs berbahaya (' + SUSPICIOUS_TLDS.find((t) => host.endsWith(t)) + ')') }
  if (u.protocol === 'http:') { score += 10; reasons.push('Tidak memakai HTTPS') }
  if (u.username || url.includes('@')) { score += 20; reasons.push('Ada karakter @ / kredensial di URL') }
  const pathq = (u.pathname + u.search).toLowerCase()
  for (const w of RISKY_WORDS) if (pathq.includes(w) || host.includes(w)) { score += 10; reasons.push('Mengandung kata berisiko: ' + w) }
  if (host.split('.').length > 4) { score += 10; reasons.push('Subdomain berlapis (coba meniru domain asli)') }
  if (score >= 50) return { ok: true, score, verdict: '⛔ BERBAHAYA — jangan dibuka', reasons }
  if (score >= 25) return { ok: true, score, verdict: '⚠️ MENCURIGAKAN — hati-hati', reasons }
  if (score > 0) return { ok: true, score, verdict: '🟡 RISIKO RENDAH', reasons }
  return { ok: true, score, verdict: '✅ AMAN (menurut heuristik)', reasons: ['Tidak ada pola mencurigakan yang terdeteksi'] }
}

// ---- smartremind: parse waktu dari bahasa Indonesia ----
function parseReminderTime(text) {
  const now = new Date()
  const t = String(text || '')
  let m = t.match(/dalam\s+(\d+)\s*(menit|jam)/i)
  if (m) return { when: new Date(now.getTime() + (+m[1]) * (m[2].toLowerCase().startsWith('jam') ? 3600000 : 60000)), label: `dalam ${m[1]} ${m[2]}` }
  m = t.match(/(besok|lusa)?\s*(jam\s+)?(\d{1,2})[:.](\d{2})/i)
  if (m) {
    const d = new Date(now)
    if (/lusa/i.test(m[1] || '')) d.setDate(d.getDate() + 2)
    else if (/besok/i.test(m[1] || '')) d.setDate(d.getDate() + 1)
    d.setHours(+m[3], +m[4], 0, 0)
    if (d <= now && !m[1]) d.setDate(d.getDate() + 1)
    return { when: d, label: `${m[1] ? m[1] + ' ' : ''}pukul ${m[3]}:${m[4]}` }
  }
  return null
}
const reminders = new Map() // id -> timeout
let remindSeq = 1

async function prayerTimes(city) {
  const url = 'https://api.aladhan.com/v1/timingsByCity?city=' + encodeURIComponent(city) + '&country=Indonesia&method=20'
  const res = await fetch(url)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const data = await res.json()
  if (!data?.data?.timings) throw new Error('data jadwal tidak tersedia')
  return data.data.timings
}

async function handler(m, ctx = {}) {
  // [Migrasi rara 2026-11-30] legacy `m` tidak membawa flag peran/media — salin dari ctx/mtype.
  m.isOwner = m.isOwner || ctx.isOwner
  m.isROwner = m.isROwner || ctx.isROwner
  m.isAdmin = m.isAdmin || ctx.isAdmin
  m.isBotAdmin = m.isBotAdmin || ctx.isBotAdmin
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'app': 'approvalmember', 'blr': 'blacklistscammer', 'chk': 'checklink', 'gda': 'gdashboard', 'grd': 'grupcard', 'grpc': 'groupcard', 'grpd': 'grupdashboard', 'ntf': 'notifgantitag', 'ntfs': 'notifsholat', 'rct': 'reaction', 'scam': 'scammerblacklist', 'see': 'setgroupname', 'sew': 'sewainfo', 'sma': 'smartremind', 'spp': 'setgrouppp', 'srd': 'statscard', 'stgr': 'setgroupdesc' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const { command, text, args } = parseArgs(m, ctx)
  const cmd = command === 'gdash' || command === 'gdashboard' ? 'grupdashboard'
    : command === 'groupcard' || command === 'grupcard' ? 'statscard'
    : command === 'scammerblacklist' ? 'blacklistscammer' : command
  const sock = sockOf(ctx)
  const conn = connOf(ctx)
  try {
    const sub = (args[0] || '').toLowerCase()
    const rest = args.slice(1).join(' ')

    if (cmd === 'sewainfo') {
      await m.reply('🤖 Info Sewa Bot\n\nBot ini bisa disewa untuk grup WhatsApp kamu — bantu kelola grup, game, dan fitur otomatis.\n\nCara sewa: hubungi owner bot untuk paket dan harga terbaru.\n\nYang kamu dapat: fitur grup (anti-spam, absen, game), balasan otomatis, dan dukungan admin.\n\nKetik .sewainfo kapan saja untuk info ini.')
      return
    }
    if (cmd === 'reaction') {
      const emoji = sub || args[0] || '❤️'
      if (!m.quoted?.key) { await m.reply('Contoh: .reaction 🔥 (reply pesan yang mau diberi reaksi)'); return }
      if (typeof m.react === 'function') { await m.react(emoji) }
      else if (sock?.sendMessage) { await sock.sendMessage(m.chat, { react: { text: emoji, key: m.quoted.key } }) }
      else { await m.reply('Reaksi tidak bisa dikirim dari koneksi ini.'); return }
      await m.reply(`Reaksi ${emoji} dikirim.`)
      return
    }
    if (!m.isGroup) { await m.reply('Perintah ini hanya bisa dipakai di grup.'); return }
    const cfg = getCfg(m.chat)

    if (cmd === 'setgroupdesc' || cmd === 'setgroupname' || cmd === 'setgroupicon') {
      if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
      if (!text) { await m.reply(`Contoh: .${cmd} <teks baru>`); return }
      const fn = cmd === 'setgroupdesc' ? sock?.groupUpdateDescription : sock?.groupUpdateSubject
      if (typeof fn !== 'function') { await m.reply('API ubah grup tidak tersedia di koneksi ini.'); return }
      await fn.call(sock, m.chat, text)
      await m.reply(`✅ ${cmd === 'setgroupdesc' ? 'Deskripsi' : cmd === 'setgroupname' ? 'Nama' : 'Ikon (subject)'} grup diubah jadi: ${text}`)
      return
    }
    if (cmd === 'setgrouppp') {
      if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
      const q = m.quoted
      if (!q) { await m.reply('Kirim gambar dengan caption .setgrouppp, atau reply gambar dengan .setgrouppp'); return }
      let buf = null
      try { if (typeof q.download === 'function') buf = await q.download() } catch {}
      if (!buf && conn?.downloadMedia) { try { buf = await conn.downloadMedia(q) } catch {} }
      if (!buf) { await m.reply('Gagal mengunduh gambar yang di-reply.'); return }
      const up = conn?.updateProfilePicture || sock?.updateProfilePicture
      if (typeof up !== 'function') { await m.reply('API ubah foto grup tidak tersedia di koneksi ini.'); return }
      await up.call(conn?.updateProfilePicture ? conn : sock, m.chat, buf)
      await m.reply('✅ Foto profil grup berhasil diubah.')
      return
    }
    if (cmd === 'approvalmember') {
      if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
      if (sub !== 'on' && sub !== 'off') { await m.reply('.approvalmember on|off — persetujuan member baru (admin grup menyetujui yang gabung lewat link)'); return }
      const fn = sock?.groupJoinApprovalMode || sock?.groupSettingUpdate
      if (typeof fn !== 'function') { await m.reply('API persetujuan member tidak tersedia di koneksi ini.'); return }
      if (sock.groupJoinApprovalMode) await sock.groupJoinApprovalMode(m.chat, sub)
      else await sock.groupSettingUpdate(m.chat, sub === 'on' ? 'membershipApprovalMode' : 'not_membershipApprovalMode')
      await m.reply(`✅ Persetujuan member ${sub === 'on' ? 'DIAKTIFKAN — member baru lewat link harus disetujui admin' : 'DIMATIKAN'}.`)
      return
    }
    if (cmd === 'pin') {
      if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
      if (!m.quoted?.key?.id) { await m.reply('Reply pesan yang mau di-pin dulu, lalu ketik .pin [jam]'); return }
      let duration = 86400
      const hours = parseInt(args[0], 10)
      if (!isNaN(hours) && hours >= 1 && hours <= 720) duration = hours * 3600
      if (!sock?.sendMessage) { await m.reply('API pin tidak tersedia di koneksi ini.'); return }
      const pinKey = { remoteJid: m.chat, fromMe: !!m.quoted.key.fromMe, id: m.quoted.key.id, participant: m.quoted.key.participant || m.quoted.sender || m.sender }
      await sock.sendMessage(m.chat, { pin: pinKey, type: 1, time: duration })
      await m.reply(`✅ Pesan di-pin selama ${duration >= 86400 ? Math.floor(duration / 86400) + ' hari' : Math.floor(duration / 3600) + ' jam'}.`)
      return
    }
    if (cmd === 'checklink') {
      if (sub === 'on' || sub === 'off' || sub === 'status') {
        if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan auto-shield khusus admin grup.'); return }
        if (sub === 'status') { await m.reply(`Checklink auto-shield: ${onOff(cfg.checklink.on)}\n\n.checklink <url> — periksa satu link\n.checklink on|off — aktifkan/matikan peringatan otomatis (butuh hook dispatcher)`); return }
        cfg.checklink.on = sub === 'on'; setCfg(m.chat, cfg)
        await m.reply(`Checklink auto-shield ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`)
        return
      }
      const url = args[0] || text
      if (!url) { await m.reply('Contoh: .checklink https://contoh.com\n.checklink on|off|status'); return }
      const r = checkUrl(url)
      if (!r.ok) { await m.reply('❌ ' + r.verdict); return }
      await m.reply(`🔗 Hasil cek: ${url}\nSkor risiko: ${r.score}/100\n${r.verdict}\n${r.reasons.map((x) => '• ' + x).join('\n')}`)
      return
    }
    if (cmd === 'liston') {
      const members = await participantsOf(m, ctx)
      const subject = await groupSubject(m, ctx)
      await m.reply(`👥 Daftar member grup${subject ? ' ' + subject : ''} (${members.length} member):\n${members.map((x) => '• ' + nameOf(x)).join('\n') || '(tidak ada data member)'}\n\nCatatan: status online real-time tidak diekspos API WhatsApp, jadi daftar di atas adalah seluruh member grup.`)
      return
    }
    if (cmd === 'smartremind') {
      if (sub === 'list') {
        const items = (cfg.smartremind.items || []).map((it) => `#${it.id} ${it.label} — ${it.text.slice(0, 60)}`).join('\n') || '(belum ada reminder)'
        await m.reply(`⏰ Reminder aktif:\n${items}\n\n.smartremind <pesan: "rapat besok jam 10:00">\n.smartremind del <id> | .smartremind auto on|off`)
        return
      }
      if (sub === 'del') {
        const id = parseInt(args[1], 10)
        cfg.smartremind.items = (cfg.smartremind.items || []).filter((it) => it.id !== id)
        setCfg(m.chat, cfg)
        if (reminders.has(id)) { clearTimeout(reminders.get(id)); reminders.delete(id) }
        await m.reply(`Reminder #${id} dihapus (bila ada).`)
        return
      }
      if (sub === 'auto') {
        if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan auto khusus admin grup.'); return }
        if (args[1] !== 'on' && args[1] !== 'off') { await m.reply('.smartremind auto on|off'); return }
        cfg.smartremind.auto = args[1] === 'on'; setCfg(m.chat, cfg)
        await m.reply(`Smart remind otomatis ${args[1] === 'on' ? 'DIAKTIFKAN ✅ (deteksi jadwal dari pesan butuh hook dispatcher)' : 'DIMATIKAN ❌'}.`)
        return
      }
      if (!text) { await m.reply('Contoh: .smartremind rapat besok jam 10:00\n.smartremind list | .smartremind del <id>'); return }
      const parsed = parseReminderTime(text)
      if (!parsed) { await m.reply('Waktu tidak dikenali. Contoh: .smartremind rapat besok jam 10:00 / .smartremind beli gula dalam 30 menit'); return }
      const id = remindSeq++
      cfg.smartremind.items.push({ id, label: parsed.label, text, when: parsed.when.toISOString() })
      setCfg(m.chat, cfg)
      const t = setTimeout(async () => {
        try { if (sock?.sendMessage) await sock.sendMessage(m.chat, { text: `⏰ Reminder: ${text}\n(waktu: ${parsed.label})` }) } catch {}
        const c2 = getCfg(m.chat)
        c2.smartremind.items = (c2.smartremind.items || []).filter((it) => it.id !== id)
        setCfg(m.chat, c2)
      }, Math.max(1000, parsed.when.getTime() - Date.now()))
      if (typeof t.unref === 'function') t.unref()
      reminders.set(id, t)
      await m.reply(`⏰ Reminder #${id} dibuat: ${parsed.label}\n"${text}"`)
      return
    }
    if (cmd === 'notifgantitag') {
      if (!isAdminLike(m, ctx)) { await m.reply('Perintah ini khusus admin grup.'); return }
      if (sub === 'on' || sub === 'off') { cfg.notifgantitag.on = sub === 'on'; setCfg(m.chat, cfg); await m.reply(`Notifikasi ganti tag ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.\nCatatan: notifikasi perubahan tag butuh hook dispatcher; pengaturan ini tersimpan.`); return }
      await m.reply(`Notifikasi ganti tag: ${onOff(cfg.notifgantitag.on)}\n\n.notifgantitag on|off`)
      return
    }
    if (cmd === 'notifsholat') {
      if (sub === 'on' || sub === 'off') {
        if (!isAdminLike(m, ctx)) { await m.reply('Pengaturan notif sholat khusus admin grup.'); return }
        cfg.notifsholat.on = sub === 'on'; setCfg(m.chat, cfg)
        await m.reply(`Notifikasi sholat ${sub === 'on' ? 'DIAKTIFKAN ✅' : 'DIMATIKAN ❌'}.`)
        return
      }
      if (sub === 'now' || sub === 'jadwal') {
        const city = rest || cfg.notifsholat.city || 'Jakarta'
        const t = await prayerTimes(city)
        await m.reply(`🕌 Jadwal sholat hari ini — ${city}:\nSubuh: ${t.Fajr}\nTerbit: ${t.Sunrise}\nDzuhur: ${t.Dhuhr}\nAshar: ${t.Asr}\nMaghrib: ${t.Maghrib}\nIsya: ${t.Isha}`)
        return
      }
      await m.reply(`Notifikasi sholat: ${onOff(cfg.notifsholat.on)} (kota: ${cfg.notifsholat.city})\n\n.notifsholat on|off\n.notifsholat now [kota] — lihat jadwal hari ini`)
      return
    }
    if (cmd === 'grupdashboard') {
      const members = await participantsOf(m, ctx)
      const subject = await groupSubject(m, ctx)
      const anti = loadJson(path.join(os.tmpdir(), 'rara-group-anti.json'), {})[m.chat] || {}
      const auto = loadJson(path.join(os.tmpdir(), 'rara-group-auto.json'), {})[m.chat] || {}
      const antiOn = Object.values(anti).filter((v) => v?.on).length
      const autoOn = Object.values(auto).filter((v) => v?.on).length
      const tracked = (activity.get(m.chat)?.size || 0)
      await m.reply(`📊 Dashboard Grup${subject ? ' — ' + subject : ''}\n\n👥 Member: ${members.length}\n🛡️ Fitur anti aktif: ${antiOn}\n⚙️ Fitur auto aktif: ${autoOn}\n💬 Member tercatat aktif (sejak bot restart): ${tracked}\n📅 ${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}\n\nPerintah: .statscard (kartu statistik) | .tam (top member)`)
      return
    }
    if (cmd === 'statscard') {
      const members = await participantsOf(m, ctx)
      const subject = (await groupSubject(m, ctx)) || 'Grup WhatsApp'
      const anti = loadJson(path.join(os.tmpdir(), 'rara-group-anti.json'), {})[m.chat] || {}
      const auto = loadJson(path.join(os.tmpdir(), 'rara-group-auto.json'), {})[m.chat] || {}
      const antiOn = Object.values(anti).filter((v) => v?.on).length
      const autoOn = Object.values(auto).filter((v) => v?.on).length
      const tracked = (activity.get(m.chat)?.size || 0)
      const date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      if (sub === 'text' || !sock?.sendMessage) {
        await m.reply(`📇 Statistik Grup — ${subject}\n👥 Member: ${members.length}\n🛡️ Anti aktif: ${antiOn}\n⚙️ Auto aktif: ${autoOn}\n💬 Member aktif tercatat: ${tracked}\n📅 ${date}`)
        return
      }
      try {
        const sharp = require('sharp')
        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#1e293b"/><rect x="24" y="24" width="592" height="312" rx="18" fill="#0f172a"/><text x="48" y="80" font-family="sans-serif" font-size="30" font-weight="bold" fill="#f8fafc">${esc(subject.slice(0, 30))}</text><text x="48" y="120" font-family="sans-serif" font-size="20" fill="#94a3b8">Statistik Grup — ${esc(date)}</text><text x="48" y="180" font-family="sans-serif" font-size="22" fill="#f8fafc">👥 Member: ${members.length}</text><text x="48" y="220" font-family="sans-serif" font-size="22" fill="#f8fafc">🛡 Anti aktif: ${antiOn}</text><text x="48" y="260" font-family="sans-serif" font-size="22" fill="#f8fafc">⚙ Auto aktif: ${autoOn}</text><text x="48" y="300" font-family="sans-serif" font-size="22" fill="#f8fafc">💬 Aktif tercatat: ${tracked}</text></svg>`
        const png = await sharp(Buffer.from(svg)).png().toBuffer()
        await sock.sendMessage(m.chat, { image: png, caption: `📇 Statistik grup — ${subject}` })
      } catch (e) {
        await m.reply(`📇 Statistik Grup — ${subject}\n👥 Member: ${members.length}\n🛡️ Anti aktif: ${antiOn}\n⚙️ Auto aktif: ${autoOn}\n💬 Member aktif tercatat: ${tracked}\n📅 ${date}\n(kartu gambar gagal dibuat: ${String(e?.message || e).slice(0, 80)})`)
      }
      return
    }
    if (cmd === 'tam') {
      const n = Math.max(1, Math.min(20, parseInt(sub, 10) || parseInt(args[0], 10) || 5))
      const counts = activity.get(m.chat) || new Map()
      const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, n)
      if (!rows.length) { await m.reply('Belum ada data aktivitas — top member mulai tercatat setelah member memakai command / bot mencatat aktivitas (sejak bot restart).'); return }
      await m.reply(`🏆 Top ${rows.length} member teraktif:\n` + rows.map(([id, c], i) => `${i + 1}. ${nameOf(id)} — ${c} aktivitas`).join('\n'))
      return
    }
    if (cmd === 'blacklistscammer') {
      const store = loadJson(SCAM_STORE, { items: [] })
      if (sub === 'add') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menambah ke blacklist khusus admin grup.'); return }
        const parts = rest.split('|').map((x) => x.trim()).filter(Boolean)
        const num = digitsOnly(parts[0] || '')
        if (num.length < 9) { await m.reply('Contoh: .blacklistscammer add 08123456789 | judi online | link bukti'); return }
        const existing = store.items.find((it) => it.number === num)
        if (existing) { existing.reason = parts[1] || existing.reason; existing.proof = parts[2] || existing.proof; existing.reports = (existing.reports || 1) + 1 }
        else store.items.push({ number: num, reason: parts[1] || '-', proof: parts[2] || '-', reports: 1, by: m.sender, at: new Date().toISOString() })
        saveJson(SCAM_STORE, store)
        await m.reply(`Nomor ${num} ditambahkan ke blacklist scammer (alasan: ${parts[1] || '-'}, laporan: ${(existing?.reports || 1)}).\nCatatan: ini registry lokal bot, bukan daftar publik.`)
        return
      }
      if (sub === 'cek' || sub === 'info') {
        const num = digitsOnly(args[1] || '')
        if (num.length < 9) { await m.reply('Contoh: .blacklistscammer cek 08123456789'); return }
        const it = store.items.find((x) => x.number === num || x.number.endsWith(num) || num.endsWith(x.number))
        if (!it) { await m.reply(`Nomor ${num} TIDAK ada di blacklist scammer.`); return }
        await m.reply(`⚠️ Nomor ${it.number} ADA di blacklist!\nAlasan: ${it.reason}\nBukti: ${it.proof}\nLaporan: ${it.reports}x`)
        return
      }
      if (sub === 'remove') {
        if (!isAdminLike(m, ctx)) { await m.reply('Menghapus dari blacklist khusus admin grup.'); return }
        const num = digitsOnly(args[1] || '')
        const before = store.items.length
        store.items = store.items.filter((x) => x.number !== num)
        saveJson(SCAM_STORE, store)
        await m.reply(before === store.items.length ? `Nomor ${num} tidak ada di blacklist.` : `Nomor ${num} dihapus dari blacklist.`)
        return
      }
      if (sub === 'stats') {
        await m.reply(`📊 Blacklist scammer: ${store.items.length} nomor tercatat.\nTotal laporan: ${store.items.reduce((a, x) => a + (x.reports || 1), 0)}`)
        return
      }
      if (sub === 'list') {
        if (!store.items.length) { await m.reply('Blacklist scammer masih kosong.'); return }
        await m.reply(`⚠️ Blacklist scammer (${store.items.length}):\n` + store.items.slice(0, 20).map((it) => `• ${it.number} — ${it.reason} (${it.reports}x)`).join('\n'))
        return
      }
      await m.reply('.blacklistscammer add <nomor> | <alasan> | <bukti>\n.blacklistscammer cek <nomor>\n.blacklistscammer list | info <nomor> | remove <nomor> | stats')
      return
    }

    await m.reply('Perintah tidak dikenal.')
  } catch (e) {
    await m.reply(`❌ ${cmd} gagal: ${String(e?.message || e).slice(0, 200)}`)
  }
}

const config = {
  name: 'setgroupdesc',
  alias: [...COMMANDS.slice(1), 'stgr', 'see', 'spp', 'app', 'chk', 'sew', 'sma', 'ntf', 'ntfs', 'grpd', 'gda', 'srd', 'grpc', 'grd', 'rct', 'blr', 'scam'],
  category: 'group',
  description: 'Pengaturan & info grup: nama/deskripsi/ikon/foto grup, persetujuan member, pin, cek link, daftar member, reminder, notif, dashboard, kartu statistik, top member, reaksi, blacklist scammer',
  usage: '.setgroupname <nama> | .setgroupdesc <teks> | .setgrouppp (reply gambar) | .pin (reply pesan) | .checklink <url>',
}
handler.command = [...COMMANDS, "app", "blr", "chk", "gda", "grd", "grpc", "grpd", "ntf", "ntfs", "rct", "scam", "see", "sew", "sma", "spp", "srd", "stgr"]
handler.help = ['setgroupdesc <teks>', 'setgroupicon <emoji>', 'setgroupname <nama baru>', 'setgrouppp (reply gambar)', 'approvalmember on|off', 'pin (reply pesan) [jam]', 'checklink <url>|on|off|status', 'liston', 'sewainfo', 'smartremind <pesan>|list|del <id>|auto on|off', 'notifgantitag on|off', 'notifsholat on|off|now [kota]', 'grupdashboard', 'statscard [text]', 'tam [jumlah]', 'reaction <emoji> (reply pesan)', 'blacklistscammer add|cek|list|info|remove|stats']
handler.tags = ['group']
handler.group = true

module.exports = handler
module.exports.noteGroupActivity = noteGroupActivity
