// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-user.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-user.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-user.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: profileuser (user/profile.js) — kartu profil dari data
// user bot (nama, level dari exp, money, limit, tanggal daftar) + avatar via
// ui-avatars.com (publik); transferlimit (user/transferlimit.js) — transfer
// limit antar user, biaya admin 5%, minimal 10; scamreport
// (tools/scamreport.js) — lapor/cek/list nomor penipu (data lokal bot);
// virtualcheck (tools/virtualcheck.js) — cek nomor virtual/VOIP dari prefix
// (tabel prefix ditulis sendiri dari pengetahuan umum operator Indonesia).
// Ditulis dari nol.
const MEM = (globalThis.__raraOtherTools || (globalThis.__raraOtherTools = {}))
function store() {
  try {
    const d = global.db && global.db.data
    if (d && typeof d === 'object') {
      if (!d.raraOtherTools || typeof d.raraOtherTools !== 'object') d.raraOtherTools = {}
      return d.raraOtherTools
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
const esc = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()
const phone = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')
const fmtRp = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID')
const fmtNum = (n) => Number(n || 0).toLocaleString('id-ID')
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
function dbUser(jid) {
  try {
    const users = global.db?.data?.users
    if (users && users[jid]) return users[jid]
  } catch {}
  return null
}
function pickTarget(m, ctx) {
  const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
  if (men.length) return men[0]
  const q = m.quoted
  if (q && q.sender) return q.sender
  const mm = String(ctx.text || '').match(/@?(\d{8,16})/)
  if (mm) return mm[1] + '@s.whatsapp.net'
  return m.sender
}
const VIRTUAL_PREFIX = {
  '62851': 'Telkomsel (prefix virtual/cloud)', '62852': 'Telkomsel (prefix virtual/cloud)',
  '62853': 'Indosat (prefix virtual/cloud)', '62854': 'Indosat (prefix virtual/cloud)',
  '62855': 'Indosat (prefix virtual/cloud)', '62856': 'Indosat (prefix virtual/cloud)'
}
const OPERATOR_PREFIX = {
  '62811': 'Telkomsel', '62812': 'Telkomsel', '62813': 'Telkomsel', '62821': 'Telkomsel', '62822': 'Telkomsel', '62823': 'Telkomsel', '62852': 'Telkomsel',
  '62814': 'Indosat', '62815': 'Indosat', '62816': 'Indosat', '62855': 'Indosat', '62856': 'Indosat', '62857': 'Indosat', '62858': 'Indosat',
  '62817': 'XL', '62818': 'XL', '62819': 'XL', '62859': 'XL', '62877': 'XL', '62878': 'XL',
  '62838': 'Axis', '62831': 'Axis', '62832': 'Axis', '62833': 'Axis',
  '62896': 'Tri', '62897': 'Tri', '62898': 'Tri', '62899': 'Tri', '62895': 'Tri',
  '62881': 'Smartfren', '62882': 'Smartfren', '62883': 'Smartfren', '62884': 'Smartfren', '62885': 'Smartfren', '62886': 'Smartfren'
}

const config = {
  name: 'profileuser',
  alias: ['profileuser', 'transferlimit', 'scamreport', 'virtualcheck', 'prr', 'trt', 'scm', 'vir'],
  category: 'other',
  description: 'Profil user, transfer limit, lapor scam, cek nomor virtual',
  usage: '.profileuser [@user] | .transferlimit @tag <jumlah> | .scamreport <nomor> <laporan>|cek <nomor>|list | .virtualcheck <nomor>'
}

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'prr': 'profileuser', 'scm': 'scamreport', 'trt': 'transferlimit', 'vir': 'virtualcheck' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  let cmd = String(ctx.command || m.command || '').toLowerCase()
  cmd = _ALIASMAP[cmd] || cmd; // [Fase 3 Fix-F] normalisasi alias (m.command)
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.scam) s.scam = { reports: [] }

  if (cmd === 'profileuser') {
    const target = pickTarget(m, ctx)
    const user = dbUser(target) || {}
    const nm = user.name || (target === m.sender ? (m.pushName || phone(target)) : phone(target))
    const exp = Number(user.exp || 0)
    const level = Math.floor(exp / 1000) + 1
    const expInLevel = exp % 1000
    const registered = user.registeredAt ? new Date(user.registeredAt).toLocaleDateString('id-ID') : (user.registered ? 'Ya' : 'Belum terdaftar')
    const caption = '👤 *Profil: ' + nm + '*\n\n'
      + 'Nomor: ' + phone(target) + '\n'
      + 'Terdaftar: ' + registered + '\n'
      + 'Level: ' + level + ' (EXP ' + fmtNum(exp) + ', ' + expInLevel + '/1000 ke level berikutnya)\n'
      + 'Money: ' + fmtRp(user.money || 0) + '\n'
      + 'Limit: ' + fmtNum(user.limit || 0) + '\n'
      + 'Premium: ' + (user.premium ? 'Ya' : 'Tidak')
    const sock = getSock(m, ctx)
    if (sock) {
      try {
        const avatarUrl = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(nm) + '&background=random&size=256'
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), 10000)
        const res = await fetch(avatarUrl, { signal: ctrl.signal }).finally(() => clearTimeout(timer))
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer())
          if (buf.length > 1000) {
            await sock.sendMessage(m.chat, { image: buf, caption }, { quoted: m })
            return null
          }
        }
      } catch {}
    }
    return m.reply(caption)
  }

  if (cmd === 'transferlimit') {
    const target = pickTarget(m, ctx)
    const amount = Number(text.split(/\s+/).filter((x) => /^\d+$/.test(x)).pop() || 0)
    const MIN_TRANSFER = 10
    const FEE = 0.05
    if (!target || target === m.sender) return m.reply('💳 *Transfer Limit*\n\nTag atau reply user yang mau dikasih limit.\n\nUsage: `' + p + 'transferlimit @tag <jumlah>`\nContoh: `' + p + 'transferlimit @user 50`\n\nMinimal transfer: ' + MIN_TRANSFER + ' limit\nBiaya admin: 5%')
    if (!amount || amount < MIN_TRANSFER) return m.reply('💳 Jumlah minimal transfer: *' + MIN_TRANSFER + ' limit*\n\nContoh: `' + p + 'transferlimit @user 50`')
    const sender = dbUser(m.sender)
    const receiver = dbUser(target)
    const senderLimit = Number(sender?.limit || 0)
    if (senderLimit < amount) return m.reply('💳 *Transfer Limit*\n\nLimit kamu tidak cukup.\nSisa limit: *' + fmtNum(senderLimit) + '*\nButuh: *' + fmtNum(amount) + '*')
    const fee = Math.ceil(amount * FEE)
    const received = amount - fee
    if (sender) sender.limit = senderLimit - amount
    if (receiver) receiver.limit = Number(receiver.limit || 0) + received
    else {
      try {
        if (global.db?.data?.users) global.db.data.users[target] = { ...(global.db.data.users[target] || {}), limit: received }
      } catch {}
    }
    saveDb()
    const sock = getSock(m, ctx)
    if (sock) { try { await sock.sendMessage(m.chat, { text: received + ' Limit terpakai' }) } catch {} }
    return m.reply('💳 *Transfer Limit*\n\n@' + phone(m.sender) + ' → @' + phone(target) + '\nJumlah: ' + fmtNum(amount) + ' limit\nBiaya admin (5%): ' + fmtNum(fee) + '\nDiterima: *' + fmtNum(received) + ' limit*\nSisa limit kamu: ' + fmtNum(senderLimit - amount), { mentions: [m.sender, target] })
  }

  if (cmd === 'scamreport') {
    const parts = text.split(/\s+/)
    const sub = (parts[0] || '').toLowerCase()
    if (sub === 'cek') {
      const num = (parts[1] || '').replace(/[^0-9]/g, '')
      if (!num || num.length < 9) return m.reply('🚨 *Scam Report*\n\nNomor tidak valid!\n\nContoh: ' + p + 'scamreport cek 6281234567890')
      const hits = s.scam.reports.filter((r) => r.number === num)
      if (!hits.length) return m.reply('🚨 *Scam Report*\n\nNomor ' + num + ' belum ada laporan.\n\n_Hasil hanya dari laporan pengguna bot ini._')
      const lines = hits.map((r, i) => (i + 1) + '. ' + r.report + '\n   Oleh: ' + (r.reporterName || r.reporter) + ' | ' + new Date(r.date).toLocaleDateString('id-ID'))
      return m.reply('🚨 *Scam Report — ' + num + '*\n\n⚠️ Nomor ini dilaporkan ' + hits.length + 'x sebagai penipu:\n\n' + lines.join('\n'))
    }
    if (sub === 'list') {
      if (!s.scam.reports.length) return m.reply('🚨 *Scam Report*\n\nBelum ada laporan. Jadilah yang pertama lapor!\n' + p + 'scamreport <nomor> <laporan>')
      const lines = s.scam.reports.slice(-10).reverse().map((r, i) => (i + 1) + '. ' + r.number + ' — ' + r.report.slice(0, 60) + ' (' + new Date(r.date).toLocaleDateString('id-ID') + ')')
      return m.reply('🚨 *Scam Report — Terbaru*\n\n' + lines.join('\n'))
    }
    if (sub === 'saya' || sub === 'my') {
      const mine = s.scam.reports.filter((r) => r.reporter === m.sender)
      if (!mine.length) return m.reply('🚨 Kamu belum pernah lapor nomor penipu.')
      const lines = mine.map((r, i) => (i + 1) + '. ' + r.number + ' — ' + r.report.slice(0, 60) + ' (' + new Date(r.date).toLocaleDateString('id-ID') + ')')
      return m.reply('🚨 *Laporan Kamu*\n\n' + lines.join('\n'))
    }
    const num = (parts[0] || '').replace(/[^0-9]/g, '')
    const report = parts.slice(1).join(' ')
    if (!num || num.length < 9) return m.reply('🚨 *Scam Report*\n\nNomor tidak valid!\n\nContoh: ' + p + 'scamreport 6281234567890 Penipu jualan palsu')
    if (!report) return m.reply('🚨 *Scam Report*\n\nJelaskan penipuannya!\n\nContoh: ' + p + 'scamreport 6281234567890 Kiriman gak dikirim')
    if (s.scam.reports.some((r) => r.number === num && r.reporter === m.sender)) return m.reply('🚨 Kamu sudah pernah lapor nomor ini!')
    s.scam.reports.push({ number: num, report, reporter: m.sender, reporterName: m.pushName || phone(m.sender), date: Date.now() })
    saveDb()
    return m.reply('🚨 *Scam Report*\n\nLaporanmu dicatat:\nNomor: ' + num + '\nLaporan: ' + report + '\n\nTerima kasih sudah membantu komunitas!')
  }

  if (cmd === 'virtualcheck') {
    const num = text.replace(/[^0-9]/g, '')
    if (!num || num.length < 9) return m.reply('📱 *Virtual Check*\n\nMasukkan nomor HP.\n\nContoh: ' + p + 'virtualcheck 6281234567890')
    const norm = num.startsWith('0') ? '62' + num.slice(1) : num.startsWith('8') ? '62' + num : num
    const prefix5 = norm.slice(0, 5)
    const virt = VIRTUAL_PREFIX[prefix5]
    const op = OPERATOR_PREFIX[prefix5] || 'Tidak dikenal'
    const lines = [
      'Nomor: ' + norm,
      'Operator (prefix): ' + op,
      virt ? '⚠️ Prefix ini sering dipakai layanan nomor virtual/cloud — risiko: TINGGI' : '✅ Prefix bukan daftar nomor virtual yang umum — risiko: RENDAH',
      '',
      '_Cek berbasis prefix saja — bukan verifikasi pasti. Nomor virtual bisa memakai prefix apa pun._'
    ]
    return m.reply('📱 *Virtual Check*\n\n' + lines.join('\n'))
  }

  return m.reply('👤 *User Tools*\n\n' + p + 'profileuser [@user]\n' + p + 'transferlimit @tag <jumlah>\n' + p + 'scamreport <nomor> <laporan> | cek <nomor> | list\n' + p + 'virtualcheck <nomor>')
}

handler.command = ['profileuser', 'transferlimit', 'scamreport', 'virtualcheck', 'prr', 'scm', 'trt', 'vir']
handler.help = ['profileuser [@user]', 'transferlimit @tag <jumlah>', 'scamreport <nomor> <laporan>', 'virtualcheck <nomor>']
handler.tags = ['other']
module.exports = handler