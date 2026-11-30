// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/owner/owner-swgc.js -> plugins/owner/owner-swgc.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/lumen/plugins/owner/owner-swgc.js — kirim status grup (teks/media)
// ke SATU grup pilihan (by nomor dari daftar). Beda dengan .swgcall yang
// siaran ke SEMUA grup.
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - conn.chats target adalah Map (Object.keys gagal) -> daftar grup dari
//   groupFetchAllParticipating() lewat socket mentah; subject langsung dari
//   hasil itu (tanpa fetch metadata per grup).
// - upload/relay lewat socket mentah ((conn.sock) || conn, pola target);
//   pengiriman status memakai pola sendGroupStatus yang sudah ada di target
//   (plugins/owner/swgcall.js: generateWAMessageContent + groupStatusMessageV2).
// - quoted target: mimetype dari m.quoted.mimetype/msg.mimetype; unduh via
//   m.quoted.download() / m.download() (pola target).
// - handler.owner = true dipertahankan dari sumber.
// Dipasang via adapter ESM (lib/plugin-compat.js); export default langsung
// dipakai dispatcher (ctx: conn, text, usedPrefix).
// BELUM terverifikasi live (butuh kirim status sungguhan).
const baileys = require('baileys');
const crypto = require('node:crypto');
const { PassThrough } = require('stream');
const ffmpeg = require('fluent-ffmpeg');

const rawSock = (conn) => (conn && conn.sock) || conn

let handler = async (m, { conn, text }) => {
  const raw = rawSock(conn)
  if (!raw || typeof raw.groupFetchAllParticipating !== 'function') {
    throw 'Socket WhatsApp belum siap (groupFetchAllParticipating tidak tersedia).'
  }
  const allGroups = await raw.groupFetchAllParticipating()
  const groups = Object.keys(allGroups || {})
  const subjects = {}
  for (const id of groups) subjects[id] = (allGroups[id] && allGroups[id].subject) || id

  if (!text) {
    let list = []
    for (let i = 0; i < groups.length; i++) {
      list.push(`${i + 1}. ${subjects[groups[i]]}`)
    }

    return m.reply(`
📢 LIST GRUP

${list.join('\n')}

Contoh:
.swgroup 1|Halo semua

Reply gambar/video/audio:
.swgroup 1
`.trim())
  }

  const parts = text.split('|')
  const nomor = Number(parts[0]?.trim()) - 1

  if (isNaN(nomor) || !groups[nomor]) {
    throw 'Nomor grup tidak valid'
  }

  const target = groups[nomor]
  const quoted = m.quoted || m
  const mime = (quoted && (quoted.mimetype || (quoted.msg && quoted.msg.mimetype))) || ''

  const caption =
    parts.slice(1).join('|').trim() ||
    (quoted && quoted.msg && quoted.msg.caption) ||
    ''

  if (/image|video|audio/.test(mime)) {
    const buffer = await (typeof quoted.download === 'function' ? quoted.download() : m.download()).catch(() => null)

    if (!buffer) throw 'Gagal download media'

    let content = {}

    if (/image/.test(mime)) {
      content = {
        image: buffer,
        caption
      }
    } else if (/video/.test(mime)) {
      content = {
        video: buffer,
        caption
      }
    } else if (/audio/.test(mime)) {
      const vn = await toVN(buffer)

      content = {
        audio: vn,
        ptt: true,
        mimetype: 'audio/ogg; codecs=opus'
      }
    }

    await groupStatus(raw, target, content)
    return m.reply('✅ Status grup berhasil dikirim')
  }

  if (!caption) {
    throw `
Contoh:
.swgroup 1|Halo semua

Atau reply media:
.swgroup 1
`.trim()
  }

  await groupStatus(raw, target, {
    text: caption
  })

  m.reply('✅ Status grup berhasil dikirim')
}

async function groupStatus(sock, jid, content) {
  const inside = await baileys.generateWAMessageContent(content, {
    upload: sock.waUploadToServer.bind(sock)
  })

  const secret = crypto.randomBytes(32)

  const msg = baileys.generateWAMessageFromContent(
    jid,
    {
      messageContextInfo: {
        messageSecret: secret
      },
      groupStatusMessageV2: {
        message: {
          ...inside,
          messageContextInfo: {
            messageSecret: secret
          }
        }
      }
    },
    {}
  )

  await sock.relayMessage(
    jid,
    msg.message,
    {
      messageId: msg.key.id
    }
  )

  return msg
}

async function toVN(buffer) {
  return new Promise((resolve, reject) => {
    const input = new PassThrough()
    const output = new PassThrough()
    const chunks = []

    input.end(buffer)

    ffmpeg(input)
      .noVideo()
      .audioCodec('libopus')
      .format('ogg')
      .on('error', reject)
      .on('end', () => resolve(Buffer.concat(chunks)))
      .pipe(output)

    output.on('data', chunk => chunks.push(chunk))
  })
}

handler.help = ['swgroup']
handler.tags = ['owner']
handler.command = /^(swgroup|swgc2|swgr)$/i

handler.owner = true

module.exports = handler;
