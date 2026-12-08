// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/owner/runcrm.js -> plugins/owner/runcrm.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/lumen/plugins/owner/runcrm.js — jalankan payload relay CRM:
// baca JSON (teks perintah atau file yang di-reply), lalu kirim ulang
// sebagai pesan WhatsApp via generateWAMessageFromContent + relayMessage.
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - eval() fallback parser DIBUANG: sumber memakai eval('(' + clean + ')')
//   bila JSON.parse gagal — itu eksekusi kode arbitrer di proses bot
//   (root). Hanya JSON.parse yang dipakai; file bukan JSON ditolak.
// - relay/react lewat socket mentah ((conn.sock) || conn, pola target).
// - cek owner memakai ctx isOwner/isROwner (isPemilik tidak ada di target);
//   dispatcher juga menegakkan owner via handler.owner.
// - m.resolveMediaTarget tidak ada di target -> hanya m.quoted.
// - conn.user.id tidak ada di LegacyClient -> pakai conn.user.jid.
// - global.sendAdminLog tidak ada di target -> dibuang.
// Dipasang via adapter ESM (lib/plugin-compat.js); export default langsung
// dipakai dispatcher (ctx: conn, text, usedPrefix, isOwner, isROwner).
// BELUM terverifikasi live (butuh relay payload sungguhan); belum ada
// perintah .crm di repo ini sebagai penghasil file relay.
const { generateWAMessageFromContent } = require('baileys');

const handler = async (m, {
    conn,
    text,
    usedPrefix,
    isOwner,
    isROwner,
}) => {
    const raw = (conn && conn.sock) || conn

    if (!isOwner && !isROwner) {
        return m.reply('fitur khusus owner/pemilik bot')
    }

    function rcCleanCode(t) {
        t = String(t || '').trim()
        t = t
            .replace(/^export\s+default\s+/i, '')
            .replace(/^module\.exports\s*=\s*/i, '')
            .trim()
        if (t.endsWith(';')) {
            t = t.slice(0, -1).trim()
        }
        return t
    }

    function rcParseRelayFile(t) {
        const clean = rcCleanCode(t)
        let json
        try {
            json = JSON.parse(clean)
        } catch (err) {
            throw new Error('Format file tidak dikenali sebagai JSON yang valid.\n\nError: ' + err.message)
        }
        if (typeof json === 'function') {
             throw new Error('File ini berisi function, bukan payload object. Cek kembali output .crm')
        }
        const payload =
            json?.payload ||
            json?.message ||
            json?.msg ||
            null
        if (!payload || typeof payload !== 'object') {
            throw new Error('Payload relay tidak ditemukan.')
        }
        return payload
    }

    function rcFixInteractiveMessage(payload) {
        if (!payload.interactiveMessage) {
            return payload
        }
        const msg = JSON.parse(
            JSON.stringify(payload)
        )
        const interactive =
            msg.interactiveMessage
        if (
            interactive.body?.footer &&
            !interactive.footer
        ) {
            interactive.footer =
                interactive.body.footer
            delete interactive.body.footer
        }
        if (
            interactive.body?.nativeFlowMessage &&
            !interactive.nativeFlowMessage
        ) {
            interactive.nativeFlowMessage =
                interactive.body.nativeFlowMessage
            delete interactive.body.nativeFlowMessage
        }
        if (
            interactive.body?.header &&
            !interactive.header
        ) {
            interactive.header =
                interactive.body.header
            delete interactive.body.header
        }
        if (
            !interactive.body ||
            typeof interactive.body !== 'object'
        ) {
            interactive.body = {
                text: String(
                    interactive.body || ''
                )
            }
        }
        if (
            !interactive.nativeFlowMessage
                ?.messageParamsJson
        ) {
            interactive.nativeFlowMessage = {
                ...(interactive.nativeFlowMessage || {}),
                messageParamsJson: '{}'
            }
        }
        if (
            Array.isArray(
                interactive.nativeFlowMessage?.buttons
            )
        ) {
            interactive.nativeFlowMessage.buttons =
                interactive.nativeFlowMessage.buttons.map(
                    button => {
                        if (
                            button.buttonParamsJson &&
                            typeof button.buttonParamsJson !== 'string'
                        ) {
                            button.buttonParamsJson =
                                JSON.stringify(
                                    button.buttonParamsJson
                                )
                        }
                        return button
                    }
                )
        }
        return msg
    }

    function rcWrapInteractive(payload) {
        if (!payload.interactiveMessage) {
            return payload
        }
        return {
            viewOnceMessage: {
                message: {
                    messageContextInfo: {
                        deviceListMetadata: {},
                        deviceListMetadataVersion: 2
                    },
                    interactiveMessage:
                        payload.interactiveMessage
                }
            }
        }
    }

    async function rcRelayCrmMessage(jid, payload) {
        const fixed =
            rcFixInteractiveMessage(payload)
        const wrapped =
            rcWrapInteractive(fixed)
        const userJid = (conn && conn.user && conn.user.jid) || (raw && raw.user && raw.user.id)
        const waMsg =
            generateWAMessageFromContent(
                jid,
                wrapped,
                {
                    userJid
                }
            )
        await raw.relayMessage(
            jid,
            waMsg.message,
            {
                messageId: waMsg.key.id
            }
        )
    }

    try {
        let rcRaw =
            String(text || '').trim()

        if (!rcRaw) {
            let rcTarget = null
            if (m.quoted) {
                rcTarget = m.quoted
            }
            if (!rcTarget) {
                return m.reply(
                    `Reply file relay.js hasil dari *${usedPrefix}crm*, lalu kirim:\n` +
                    `*${usedPrefix}runcrm*`
                )
            }
            if (
                typeof rcTarget.download !==
                'function'
            ) {
                throw new Error(
                    'Target tidak memiliki fungsi download.'
                )
            }
            const rcBuf =
                await rcTarget.download()
            if (!rcBuf) {
                throw new Error(
                    'Gagal mengunduh file relay.js.'
                )
            }
            rcRaw =
                rcBuf.toString('utf8')
        }

        const rcPayload =
            rcParseRelayFile(rcRaw)

        await rcRelayCrmMessage(
            m.chat,
            rcPayload
        )

        await raw.sendMessage(
            m.chat,
            {
                react: {
                    text: '✅',
                    key: m.key
                }
            }
        )
    } catch (e) {
        console.error(
            'RUNCRM ERROR:',
            e
        )
        return m.reply(
            '❌ Gagal menjalankan CRM.\n\n' +
            (e?.message || String(e))
        )
    }
}

handler.help = ['runcrm']
handler.tags = ['owner']
handler.command = /^runcrm$/i
handler.owner = true

module.exports = handler;
