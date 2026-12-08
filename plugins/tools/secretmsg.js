// Migrated from plugins-foreign/rara-rewrite/rara-otherTools-secretmsg.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherTools-secretmsg.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherTools-secretmsg.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: secretmsg (plugins/smart/secretmsg.js) — kirim pesan
// anonim ke pengguna lain; penerima cek inbox, baca, dan tebak pengirim
// (maks. 3 tebakan). Pesan kasar ditolak. Penyimpanan di global.db bot
// (fallback memori proses). Implementasi ditulis dari nol.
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
function getSock(m, ctx) { return ctx?.sock || ctx?.conn?.sock || (ctx?.conn && typeof ctx.conn.sendMessage === 'function' ? ctx.conn : null) }
const BAD = ['anjing', 'bangsat', 'bajingan', 'tolol', 'goblok', 'kampret', 'kontol', 'memek', 'ngentot', 'jancuk', 'babi']
const TYPES = ['manis', 'lucu', 'misterius', 'semangat']

const config = {
  name: 'secretmsg',
  alias: ['secretmsg', 'sec'],
  category: 'other',
  description: 'Pesan anonim: kirim, inbox, baca, tebak pengirim',
  usage: '.secretmsg send @target <pesan> | .secretmsg inbox | .secretmsg read <id> | .secretmsg guess <id> @target | .secretmsg clear'
}

async function handler(m, ctx = {}) {
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const text = esc(ctx.text ?? '')
  const s = store()
  if (!s.secretmsg) s.secretmsg = { inbox: {}, seq: 0 }
  const box = s.secretmsg
  const [sub, ...rest] = text.split(' ')
  const subLower = (sub || '').toLowerCase()
  const HELP = '🤫 *SecretMsg*\n\n' + p + 'secretmsg send @target <pesan> — kirim anonim (3-300 karakter)\n' + p + 'secretmsg inbox — lihat pesan masuk\n' + p + 'secretmsg read <id> — baca pesan\n' + p + 'secretmsg guess <id> @target — tebak pengirim (maks. 3x)\n' + p + 'secretmsg clear — hapus inbox'

  if (!subLower || subLower === 'help' || subLower === 'menu') return m.reply(HELP)

  if (subLower === 'send') {
    const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
    let target = men[0] || null
    let msg = ''
    if (!target) {
      const mm = rest.join(' ').match(/@?(\d{8,16})/)
      if (mm) { target = mm[1] + '@s.whatsapp.net'; msg = rest.join(' ').replace(mm[0], '').trim() }
    } else {
      msg = rest.join(' ').replace(/@\d{8,16}/, '').trim()
    }
    if (!target) return m.reply('🤫 Tag penerima dulu.\n\nContoh: ' + p + 'secretmsg send @teman kamu keren hari ini')
    if (target === m.sender) return m.reply('🤫 Tidak bisa kirim ke diri sendiri!')
    if (msg.length < 3) return m.reply('🤫 Pesan minimal 3 karakter.')
    if (msg.length > 300) return m.reply('🤫 Maksimal 300 karakter.')
    if (BAD.some((w) => msg.toLowerCase().includes(w))) return m.reply('🤫 Pesan mengandung kata kasar. Tidak dikirim.')
    const id = ++box.seq
    if (!box.inbox[target]) box.inbox[target] = []
    const type = TYPES[id % TYPES.length]
    box.inbox[target].push({ id, from: m.sender, text: msg, type, ts: Date.now(), read: false, guessed: false, guessCount: 0 })
    saveDb()
    const sock = getSock(m, ctx)
    if (sock) {
      try { await sock.sendMessage(target, { text: '🤫 *SecretMsg — Pesan Anonim*\n\n"' + msg + '"\n\nType: ' + type + '\nCek dengan: ' + p + 'secretmsg inbox' }, { quoted: null }) } catch {}
    }
    return m.reply('🤫 Pesan anonim terkirim ke @' + phone(target) + '!\nType: ' + type + '\n\nPenerima bisa cek dengan: ' + p + 'secretmsg inbox', { mentions: [target] })
  }

  if (subLower === 'inbox') {
    const list = box.inbox[m.sender] || []
    if (!list.length) return m.reply('🤫 Inbox kosong nih, belum ada pesan anonim.')
    const lines = list.slice(-5).map((x) => '#' + x.id + ' [' + x.type + '] ' + (x.read ? '✓' : '●') + ' ' + x.text.slice(0, 50) + (x.text.length > 50 ? '...' : '') + ' (' + new Date(x.ts).toLocaleDateString('id-ID') + ')')
    return m.reply('🤫 *SecretMsg Inbox*\n\n' + lines.join('\n') + '\n\nBaca: ' + p + 'secretmsg read <id>')
  }

  if (subLower === 'read') {
    const id = parseInt(rest[0], 10)
    const list = box.inbox[m.sender] || []
    const msg = list.find((x) => x.id === id)
    if (!msg) return m.reply('🤫 Pesan tidak ditemukan.')
    msg.read = true
    saveDb()
    return m.reply('🤫 *SecretMsg #' + msg.id + '*\n\n"' + msg.text + '"\n\nType: ' + msg.type + '\nTanggal: ' + new Date(msg.ts).toLocaleDateString('id-ID') + '\n\nTebak pengirim: ' + p + 'secretmsg guess ' + msg.id + ' @target')
  }

  if (subLower === 'guess') {
    const id = parseInt(rest[0], 10)
    const men = Array.isArray(m.mentionedJid) ? m.mentionedJid : []
    const guess = men[0] || null
    const list = box.inbox[m.sender] || []
    const msg = list.find((x) => x.id === id)
    if (!msg) return m.reply('🤫 Pesan tidak ditemukan.')
    if (msg.guessed) return m.reply('🤫 Pesan ini sudah ditebak! Pengirim: @' + phone(msg.from), { mentions: [msg.from] })
    if (!guess) return m.reply('🤫 Format: ' + p + 'secretmsg guess <id> @target')
    msg.guessCount = (msg.guessCount || 0) + 1
    if (guess === msg.from) {
      msg.guessed = true
      saveDb()
      return m.reply('🤫 *BENAR!*\n\nPengirim pesan #' + id + ' adalah @' + phone(msg.from) + '!\nIdentitas terbongkar!', { mentions: [msg.from] })
    }
    if (msg.guessCount >= 3) {
      msg.guessed = true
      saveDb()
      return m.reply('🤫 Kesempatan habis (3/3). Pengirim pesan #' + id + ' adalah @' + phone(msg.from) + '.', { mentions: [msg.from] })
    }
    saveDb()
    return m.reply('🤫 Salah! @' + phone(guess) + ' bukan pengirimnya.\nTebakan: ' + msg.guessCount + '/3', { mentions: [guess] })
  }

  if (subLower === 'clear') {
    box.inbox[m.sender] = []
    saveDb()
    return m.reply('🤫 Inbox sudah kosong.')
  }

  return m.reply(HELP)
}

handler.command = ['secretmsg', 'sec']
handler.help = ['secretmsg send @target <pesan>', 'secretmsg inbox', 'secretmsg read <id>', 'secretmsg guess <id> @target']
handler.tags = ['other']
module.exports = handler