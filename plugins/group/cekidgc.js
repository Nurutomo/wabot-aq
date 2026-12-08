// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/cekidgc.js -> plugins/group/cekidgc.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 16 Batch F 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/group/cekidgc.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Hapus impor config + xorizn-error (tidak ada di target); nama bot 'wabot-aq'.
// - groupGetInviteInfo/groupMetadata/profilePictureUrl via socket Baileys mentah
//   (client.sock) bila ada — LegacyClient tidak punya groupGetInviteInfo.
// - sendButtons (xorizn-baileys) tidak ada -> kirim gambar+caption biasa, atau
//   teks bila tanpa PP. Tombol CTA copy-ID dibuang.
// - Command 'cekidgc' DIPANGKAS: sudah dipakai RYO cekidch.js; 'infogc'/'groupinfo'
//   juga sudah dipakai plugins/group/groupInfo.js. Tersisa groupid/idgc/idgrup.
// - m.react tidak ada di target -> m.react?.(...).
const sharp = require('sharp');
const axios = require('axios');

const pluginConfig = {
  name: 'groupid',
  alias: ['idgc', 'idgrup', 'grod'],
  category: 'group',
  description: 'Cek ID dan info lengkap grup',
  usage: '.cekidgc [link grup]',
  example: '.cekidgc https://chat.whatsapp.com/xxxxx',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  isAdmin: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true
}

const BOT_NAME = 'wabot-aq'

function formatDate (timestamp) {
  if (!timestamp) return '—'
  const d = new Date(
    typeof timestamp === 'number' && timestamp < 1e12
      ? timestamp * 1000
      : timestamp
  )
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function handler (m, { sock, conn }) {
  const client = conn || sock
  const raw = (client && client.sock) || client
  await m.react?.('⏳')

  try {
    const input = m.text?.trim()
    let groupJid = null
    let groupMeta = null

    if (input && input.includes('chat.whatsapp.com/')) {
      const inviteCode = input
        .split('chat.whatsapp.com/')[1]
        ?.split(/[\s?]/)[0]

      if (!inviteCode) {
        await m.react?.('✘')
        return m.reply('── .✦ ──\n\n> Link grup tidak valid .☘︎ ݁˖')
      }

      try {
        groupMeta = await raw.groupGetInviteInfo(inviteCode)
        groupJid = groupMeta?.id
      } catch {
        await m.react?.('✘')
        return m.reply('── .✦ ──\n\n> Link grup tidak valid atau sudah expired .☘︎ ݁˖')
      }
    } else if (input && input.endsWith('@g.us')) {
      groupJid = input
      try {
        groupMeta = await raw.groupMetadata(groupJid)
      } catch {
        await m.react?.('✘')
        return m.reply('── .✦ ──\n\n> Tidak bisa mengakses grup tersebut .☘︎ ݁˖')
      }
    } else if (m.isGroup) {
      groupJid = m.chat
      groupMeta = await raw.groupMetadata(groupJid)
    } else {
      return m.reply(
        '── .✦ 𝗖𝗘𝗞 𝗜𝗗 𝗚𝗥𝗨𝗣 ✦. ── 𝜗ৎ\n\n' +
          '> Gunakan di grup atau masukkan link grup\n\n' +
          `> \`${m.prefix}groupid\` — di dalam grup\n` +
          `> \`${m.prefix}groupid https://chat.whatsapp.com/xxx\``
      )
    }

    if (!groupMeta || !groupJid) {
      await m.react?.('✘')
      return m.reply('── .✦ ──\n\n> Tidak dapat menemukan info grup .☘︎ ݁˖')
    }

    const groupName = groupMeta.subject || 'Unknown'
    const participants = groupMeta.participants || []
    const memberCount = participants.length || groupMeta.size || 0
    const admins = participants.filter(
      (p) => p.admin === 'admin' || p.admin === 'superadmin'
    )
    const adminCount = admins.length
    const groupOwner = groupMeta.owner || groupMeta.subjectOwner || '—'
    const createdAt = formatDate(groupMeta.creation)
    const groupDesc = groupMeta.desc || '—'
    const descPreview =
      groupDesc.length > 120 ? groupDesc.slice(0, 120) + '...' : groupDesc
    const isRestrict = groupMeta.restrict ? 'Admin Only' : 'Semua Member'
    const isAnnounce = groupMeta.announce ? 'Aktif' : 'Nonaktif'
    const isCommunity = groupMeta.isCommunity ? '✓ Ya' : '✘ Tidak'
    const joinMode = groupMeta.joinApprovalMode ? 'Perlu Approval' : 'Bebas'

    let ppBuffer = null
    try {
      const ppUrl = await raw.profilePictureUrl(groupJid, 'image')
      if (ppUrl) {
        ppBuffer = Buffer.from(
          (
            await axios.get(ppUrl, {
              responseType: 'arraybuffer',
              timeout: 10000
            })
          ).data
        )
      }
    } catch {}

    const infoText =
      '── .✦ 𝗚𝗥𝗢𝗨𝗣 𝗜𝗡𝗙𝗢 ✦. ── 𝜗ৎ\n\n' +
      `╭─〔 ${groupName} 〕───⬣\n` +
      `│  ✦ ɴᴀᴍᴀ        : *${groupName}*\n` +
      `│  ✦ ɪᴅ             : \`${groupJid}\`\n` +
      `│  ✦ ᴍᴇᴍʙᴇʀ     : *${memberCount}*\n` +
      `│  ✦ ᴀᴅᴍɪɴ        : *${adminCount}*\n` +
      `│  ✦ ᴏᴡɴᴇʀ       : @${String(groupOwner).replace(/@.+/, '')}\n` +
      `│  ✦ ᴅɪʙᴜᴀᴛ       : *${createdAt}*\n` +
      `│  ✦ ᴋᴏᴍᴜɴɪᴛᴀs : *${isCommunity}*\n` +
      `│  ✦ ᴇᴅɪᴛ ɪɴꜰᴏ   : *${isRestrict}*\n` +
      `│  ✦ ᴛᴇʀʙᴜᴋᴀ/ᴛᴜᴛᴜᴘ: *${isAnnounce}*\n` +
      `│  ✦ ᴊᴏɪɴ ᴍᴏᴅᴇ  : *${joinMode}*\n` +
      `│  ✦ ᴅᴇsᴋʀɪᴘsɪ  : ${descPreview}\n` +
      '╰──────────────⬣\n\n' +
      `© ${BOT_NAME}`

    if (ppBuffer) {
      let headerImage = null
      try {
        headerImage = await sharp(ppBuffer)
          .resize(300, 300, { fit: 'cover' })
          .jpeg({ quality: 80 })
          .toBuffer()
      } catch {}

      if (headerImage) {
        await raw.sendMessage(m.chat, {
          image: headerImage,
          caption: infoText,
          contextInfo: { mentionedJid: [m.sender, groupOwner] }
        }, { quoted: m })
        await m.react?.('✓')
        return
      }
    }

    await m.reply(infoText)
    await m.react?.('✓')
  } catch (error) {
    console.error('[CekIdGc] Error:', error.message)
    await m.react?.('✘')
    m.reply(`❌ Gagal cek info grup: ${error.message || error}`)
  }
}

module.exports = wrapRichbot(pluginConfig, handler);
