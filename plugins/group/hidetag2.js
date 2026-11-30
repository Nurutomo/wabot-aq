// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/hidetag2.js -> plugins/group/hidetag2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Batch B Stage 9 (2026-11-29): adaptasi dari xorizn-bot
// src/engine/nimbus/plugins/group/hidetag2.js.
// ADAPTASI (lokal, sebelum disalin):
// - `import config` dihapus (hanya dipakai untuk `config.bot?.name` di
//   fakeQuoted; diganti literal 'wabot-aq'). Config sumber tidak disalin:
//   memuat data pemilik + plumbing API key.
// - `import { getParticipantJids } from '../../src/lib/xorizn-lid.js'`
//   dihapus (629 baris + rantai baileys.js + cache file); peserta dipetakan
//   inline dari ctx `groupMetadata` dispatcher (sudah diproses
//   legacyParticipants: tiap peserta punya `id`/`jid`).
// - `import te` dihapus; pesan error ditulis inline.
// - `m.fullArgs` TIDAK ADA di target; teks diambil dari ctx `text`
//   (dispatcher extra; wrapper adapter juga menyediakannya sebagai m.text).
// - `m.groupMetadata` TIDAK ADA di target; pakai ctx `groupMetadata`.
// - Kirim via socket Baileys mentah (`sock.sock || sock`): fakeQuoted
//   harus sampai ke Baileys sebagai opsi `quoted`; lewat
//   LegacyClient.sendMessage, argumen ke-3 ditelan sebagai `type` sehingga
//   quote hilang. Ini inti fitur ini (fake-quote styling).
// - `m.react` tidak ada di target -> `m.react?.(...)` (no-op bila absen).
const pluginConfig = {
    name: 'hidetag2',
    alias: ['h2', 'ht2', 'hi2'],
    category: 'group',
    description: 'Hidetag dengan fakeQuoted styling',
    usage: '.h2 <text> atau reply pesan',
    example: '.h2 Pengumuman penting!',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 30,
    energi: 0,
    isEnabled: true,
    isAdmin: true,
    isBotAdmin: true
}

async function handler(m, { sock, groupMetadata, text }) {
    const body = (text || '').trim()

    if (!body && !m.quoted) {
        return m.reply(
            `📢 *HIDETAG 2*\n\n` +
            `• \`${m.prefix}h2 <text>\`\n` +
            `• Reply pesan + \`${m.prefix}h2\``
        )
    }
    try {
        const raw = (sock && sock.sock) || sock
        m.react?.('📢')
        const users = (groupMetadata?.participants || [])
            .map(p => p.id || p.jid)
            .filter(v => v && typeof v === 'string')
        const fakeQuoted = {
            key: {
                fromMe: false,
                participant: '0@s.whatsapp.net',
                remoteJid: 'status@broadcast'
            },
            message: {
                conversation: 'wabot-aq'
            }
        }
        if (m.quoted) {
            const q = m.quoted
            const qMsg = q.message || {}
            const type = Object.keys(qMsg)[0]
            if (type === 'imageMessage') {
                const media = await q.download()
                return raw.sendMessage(
                    m.chat,
                    {
                        image: media,
                        caption: qMsg.imageMessage?.caption || '',
                        mentions: users
                    },
                    { quoted: fakeQuoted }
                )
            }
            if (type === 'videoMessage') {
                const media = await q.download()
                return raw.sendMessage(
                    m.chat,
                    {
                        video: media,
                        caption: qMsg.videoMessage?.caption || '',
                        mentions: users
                    },
                    { quoted: fakeQuoted }
                )
            }
            if (type === 'stickerMessage') {
                const media = await q.download()
                return raw.sendMessage(
                    m.chat,
                    { sticker: media, mentions: users },
                    { quoted: fakeQuoted }
                )
            }
            if (type === 'audioMessage') {
                const media = await q.download()
                return raw.sendMessage(
                    m.chat,
                    {
                        audio: media,
                        mimetype: qMsg.audioMessage?.mimetype,
                        ptt: qMsg.audioMessage?.ptt || false,
                        mentions: users
                    },
                    { quoted: fakeQuoted }
                )
            }
            if (type === 'documentMessage') {
                const media = await q.download()
                return raw.sendMessage(
                    m.chat,
                    {
                        document: media,
                        fileName: qMsg.documentMessage?.fileName || 'file',
                        mimetype: qMsg.documentMessage?.mimetype,
                        mentions: users
                    },
                    { quoted: fakeQuoted }
                )
            }
            const quotedText =
                q.text ||
                qMsg.conversation ||
                qMsg.extendedTextMessage?.text ||
                ''

            return raw.sendMessage(
                m.chat,
                { text: quotedText, mentions: users },
                { quoted: fakeQuoted }
            )
        }

        // ===== TEXT MODE =====
        await raw.sendMessage(
            m.chat,
            {
                text: body,
                mentions: users
            },
            { quoted: fakeQuoted }
        )

        m.react?.('✅')

    } catch (err) {
        m.react?.('☢')
        m.reply(`☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`${m.prefix || '.'}${m.command || 'hidetag2'}\`\n> Silahkan coba lagi nanti\n\n_Jika masalah berlanjut, hubungi owner_`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
