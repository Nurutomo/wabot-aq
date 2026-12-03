// .upstatusgroup — kirim status ke member grup via WhatsApp Status (status@broadcast)
// teks / gambar / video, support media langsung atau reply/quote.
//
// DIADAPTASI ke Baileys 7 (bot wabot-aq) dari kode sumber lama:
// - import '@adiwajshing/baileys' DIBUANG (paket lama, tidak terpasang;
//   bot pakai paket 'baileys' 7.0.0-rc14). Presence/MessageType tidak dipakai.
// - media diambil via q.download() (cara standar bot), BUKAN q.msgUrl +
//   node-fetch (bot tidak menyimpan msgUrl).
// - partisipan: v.id (Baileys 7: {id, admin}), BUKAN v.jid.
// - 'broadcast: true' DIBUANG (bukan opsi Baileys 7, diabaikan).
// - backgroundColor & font untuk status TEKS dipindah ke OPTIONS (argumen
//   ke-3 sendMessage) — Baileys 7 membacanya dari options, bukan content.
// - statusJidList TETAP DIPAKAI (DIDUKUNG Baileys 7: sendMessage ->
//   relayMessage, aktif saat jid == 'status@broadcast').
// - alias .swgc/.swg DIBUANG (bentrok: .swgc = upswgcv2, .swg = upswgc).
//   Alias baru .upsg (belum dipakai siapa pun).
let fs = require('fs')
let path = require('path')
let { ffmpeg } = require('../../lib/converter')

const STATUS_JID = 'status@broadcast'
// Batas aman WhatsApp
const MAX_IMG = 10 * 1024 * 1024   // 10 MB
const MAX_VID = 60 * 1024 * 1024   // 60 MB

// video status idealnya MP4/H.264, maks 60 detik, maks 60MB
async function toStatusVideo(buffer, ext = 'mp4') {
  return await ffmpeg(buffer, [
    '-t', '60',
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '30',
    '-c:a', 'aac',
    '-b:a', '96k',
    '-movflags', '+faststart'
  ], ext, 'mp4')
}

// gambar di-scale biar aman & ringan
async function toStatusImage(buffer, ext = 'jpg') {
  return await ffmpeg(buffer, [
    '-vf', 'scale=1080:1080:force_original_aspect_ratio=decrease',
    '-q:v', '3'
  ], ext, 'jpg')
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
  // indikator mengetik (pola bot: conn.sock.sendPresenceUpdate)
  try {
    if (conn && conn.sock && typeof conn.sock.sendPresenceUpdate === 'function') {
      await conn.sock.sendPresenceUpdate('composing', m.chat)
    }
  } catch (_) { /* abaikan, kosmetik */ }

  let q = m.quoted ? m.quoted : m
  let type = q.mtype || m.mtype
  // Caption: utamakan argumen setelah perintah (text). Kalau kosong, pakai
  // caption media yang di-reply / dikirim — TAPI buang dulu prefix perintahnya,
  // supaya '.upstatusgroup' polos tidak jadi caption/teks statusnya sendiri.
  let caption = (text || '').trim()
  if (!caption && q.text) {
    caption = String(q.text).replace(new RegExp('^\\' + usedPrefix + command + '\\s*'), '').trim()
  }

  // Ambil list participant buat statusJidList (biar status nyampe ke member grup).
  // Baileys 7: participant = { id, admin, ... } -> pakai v.id.
  // JID grup (m.chat) TIDAK dimasukkan — statusJidList isinya JID orang.
  let listJid = []
  try {
    let meta = await conn.groupMetadata(m.chat)
    listJid = [...new Set(
      (meta.participants || [])
        .map(v => (v && (v.id || v.jid)) || '')
        .filter(v => v && !v.includes('@broadcast'))
    )]
  } catch (e) {
    listJid = [m.sender]
  }

  // statusJidList = opsi sendMessage (diteruskan ke relayMessage; aktif
  // saat jid == 'status@broadcast'). Tanpa ini, status cuma ikut privasi
  // status akun bot, bukan khusus member grup.
  let opts = {
    statusJidList: listJid
  }

  try {
    if (/image|sticker/i.test(type)) {
      let buf = await q.download().catch(() => null)
      if (!buf || !buf.length) throw 'Media tidak ditemukan, kirim ulang / reply gambarnya.'
      if (buf.length > MAX_IMG) throw `Gambar > ${MAX_IMG / 1048576}MB, tolong kompres dulu.`
      let img = await toStatusImage(buf)

      await m.reply('_Mengunggah status gambar..._')
      await conn.sendMessage(STATUS_JID, {
        image: img,
        mimetype: 'image/jpeg',
        caption
      }, opts)
      return m.reply('*✅ Status group terkirim* (gambar)\nCek tab Status WhatsApp-mu.')
    }

    if (/video/i.test(type)) {
      let buf = await q.download().catch(() => null)
      if (!buf || !buf.length) throw 'Media tidak ditemukan, kirim ulang / reply videonya.'
      if (buf.length > MAX_VID) throw `Video > ${MAX_VID / 1048576}MB, trim dulu ya.`
      let vid = await toStatusVideo(buf)

      await m.reply('_Memproses video status (maks 60 detik)..._')
      await conn.sendMessage(STATUS_JID, {
        video: vid,
        mimetype: 'video/mp4',
        caption
      }, opts)
      return m.reply('*✅ Status group terkirim* (video)\nCek tab Status WhatsApp-mu.')
    }

    // === teks ===
    // caption sudah bersih dari prefix perintah (lihat atas); kalau kosong
    // berarti user mengetik '.upstatusgroup' tanpa teks.
    let txt = caption
    if (!txt) throw `*Format salah!*
Contoh:
  ○ ${usedPrefix + command} Halo semua 👋
  ○ kirim/reply gambar + caption ${usedPrefix + command}
  ○ kirim/reply video + caption ${usedPrefix + command}`

    // background acak biar tidak polos.
    // backgroundColor & font HARUS di options (argumen ke-3), bukan di content.
    let bg = Math.floor(Math.random() * 0xFFFFFFFF)

    await conn.sendMessage(STATUS_JID, {
      text: txt
    }, { ...opts, backgroundColor: bg, font: 1 })
    return m.reply('*✅ Status group terkirim* (teks)\nCek tab Status WhatsApp-mu.')
  } catch (e) {
    let msg = typeof e === 'string' ? e : (e && e.message ? e.message : 'Unknown error')
    throw `${msg}`
  }
}

handler.help = ['upstatusgroup *teks|gambar|video*']
handler.tags = ['group']
handler.command = /^(upstatusgroup|upsg)$/i
handler.owner = false
handler.mods = false
handler.premium = false
handler.group = true          // wajib grup
handler.private = false
handler.admin = true          // hanya admin grup
handler.botAdmin = false
handler.limit = false
handler.fail = null
handler.exp = 0

module.exports = handler
