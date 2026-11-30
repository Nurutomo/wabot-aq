// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/owner/remoteleave.js -> plugins/owner/remoteleave.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/zenith/plugins/owner/remoteleave.js — pilih grup untuk bot
// tinggalkan, lewat menu single_select atau ID langsung.
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - operasi grup/relay lewat socket mentah ((sock.sock) || sock, pola target);
//   LegacyClient tidak punya groupFetchAllParticipating/groupLeave/relayMessage.
// - cek owner memakai ctx isOwner (m.isOwner/m.isCreator tidak ada di target);
//   dispatcher juga menegakkan owner via pluginConfig.isOwner.
// Dipasang via adapter ESM (lib/plugin-compat.js); modul {config, handler}
// dinormalkan jadi handler + owner dari pluginConfig.isOwner.
// BELUM terverifikasi live (butuh keluar grup sungguhan).
const { generateWAMessageFromContent } = require('baileys');

const pluginConfig = {
  name: 'remoteleave',
  alias: ['leavegroupbot', 'rmt', 'lvg'],
  category: 'owner',
  description: 'Memilih grup tertentu untuk bot tinggalkan dari satu menu',
  usage: '.remoteleave',
  example: '.remoteleave',
  isOwner: true,
  cooldown: 10,
  energi: 0,
  isEnabled: true,
}

async function handler(m, { sock, text, prefix, isOwner }) {
  if (!isOwner) return m.reply('❌ Fitur ini hanya untuk owner.')
  const raw = (sock && sock.sock) || sock

  try {
    const groups = Object.values(await raw.groupFetchAllParticipating())
    if (!groups.length) return m.reply('❌ Bot tidak terdaftar di grup manapun.')

    const requested = (text || '').trim()
    if (requested) {
      const target = groups.find((g) => g.id === requested)
      if (!target) return m.reply('❌ ID grup tidak ditemukan pada daftar grup bot.')

      await m.reply(`🚪 Meninggalkan *${target.subject || 'grup'}*...`)
      await raw.groupLeave(target.id)
      return
    }

    const rows = groups.slice(0, 100).map((g) => ({
      title: (g.subject || 'Grup').slice(0, 28),
      description: `${(g.participants || []).length} member • ${g.id}`,
      id: `${prefix || '.'}remoteleave ${g.id}`,
    }))

    const sections = []
    for (let i = 0; i < rows.length; i += 10) {
      sections.push({ title: `Grup ${i + 1}–${Math.min(i + 10, rows.length)}`, rows: rows.slice(i, i + 10) })
    }

    const msg = generateWAMessageFromContent(m.chat, {
      viewOnceMessage: {
        message: {
          messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
          interactiveMessage: {
            body: {
              text:
                `🚪 *ʀᴇᴍᴏᴛᴇ ʟᴇᴀᴠᴇ*\n\n` +
                `Total grup: *${groups.length}*\n` +
                `Pilih grup yang ingin ditinggalkan bot.\n\n` +
                `⚠️ *Aksi tidak dapat dibatalkan.*`,
            },
            nativeFlowMessage: {
              buttons: [{
                name: 'single_select',
                buttonParamsJson: JSON.stringify({
                  title: 'PILIH GRUP',
                  sections,
                }),
              }],
            },
          },
        },
      },
    }, { quoted: m }, {})

    await raw.relayMessage(msg.key.remoteJid, msg.message, { messageId: msg.key.id })
  } catch (e) {
    return m.reply(`❌ *Remote leave gagal:* ${String(e.message).slice(0, 180)}`)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
