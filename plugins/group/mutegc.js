// Diadaptasi untuk wabot-aq dari HITOSHIMD-V4 (plugins/group/mutegc.js + lib/mutegc.cjs) — lisensi MIT
// Tanggal adaptasi: 2026-11-28
// Adaptasi: helper durasi (parseDuration, fmtDuration) dan logika tutup/buka grup
// ditulis ulang ke kontrak target; state disimpan di global.db.data.chats[].mutegc
// (bukan file JSON terpisah seperti sumber); auto-buka setelah durasi jalan lewat
// interval 15 detik yang dijaga sekali (global._mutegcTimer) memakai global.conn.
// Akses grup lewat sock Baileys mentah (groupSettingUpdate).
'use strict'

function parseDuration(s) {
  const m = String(s || '').trim().toLowerCase().match(/^(\d+)\s*(detik|dtk|s|menit|mnt|m|jam|j|h|hari|d)?$/)
  if (!m) return null
  const n = Number(m[1])
  const u = m[2] || 'm'
  const mult = /^(s|dtk|detik)$/.test(u) ? 1e3 : /^(h|j|jam)$/.test(u) ? 36e5 : /^(d|hari)$/.test(u) ? 864e5 : 6e4
  return n > 0 ? n * mult : null
}

function fmtDuration(ms) {
  const s = Math.round(ms / 1000)
  const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), r = s % 60
  return [d && `${d} hari`, h && `${h} jam`, m && `${m} menit`, !d && !h && !m && `${r} detik`].filter(Boolean).join(' ')
}

function rawSock(conn) {
  return (conn && conn.sock) || conn || (global.conn && global.conn.sock) || global.conn
}

// Buka otomatis grup yang durasi mute-nya sudah habis. Timer dibuat sekali saja
// (penanda di global) supaya reload plugin tidak menumpuk interval.
function ensureTicker() {
  if (global._mutegcTimer) return
  global._mutegcTimer = setInterval(() => {
    try {
      const chats = global.db && global.db.data && global.db.data.chats
      if (!chats) return
      const sock = (global.conn && global.conn.sock) || global.conn
      if (!sock || typeof sock.groupSettingUpdate !== 'function') return
      const now = Date.now()
      for (const [jid, chat] of Object.entries(chats)) {
        if (!chat || !chat.mutegc || !chat.mutegc.until || chat.mutegc.until > now) continue
        sock.groupSettingUpdate(jid, 'not_announcement').then(() => {
          delete chat.mutegc
          return sock.sendMessage(jid, { text: '🔊 *Mute grup selesai.* Grup dibuka kembali, semua member bisa mengirim pesan.' }).catch(() => {})
        }).catch((e) => {
          // Bot bukan admin / grup sudah tidak ada: hapus supaya tidak diulang terus.
          if (/not-authorized|forbidden|item-not-found|403|404/i.test(String((e && e.message) || e))) delete chat.mutegc
          else console.warn('[mutegc] gagal membuka grup', jid, (e && e.message) || e)
        })
      }
    } catch (e) {
      console.warn('[mutegc] tick gagal:', (e && e.message) || e)
    }
  }, 15000)
  if (global._mutegcTimer.unref) global._mutegcTimer.unref()
}
ensureTicker()

let handler = async (m, { conn, text, command, usedPrefix }) => {
  const _ALIASMAP = { 'unm': 'unmutegc' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = rawSock(conn)
  if (!sock || typeof sock.groupSettingUpdate !== 'function') throw 'Socket WhatsApp belum siap.'
  const cmd = String(command).toLowerCase()
  let chat = global.db.data.chats[m.chat]
  if (!chat || typeof chat !== 'object') chat = global.db.data.chats[m.chat] = {}

  if (cmd === 'unmutegc') {
    try {
      await sock.groupSettingUpdate(m.chat, 'not_announcement')
      const was = !!chat.mutegc
      delete chat.mutegc
      return m.reply(was ? '🔊 *Mute grup dihentikan.* Semua member bisa mengirim pesan lagi.' : '🔊 Grup dibuka. Semua member bisa mengirim pesan.')
    } catch (e) {
      throw 'Gagal membuka grup: ' + ((e && e.message) || e)
    }
  }

  const arg = String(text || '').trim()
  let ms = 0
  if (arg) {
    ms = parseDuration(arg)
    if (!ms) throw `Durasi tidak valid.\nContoh: ${usedPrefix}mutegc 30m, ${usedPrefix}mutegc 2h, ${usedPrefix}mutegc 1d\nTanpa durasi = tutup sampai dibuka manual (${usedPrefix}unmutegc).`
    if (ms < 10e3 || ms > 30 * 864e5) throw 'Durasi minimal 10 detik dan maksimal 30 hari.'
  }

  try {
    await sock.groupSettingUpdate(m.chat, 'announcement')
    chat.mutegc = { until: ms ? Date.now() + ms : 0, by: m.sender }
    return m.reply(ms
      ? `🔇 *Grup di-mute selama ${fmtDuration(ms)}.*\nHanya admin yang bisa mengirim pesan. Grup dibuka otomatis setelah waktunya habis, atau ketik ${usedPrefix}unmutegc.`
      : `🔇 *Grup di-mute.*\nHanya admin yang bisa mengirim pesan. Buka dengan ${usedPrefix}unmutegc.`)
  } catch (e) {
    throw 'Gagal me-mute grup: ' + ((e && e.message) || e)
  }
}
handler.help = ['mutegc [durasi]', 'unmutegc']
handler.tags = ['group']
handler.command = /^(mutegc|unmutegc|unm)$/i
handler.group = true
handler.admin = true
handler.botAdmin = true

module.exports = handler
