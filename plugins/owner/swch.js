// Adaptasi dari xorizn-bot (ISC) src/plugins/channel/swch.js untuk wabot-aq
// v2.7.0 (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Posting pembaruan ke Saluran WhatsApp (teks / gambar / video / audio).
// Perubahan:
// - Helper engine xorizn (`lib/channels`, `lib/utils`, `lib/uitext`) TIDAK
//   di-inline: `lib/channels.js` SUDAH ADA di target (di-port Stage 8
//   Batch B dari sumber yang sama, lengkap dengan `pickTarget` +
//   penyimpanan saluran bawaan di lib/channels.json). Plugin ini memakai
//   helper itu langsung — tujuan bisa link/ID di awal perintah ATAU saluran
//   bawaan yang diatur `.setch` (plugins/owner/setch.js, Batch B).
// - `getMedia`/`getQuotedText` dari lib/utils.js sumber diganti
//   `m.quoted.download()` / `m.download()` target (lib/wa/normalize.js).
// - `panel` dari lib/uitext.js sumber diganti teks biasa.
// - Kontrak engine xorizn (`run: { sock, msg, body, prefix, reply }`)
//   ditulis ulang ke kontrak target (`(m, { conn, text, usedPrefix })`);
//   pengiriman memakai raw socket (`conn.sock || conn`, pola
//   plugins/owner/updatechannel.js) karena `newsletterMetadata` tidak ada
//   di wrapper LegacyClient.
// - Owner-only dipertahankan (sumber `owner: true` → `handler.owner = true`).
// Perbedaan dengan fitur target yang sudah ada:
// - plugins/owner/updatechannel.js: hanya teks, hanya ke SATU saluran tetap
//   bot. Plugin ini: teks/media ke saluran ARBITRER yang bot-nya admin
//   (link per perintah, atau saluran bawaan `.setch`).
// - plugins/group/upswgc.js + upswgcv2.js (Stage 1): itu STATUS grup
//   (groupStatusMessageV2), bukan posting saluran — beda.
// Tanpa API, tanpa API key.
// Cek konflik 2026-11-29: `swch`, `postch`, `updatech`, `statusch` BEBAS di
// plugins/ + plugins-foreign/ (`updatechannel`/`kirimupdate` adalah command
// lain, tidak bentrok).
const ch = require('../../lib/channels')

// Ambil teks dari pesan yang di-reply (bila ada)
function getQuotedText(m) {
  const q = m.quoted
  if (!q) return ''
  return q.text || (q.msg && (q.msg.caption || q.msg.text)) || ''
}

let handler = async (m, { conn, text, usedPrefix }) => {
  const sock = (conn && conn.sock) || conn
  if (!sock?.newsletterMetadata || !sock?.sendMessage) {
    return m.reply('Socket bot tidak mendukung saluran (newsletter).')
  }

  const raw = String(text || '')

  try {
    // Kata pertama boleh link/ID saluran; kalau tidak ada, pakai saluran
    // bawaan (.setch). `rest` = sisa teks setelah link (atau seluruh teks
    // bila memakai saluran bawaan).
    const t = await ch.pickTarget(sock, raw)
    const rest = t.rest || ''

    // Media: dari pesan yang di-reply atau dari pesan perintah itu sendiri
    let mediaBuf = null
    let mediaKind = null // 'image' | 'video' | 'audio'
    let mediaMime = ''
    let mediaPtt = false
    const pickMedia = async (src) => {
      if (!src || typeof src.download !== 'function') return false
      const mime = (src.msg && src.msg.mimetype) || src.mimetype || ''
      if (/image/.test(mime) || src.mtype === 'imageMessage') {
        mediaBuf = await src.download()
        mediaKind = 'image'
        mediaMime = mime
        return true
      }
      if (/video/.test(mime) || src.mtype === 'videoMessage') {
        mediaBuf = await src.download()
        mediaKind = 'video'
        mediaMime = mime
        return true
      }
      if (/audio/.test(mime) || src.mtype === 'audioMessage') {
        mediaBuf = await src.download()
        mediaKind = 'audio'
        mediaMime = mime
        mediaPtt = !!(src.msg && src.msg.ptt)
        return true
      }
      return false
    }
    if (m.quoted) await pickMedia(m.quoted)
    if (!mediaBuf) await pickMedia(m)

    let content
    let kind
    if (mediaBuf) {
      if (mediaKind === 'image') [content, kind] = [{ image: mediaBuf, caption: rest }, 'gambar']
      else if (mediaKind === 'video') [content, kind] = [{ video: mediaBuf, caption: rest }, 'video']
      else [content, kind] = [{ audio: mediaBuf, mimetype: mediaMime || 'audio/mpeg', ptt: mediaPtt }, 'audio']
    } else {
      const msgText = rest || getQuotedText(m) || ''
      if (!msgText) {
        return m.reply(
          `📣 *POSTING SALURAN*\n\n` +
          `*Cara pakai:*\n` +
          `${usedPrefix}swch <teks> → posting teks ke saluran bawaan\n` +
          `${usedPrefix}swch <link saluran> <teks> → ke saluran lain\n` +
          `Kirim/reply gambar atau video + ${usedPrefix}swch <caption>\n` +
          `Reply audio + ${usedPrefix}swch → posting audio\n\n` +
          (ch.getCurrent()
            ? `💡 Tujuan saat ini: ${ch.getCurrent().name}`
            : `💡 Atur tujuan dulu: ${usedPrefix}setch <link saluran>`)
        )
      }
      if (msgText.length > 2000) return m.reply('Teks terlalu panjang (maks 2000 karakter).')
      ;[content, kind] = [{ text: msgText }, 'teks']
    }

    ch.assertCanPost(t)
    await sock.sendMessage(t.id, content)
    await m.reply(`✅ Pembaruan (${kind}) terkirim ke saluran *${t.name}*.`)
  } catch (err) {
    console.log(`[CH] swch:`, err.message)
    await m.reply(`❌ ${ch.explain(err)}`)
  }
}

handler.help = ['swch <link saluran> <teks>', 'swch <teks>']
handler.tags = ['owner']
handler.command = /^(swch|postch|updatech|statusch|pdt|stts)$/i
handler.owner = true
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null

module.exports = handler
