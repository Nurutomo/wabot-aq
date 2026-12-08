// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-confess.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-confess.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-confess.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: confesswall (dinding pengakuan anonim per chat),
// confessviral (kirim pesan anonim ke nomor tujuan). Identitas pengirim
// tidak pernah disertakan dalam pesan yang diteruskan.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.confess = db.data.raraOtherFun.confess || {}
      return db.data.raraOtherFun.confess
    }
  } catch {}
  MEM.confess = MEM.confess || {}
  return MEM.confess
}

const COMMANDS = ['confessviral', 'confesswall']
const config = { name: 'confesswall', alias: ['confessviral', 'conl', 'cll'], category: 'fun', description: 'Pengakuan anonim: dinding & kirim ke nomor', usage: 'confesswall <pesan> · confesswall list · confessviral <nomor>|<pesan>' }

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'cll': 'confesswall', 'conl': 'confessviral' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn

  if (cmd === 'confesswall') {
    const key = 'wall:' + m.chat
    const low = text.toLowerCase()
    if (low === 'list' || low === 'lihat' || !text) {
      const wall = st[key] || []
      if (!wall.length) {
        await m.reply(`🤫 *CONFESS WALL*\n\nDinding ini masih kosong.\n\nTulis pengakuan anonim: ${p}confesswall <pesanmu>\nLihat dinding: ${p}confesswall list\n\n_Namamu tidak pernah ditampilkan._`)
        return
      }
      const lines = wall.slice(-10).map((w, i) => `${wall.length - Math.min(10, wall.length) + i + 1}. "${w.text}" — ${w.time}`).join('\n\n')
      await m.reply(`🤫 *CONFESS WALL* (${wall.length} pengakuan)\n\n${lines}`)
      return
    }
    if (text.length > 500) { await m.reply('🤫 Pengakuan maksimal 500 karakter ya.'); return }
    st[key] = st[key] || []
    const now = new Date(Date.now() + 7 * 3600 * 1000)
    const time = `${String(now.getUTCDate()).padStart(2, '0')}/${String(now.getUTCMonth() + 1).padStart(2, '0')} ${String(now.getUTCHours()).padStart(2, '0')}:${String(now.getUTCMinutes()).padStart(2, '0')}`
    st[key].push({ text, time })
    if (st[key].length > 100) st[key] = st[key].slice(-100)
    await m.reply(`🤫 Pengakuanmu sudah ditempel di dinding secara anonim.\n\n"${text}"\n\nLihat dinding: ${p}confesswall list`)
    return
  }

  if (cmd === 'confessviral') {
    const parts = text.split('|').map((s) => s.trim())
    if (parts.length < 2 || !parts[0] || !parts[1]) {
      await m.reply(`📩 *CONFESS VIRAL*\n\nKirim pesan anonim ke nomor tujuan.\n\nCara: ${p}confessviral <nomor>|<pesan>\nContoh: ${p}confessviral 6281234567890|Aku suka kamu sejak lama\n\n_Nomormu tidak akan diketahui penerima. Jangan dipakai untuk mengganggu, mengancam, atau menipu._`)
      return
    }
    const num = parts[0].replace(/[^0-9]/g, '').replace(/^0/, '62')
    const msg = parts[1]
    if (num.length < 9 || num.length > 15 || msg.length > 500) { await m.reply('❌ Nomor tidak valid atau pesan terlalu panjang (maks 500 karakter).'); return }
    if (!sock?.sendMessage) { await m.reply('❌ Bot tidak bisa mengirim pesan saat ini.'); return }
    const jid = num + '@s.whatsapp.net'
    try {
      await sock.sendMessage(jid, { text: `📩 *PESAN ANONIM*\n\n"${msg}"\n\n_Pesan ini dikirim anonim lewat bot. Balas bukan ke nomor ini — pengirim tidak diketahui._` })
      await m.reply(`✅ Pesan anonim terkirim ke ${num}.`)
    } catch (e) { await m.reply(`❌ Gagal mengirim: ${e?.message || e}`) }
    return
  }

  await m.reply(`🤫 *CONFESS*\n\n${p}confesswall <pesan> — tempel pengakuan anonim di dinding chat ini\n${p}confesswall list — lihat dinding\n${p}confessviral <nomor>|<pesan> — kirim pesan anonim ke nomor tujuan`)
}

handler.command = [...COMMANDS, "cll", "conl"]
handler.help = ['confesswall <pesan>', 'confesswall list', 'confessviral <nomor>|<pesan>']
handler.tags = ['fun']

module.exports = handler