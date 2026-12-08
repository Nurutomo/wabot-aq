// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/totag.js -> plugins/group/totag.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Batch B Stage 9 (2026-11-29): adaptasi dari xorizn-bot
// src/engine/nimbus/plugins/group/totag.js.
// ADAPTASI (lokal, sebelum disalin):
// - `import config` dihapus (tidak dipakai handler).
// - `import te` dihapus; pesan error ditulis inline (te() hanya format teks,
//   dan config sumber memuat data pemilik + plumbing API key — tidak disalin).
// - `m.groupMembers` TIDAK ADA di target (smsg target tidak menyediakannya);
//   peserta diambil dari ctx `participants` / `groupMetadata` dispatcher.
// - `sock.sendMessage(chat, { forward: m.quoted.fakeObj || m.quoted })`
//   TIDAK BISA jalan di target: m.quoted target (smsg) tidak punya `.key`,
//   dan generateForwardMessageContent Baileys membaca message.key.fromMe
//   (-> TypeError). Diganti kirim-ulang isi pesan yang di-reply (teks atau
//   media via q.download()) + mentions semua member. Label "forwarded"
//   hilang, fungsi (tag semua member dengan isi pesan itu) tetap.
// - Kirim via socket Baileys mentah (`sock.sock || sock`, pola lokal
//   plugins/group/joinreq.js dkk.): LegacyClient.sendMessage memakai
//   tanda tangan lama (jid, content, type, options) sehingga panggilan
//   gaya Baileys bisa kehilangan mentions/quote.
// - `m.react` tidak ada di target -> `m.react?.(...)` (no-op bila absen).
const pluginConfig = {
    name: 'totag',
    alias: ['tagall2', 'mentionall', 'tgll', 'mntn'],
    category: 'group',
    description: 'Tag semua member dengan reply pesan',
    usage: '.totag (reply pesan)',
    example: '.totag',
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

const bare = (jid) => String(jid || '').split('@')[0].split(':')[0]

async function handler(m, { sock, participants, groupMetadata }) {
    if (!m.quoted) {
        return m.reply(
            `📢 *ᴛᴏᴛᴀɢ*\n\n` +
            `> Reply pesan yang ingin di-forward ke semua member\n\n` +
            `> Contoh: Reply pesan lalu ketik \`${m.prefix}totag\``
        )
    }

    m.react?.('📢')

    try {
        const raw = (sock && sock.sock) || sock
        const list = participants || groupMetadata?.participants || []

        if (!list || list.length === 0) {
            return m.reply(`❌ Gagal mendapatkan data member grup`)
        }

        const botNum = bare(sock?.user?.jid || sock?.user?.id || '')
        const users = list
            .map(u => u.id || u.jid || u)
            .filter(v => v && typeof v === 'string' && bare(v) !== botNum)

        const q = m.quoted
        const qMsg = q.message || {}
        const type = Object.keys(qMsg)[0]

        if (type === 'imageMessage') {
            const media = await q.download()
            await raw.sendMessage(m.chat, {
                image: media,
                caption: qMsg.imageMessage?.caption || '',
                mentions: users
            }, { quoted: m })
        } else if (type === 'videoMessage') {
            const media = await q.download()
            await raw.sendMessage(m.chat, {
                video: media,
                caption: qMsg.videoMessage?.caption || '',
                mentions: users
            }, { quoted: m })
        } else if (type === 'stickerMessage') {
            const media = await q.download()
            await raw.sendMessage(m.chat, { sticker: media, mentions: users }, { quoted: m })
        } else if (type === 'audioMessage') {
            const media = await q.download()
            await raw.sendMessage(m.chat, {
                audio: media,
                mimetype: qMsg.audioMessage?.mimetype,
                ptt: qMsg.audioMessage?.ptt || false,
                mentions: users
            }, { quoted: m })
        } else if (type === 'documentMessage') {
            const media = await q.download()
            await raw.sendMessage(m.chat, {
                document: media,
                fileName: qMsg.documentMessage?.fileName || 'file',
                mimetype: qMsg.documentMessage?.mimetype,
                mentions: users
            }, { quoted: m })
        } else {
            const quotedText =
                q.text ||
                qMsg.conversation ||
                qMsg.extendedTextMessage?.text ||
                ''
            await raw.sendMessage(m.chat, { text: quotedText, mentions: users }, { quoted: m })
        }

        m.react?.('✅')

    } catch (err) {
        m.react?.('☢')
        m.reply(`☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`${m.prefix || '.'}${m.command || 'totag'}\`\n> Silahkan coba lagi nanti\n\n_Jika masalah berlanjut, hubungi owner_`)
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
