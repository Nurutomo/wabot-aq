// Migrated from plugins-foreign/rara-rewrite/rara-otherFun-anon.js (Fase 7 rewrite) — ESM->CJS 2026-11-30.
// Original file: plugins-foreign/rara-rewrite/rara-otherFun-anon.js
'use strict'

// [Fase 7 Rewrite 2026-11-29] rara-otherFun-anon.js — ORIGINAL rewrite (bukan salinan Rara-AI).
// Perilaku referensi: vibychatanonymouschat (chat anonim 1-on-1) & chatiblobby
// (lobby anonim multi-user pakai nickname). Keterbatasan adaptasi: plugin asing
// tidak mendapat hook pesan biasa, jadi pesan diteruskan lewat perintah
// (.anonchat <pesan> / .chatib <pesan>), bukan lewat chat bebas. Sesi kedaluwarsa
// 1 jam tanpa aktivitas. Hanya di DM (privasi), nomor tidak pernah ditampilkan.
const MEM = {}
function store() {
  try {
    const db = global.db
    if (db?.data) {
      db.data.raraOtherFun = db.data.raraOtherFun || {}
      db.data.raraOtherFun.anon = db.data.raraOtherFun.anon || {}
      return db.data.raraOtherFun.anon
    }
  } catch {}
  MEM.anon = MEM.anon || {}
  return MEM.anon
}
const HOUR = 3600 * 1000
function isDM(m) {
  const chat = String(m.chat || '')
  return !m.isGroup && !chat.endsWith('@g.us')
}
function cleanAnon(st) {
  const now = Date.now()
  st.waiting = (st.waiting || []).filter((x) => now - x.ts < HOUR)
  st.sessions = st.sessions || {}
  for (const [k, s] of Object.entries(st.sessions)) {
    if (now - s.ts > HOUR) { delete st.sessions[s.a]; delete st.sessions[s.b] }
  }
  st.lobby = st.lobby || {}
  for (const [k, v] of Object.entries(st.lobby)) {
    if (now - v.ts > HOUR) delete st.lobby[k]
  }
}
function partnerOf(st, jid) {
  const s = (st.sessions || {})[jid]
  return s ? (s.a === jid ? s.b : s.a) : null
}

const ANON_CMDS = ['anonchat', 'anonymouschat', 'chatanon', 'chatibanonymouschat', 'chatibskip', 'chatibstop', 'chatrandom', 'skipanon', 'stopanon', 'temanchat', 'vibychatanonymouschat', 'vibychatskip', 'vibychatstop']
const LOBBY_CMDS = ['anonymouslobby', 'chatib', 'chatibleave', 'chatiblist', 'chatiblobby', 'chatibnick', 'leavechatib', 'lobbyanon']
const COMMANDS = [...ANON_CMDS, ...LOBBY_CMDS]
const config = { name: 'vibychatanonymouschat', alias: [...COMMANDS.slice(1), 'ano', 'anon', 'chtn', 'chp', 'cop', 'cham', 'ski', 'stpn', 'tema', 'vib', 'viby', 'vb', 'nn', 'cve', 'chy', 'cck', 'lvc', 'lob'], category: 'fun', description: 'Chat anonim 1-on-1 & lobby anonim (DM only)', usage: 'anonchat · anonchat <pesan> · vibychatskip · vibychatstop · chatiblobby [nama] · chatib <pesan> · chatibnick · chatiblist · chatibleave' }
const SKIP_CMDS = new Set(['vibychatskip', 'chatibskip', 'skipanon'])
const STOP_CMDS = new Set(['vibychatstop', 'chatibstop', 'stopanon'])
const START_CMDS = new Set(ANON_CMDS.filter((c) => !SKIP_CMDS.has(c) && !STOP_CMDS.has(c)))

async function handler(m, ctx = {}) {
  // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
  const _ALIASMAP = { 'ano': 'anonchat', 'anon': 'anonymouschat', 'cck': 'chatibnick', 'cham': 'chatrandom', 'chp': 'chatibskip', 'chtn': 'chatanon', 'chy': 'chatiblobby', 'cop': 'chatibstop', 'cve': 'chatibleave', 'lob': 'lobbyanon', 'lvc': 'leavechatib', 'nn': 'anonymouslobby', 'ski': 'skipanon', 'stpn': 'stopanon', 'tema': 'temanchat', 'vb': 'vibychatstop', 'vib': 'vibychatanonymouschat', 'viby': 'vibychatskip' };
  if (ctx && ctx.command) ctx.command = _ALIASMAP[ctx.command] || ctx.command;
  const p = ctx.usedPrefix || ctx.prefix || '.'
  const cmd = String(ctx.command || '').toLowerCase()
  const text = String(ctx.text || '').trim()
  const st = store()
  cleanAnon(st)
  const sock = ctx.sock || ctx.conn?.sock || ctx.conn
  const me = m.sender

  // ---- lobby ----
  if (LOBBY_CMDS.includes(cmd)) {
    if (!isDM(m)) { await m.reply('🤫 Chatib lobby cuma bisa dipakai di DM bot ya — biar privat.'); return }
    st.lobby = st.lobby || {}
    if (cmd === 'chatiblist') {
      const members = Object.entries(st.lobby)
      if (!members.length) { await m.reply('👥 *CHATIB LOBBY*\n\nLobby masih kosong. Masuk dengan ' + p + 'chatiblobby [nama]'); return }
      await m.reply(`👥 *CHATIB LOBBY* (${members.length} online)\n\n${members.map(([jid, v]) => `• ${v.nick}`).join('\n')}\n\n_Kirim pesan: ${p}chatib <pesan>_`)
      return
    }
    if (cmd === 'chatibnick') {
      const cur = st.lobby[me]
      if (!cur) { await m.reply(`Masuk lobby dulu: ${p}chatiblobby [nama]`); return }
      const nick = text.split(/\s+/)[0]
      if (!nick || nick.length > 20) { await m.reply(`Cara: ${p}chatibnick <nama baru> (maks 20 karakter)`); return }
      if (Object.entries(st.lobby).some(([jid, v]) => jid !== me && v.nick.toLowerCase() === nick.toLowerCase())) { await m.reply(`❌ Nickname "${nick}" sudah dipakai orang lain.`); return }
      cur.nick = nick
      await m.reply(`✅ Nickname kamu sekarang: *${nick}*`)
      return
    }
    if (cmd === 'chatibleave' || cmd === 'leavechatib') {
      if (st.lobby[me]) { delete st.lobby[me]; await m.reply('👋 Kamu keluar dari lobby. Sampai jumpa!'); }
      else await m.reply('Kamu belum masuk lobby.')
      return
    }
    if (cmd === 'chatib') {
      const cur = st.lobby[me]
      if (!cur) { await m.reply(`Masuk lobby dulu: ${p}chatiblobby [nama]`); return }
      if (!text) { await m.reply(`Cara: ${p}chatib <pesan>\n\nPesanmu akan disiarkan ke semua member lobby sebagai *${cur.nick}* (nomor disembunyikan).`); return }
      cur.ts = Date.now()
      const others = Object.keys(st.lobby).filter((j) => j !== me)
      let sent = 0
      for (const jid of others) {
        try { await sock.sendMessage(jid, { text: `👥 [Lobby] *${cur.nick}*: ${text}` }); sent++ } catch {}
      }
      await m.reply(`✅ Pesanmu disiarkan ke ${sent} member lobby sebagai *${cur.nick}*.`)
      return
    }
    // join lobby
    const nick = text.split(/\s+/)[0] || ('Anon' + String(me.split('@')[0]).slice(-4))
    if (Object.entries(st.lobby).some(([jid, v]) => jid !== me && v.nick.toLowerCase() === nick.toLowerCase())) {
      await m.reply(`❌ Nickname "${nick}" sudah dipakai. Coba nama lain: ${p}chatiblobby <nama lain>`)
      return
    }
    st.lobby[me] = { nick, ts: Date.now() }
    const count = Object.keys(st.lobby).length
    await m.reply(`👥 *CHATIB LOBBY*\n\nSelamat datang, *${nick}*! Ada ${count} orang di lobby.\n\nKirim pesan: ${p}chatib <pesan>\nGanti nama: ${p}chatibnick <nama>\nLihat member: ${p}chatiblist\nKeluar: ${p}chatibleave\n\n_Nomormu tidak pernah ditampilkan ke member lain. Sesi kedaluwarsa setelah 1 jam tanpa aktivitas._`)
    return
  }

  // ---- anon 1-on-1 ----
  if (!isDM(m)) { await m.reply('🤫 Chat anonim cuma bisa dipakai di DM bot ya — chat pribadi bot biar privat.'); return }
  if (STOP_CMDS.has(cmd)) {
    const partner = partnerOf(st, me)
    if (partner) {
      delete st.sessions[me]; delete st.sessions[partner]
      try { await sock.sendMessage(partner, { text: '👋 Partner anonimmu mengakhiri sesi chat.' }) } catch {}
    }
    st.waiting = (st.waiting || []).filter((x) => x.jid !== me)
    await m.reply('👋 Kamu keluar dari chat anonim. Ketik ' + p + 'anonchat untuk mencari partner baru.')
    return
  }
  if (SKIP_CMDS.has(cmd)) {
    const partner = partnerOf(st, me)
    if (partner) {
      delete st.sessions[me]; delete st.sessions[partner]
      try { await sock.sendMessage(partner, { text: '⏭️ Partner anonimmu beralih (skip). Kamu kembali ke daftar tunggu.' }) } catch {}
      st.waiting = st.waiting || []
      if (!st.waiting.some((x) => x.jid === partner)) st.waiting.push({ jid: partner, ts: Date.now() })
    }
    st.waiting = (st.waiting || []).filter((x) => x.jid !== me)
    await m.reply('⏭️ Sesi diputus. Mencari partner baru — ketik ' + p + 'anonchat untuk masuk daftar tunggu.')
    return
  }
  if (START_CMDS.has(cmd)) {
    // .anonchat <pesan> = relay bila sudah punya sesi
    const partner = partnerOf(st, me)
    if (partner && text) {
      const s = st.sessions[me]
      s.ts = Date.now()
      try {
        await sock.sendMessage(partner, { text: `🤫 [Anonim]: ${text}` })
        await m.reply('✅ Pesan terkirim ke partner anonimmu.')
      } catch (e) { await m.reply(`❌ Gagal meneruskan: ${e?.message || e}`) }
      return
    }
    if (partner) { await m.reply(`🤫 Kamu sedang terhubung dengan partner anonim.\n\nKirim pesan: ${p}anonchat <pesan>\nGanti partner: ${p}vibychatskip\nAkhiri: ${p}vibychatstop`); return }
    st.waiting = st.waiting || []
    if (st.waiting.some((x) => x.jid === me)) { await m.reply('⏳ Kamu sudah ada di daftar tunggu. Tunggu partner ditemukan...'); return }
    const other = st.waiting.find((x) => x.jid !== me)
    if (other) {
      st.waiting = st.waiting.filter((x) => x.jid !== other.jid)
      st.sessions = st.sessions || {}
      st.sessions[me] = { a: me, b: other.jid, ts: Date.now() }
      st.sessions[other.jid] = { a: me, b: other.jid, ts: Date.now() }
      try { await sock.sendMessage(other.jid, { text: `🎉 Partner anonim ditemukan!\n\nKirim pesan: ${p}anonchat <pesan>\nGanti partner: ${p}vibychatskip\nAkhiri: ${p}vibychatstop` }) } catch {}
      await m.reply(`🎉 Partner anonim ditemukan!\n\nKirim pesan: ${p}anonchat <pesan>\nGanti partner: ${p}vibychatskip\nAkhiri: ${p}vibychatstop\n\n_Nomormu tidak ditampilkan ke partner._`)
    } else {
      st.waiting.push({ jid: me, ts: Date.now() })
      await m.reply('⏳ Kamu masuk daftar tunggu chat anonim. Saat ada partner, bot akan memberitahumu.\n\nBatalkan: ' + p + 'vibychatstop')
    }
    return
  }

  await m.reply(`🤫 *CHAT ANONIM (DM only)*\n\n${p}anonchat — cari partner anonim\n${p}anonchat <pesan> — kirim pesan ke partner\n${p}vibychatskip — ganti partner\n${p}vibychatstop — akhiri sesi\n\n*CHATIB LOBBY*\n${p}chatiblobby [nama] — masuk lobby\n${p}chatib <pesan> — siarkan ke lobby\n${p}chatiblist — lihat member\n${p}chatibleave — keluar lobby`)
}

handler.command = [...COMMANDS, "ano", "anon", "cck", "cham", "chp", "chtn", "chy", "cop", "cve", "lob", "lvc", "nn", "ski", "stpn", "tema", "vb", "vib", "viby"]
handler.help = ['anonchat', 'anonchat <pesan>', 'vibychatskip', 'vibychatstop', 'chatiblobby [nama]', 'chatib <pesan>', 'chatiblist', 'chatibleave']
handler.tags = ['fun']

module.exports = handler