// Adaptasi dari xorizn-bot (ISC) src/plugins/channel/chmanage.js untuk
// wabot-aq v2.7.0 (Baileys 7) — Stage 8 Batch C (2026-11-29).
// Buat & kelola saluran WhatsApp: .chcreate / .chname / .chdesc / .chpp.
// Perubahan:
// - Helper `lib/channels` sumber TIDAK di-inline: `lib/channels.js` SUDAH
//   ADA di target (di-port Stage 8 Batch B dari sumber yang sama).
//   Plugin ini memakai helper itu langsung (`need`, `normalize`,
//   `pickTarget`, `assertCanPost`, `setCurrent`, `getCurrent`, `explain`).
//   Saluran yang baru dibuat langsung dijadikan saluran bawaan (`.setch`)
//   seperti sumber.
// - `getMedia` dari lib/utils.js sumber diganti `m.quoted.download()` /
//   `m.download()` target (lib/wa/normalize.js).
// - Kontrak engine xorizn (`run: { sock, msg, command, body, prefix,
//   reply }`) ditulis ulang ke kontrak target
//   (`(m, { conn, text, command, usedPrefix })`); pengiriman memakai raw
//   socket (`conn.sock || conn`, pola plugins/owner/updatechannel.js).
// - Owner-only dipertahankan (sumber `owner: true` → `handler.owner = true`).
// - `ch.need()` menjaga bila Baileys target belum punya
//   `newsletterCreate` / `newsletterUpdateName` /
//   `newsletterUpdateDescription` / `newsletterUpdatePicture`.
// Tanpa API, tanpa API key.
// Cek konflik 2026-11-29: `chcreate`, `buatch`, `chname`, `chdesc`, `chpp`
// BEBAS di plugins/ + plugins-foreign/.
const ch = require('../../lib/channels')

// Ambil buffer gambar dari pesan yang di-reply atau pesan perintah itu sendiri
async function getImage(m) {
  const pick = async (src) => {
    if (!src || typeof src.download !== 'function') return null
    const mime = (src.msg && src.msg.mimetype) || src.mimetype || ''
    if (/image/.test(mime) || src.mtype === 'imageMessage') {
      return src.download()
    }
    return null
  }
  if (m.quoted) {
    const buf = await pick(m.quoted)
    if (buf) return buf
  }
  return pick(m)
}

let handler = async (m, { conn, text, command, usedPrefix }) => {
  const _ALIASMAP = { 'chc': 'chcreate' }; // Fase 3 FIX-L: alias pendek -> kata asli
  command = _ALIASMAP[String(command).toLowerCase()] || command;
  const sock = (conn && conn.sock) || conn
  const reply = (t) => m.reply(t)
  const raw = String(text || '')
  const prefix = usedPrefix || '.'

  try {
    if (command === 'chcreate' || command === 'buatch') {
      ch.need(sock, 'newsletterCreate')
      const [name, ...d] = raw.split('|')
      const desc = d.join('|').trim()
      if (!name.trim()) return reply(`Format: ${prefix}chcreate <nama saluran> | <deskripsi>\nContoh: ${prefix}chcreate Info wabot | Pembaruan fitur bot`)
      if (name.trim().length > 100) return reply('Nama saluran maksimal 100 karakter.')
      const md = ch.normalize(await sock.newsletterCreate(name.trim(), desc || undefined))
      if (!md.id) throw new ch.ChannelError('Saluran dibuat, tetapi WhatsApp tidak mengembalikan datanya. Cek di aplikasi.')
      ch.setCurrent({ id: md.id, name: md.name || name.trim(), role: md.role || 'OWNER' })
      return reply(`✅ Saluran dibuat: *${md.name || name.trim()}*\n🆔 ${md.id}${md.invite ? `\n🔗 ${ch.link(md.invite)}` : ''}\nSudah dijadikan saluran bawaan (${prefix}swch, ${prefix}setch).`)
    }

    const t = await ch.pickTarget(sock, raw)
    ch.assertCanPost(t)

    if (command === 'chname') {
      ch.need(sock, 'newsletterUpdateName')
      if (!t.rest) return reply(`Isi nama baru.\nContoh: ${prefix}chname Info wabot`)
      if (t.rest.length > 100) return reply('Nama saluran maksimal 100 karakter.')
      await sock.newsletterUpdateName(t.id, t.rest)
      if (ch.getCurrent()?.id === t.id) ch.setCurrent({ ...ch.getCurrent(), name: t.rest })
      return reply(`✅ Nama saluran diubah menjadi *${t.rest}*.`)
    }
    if (command === 'chdesc') {
      ch.need(sock, 'newsletterUpdateDescription')
      if (!t.rest) return reply(`Isi deskripsi baru.\nContoh: ${prefix}chdesc Pembaruan fitur bot`)
      if (t.rest.length > 500) return reply('Deskripsi maksimal 500 karakter.')
      await sock.newsletterUpdateDescription(t.id, t.rest)
      return reply(`✅ Deskripsi saluran *${t.name}* diperbarui.`)
    }
    // chpp
    ch.need(sock, 'newsletterUpdatePicture')
    const media = await getImage(m)
    if (!media) return reply(`Kirim atau reply sebuah gambar dengan ${prefix}chpp.`)
    await sock.newsletterUpdatePicture(t.id, media)
    return reply(`✅ Foto saluran *${t.name}* diperbarui.`)
  } catch (err) {
    console.log(`[CH] ${command}:`, err.message)
    await reply(`❌ ${ch.explain(err)}`)
  }
}

handler.help = ['chcreate <nama> | <deskripsi>', 'chname <nama>', 'chdesc <teks>', 'chpp (reply foto)']
handler.tags = ['owner']
handler.command = /^(chcreate|buatch|chname|chdesc|chpp|chc)$/i
handler.owner = true
handler.mods = false
handler.premium = false
handler.group = false
handler.private = false
handler.admin = false
handler.botAdmin = false
handler.fail = null

module.exports = handler
