// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/owner/isbot.js -> plugins/owner/isbot.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 15 Batch B 2026-11-29] Adaptasi ke wabot-aq dari xorizn-bot (ISC)
// src/engine/lumen/plugins/owner/isbot.js — cek apakah pesan yang di-reply
// dikirim dari bot (skor: device web/unknown, pesan interaktif, footer, dll).
// Patch lokal:
// - impor fork-baileys dipetakan ke paket 'baileys' yang terinstall.
// - m.quoted target (lib/wa/normalize.js) tidak punya .id/.isBaileys/
//   .pushName/.name/.messageContextInfo seperti sumber:
//   ID diambil dari m.msg.contextInfo.stanzaId; isBaileys dari awalan BAE5;
//   nama dari conn.getName(); cek deviceListMetadata DIBUANG (tidak ada
//   di target) — skor jadi sedikit lebih rendah, dilaporkan apa adanya.
// - handler.owner = true dipertahankan dari sumber.
const { getDevice } = require('baileys');

let handler = async (m, { conn, isOwner }) => {
    const isbotQ = m.quoted ? m.quoted : null
    if (!isbotQ) return m.reply('reply pesan yang mau dicek devicenya kak~ 🌸')

    try {
        const isbotSuspiciousMsgTypes = [
            'buttonsMessage', 'buttonsResponseMessage', 'templateMessage',
            'templateButtonReplyMessage', 'listMessage', 'listResponseMessage',
            'interactiveMessage', 'interactiveResponseMessage', 'botForwardedMessage'
        ]

        const isbotHasFooter = (content) => {
            content = content || {}
            return !!(
                content.footerText ||
                content.footer?.text ||
                (content.contentText && content.footerText)
            )
        }

        const isbotSender = isbotQ.sender || ''
        const isbotMsgId = (m.msg && m.msg.contextInfo && m.msg.contextInfo.stanzaId) || isbotQ.id || ''
        let isbotDevice = 'unknown'
        try {
            isbotDevice = getDevice(isbotMsgId) || 'unknown'
        } catch {
            isbotDevice = 'unknown'
        }
        const isbotIsBaileys = /^BAE5/i.test(isbotMsgId)

        let isbotScore = 0
        let isbotInteractiveFlag = false
        let isbotHasFooterFlag = false
        let isbotWebDeviceFlag = false
        let isbotUnknownDeviceFlag = false

        if (isbotDevice === 'web') { isbotScore += 10; isbotWebDeviceFlag = true }
        if (isbotDevice === 'unknown') { isbotScore += 10; isbotUnknownDeviceFlag = true }
        if (isbotSender.endsWith('@lid')) isbotScore += 3
        if (isbotIsBaileys) isbotScore += 3
        if (/^3EB0|^BAE5/i.test(isbotMsgId)) isbotScore += 4
        let senderName = ''
        try { senderName = (conn && typeof conn.getName === 'function') ? (conn.getName(isbotSender) || '') : '' } catch {}
        if (/bot|botz|robot/i.test(senderName)) isbotScore += 3

        if (isbotSuspiciousMsgTypes.includes(isbotQ.mtype)) {
            isbotScore += 5
            isbotInteractiveFlag = true
        }

        let msgContent = isbotQ.msg || isbotQ.message || {}
        if (isbotHasFooter(msgContent)) {
            isbotScore += 4
            isbotHasFooterFlag = true
        }

        console.log('[isbot debug]', {
            sender: isbotSender,
            msgId: isbotMsgId,
            device: isbotDevice,
            mtype: isbotQ.mtype,
            isBaileys: isbotIsBaileys,
            pushName: senderName,
            hasFooter: isbotHasFooterFlag,
            score: isbotScore
        })

        const isbotResult = isbotDevice === 'web' || isbotDevice === 'unknown' || isbotScore >= 6
        const isbotReasons = []

        if (isbotWebDeviceFlag) isbotReasons.push('device web')
        if (isbotUnknownDeviceFlag) isbotReasons.push('device/message ID tidak dikenali')
        if (isbotInteractiveFlag) isbotReasons.push('interactive message')
        if (isbotHasFooterFlag) isbotReasons.push('footer field')

        await m.reply(`.✦ ݁˖ *DEVICE CHECK*

✎ Message ID : ${isbotMsgId || '-'}
✎ Device : ${isbotDevice}
✎ Mtype : ${isbotQ.mtype || '-'}
✎ IsBot : ${isbotResult ? `Yes${isbotReasons.length ? ` (${isbotReasons.join(', ')})` : ''}` : 'No'}`)

    } catch (e) {
        console.error('isbot error:', e.message || e)
        m.reply('Aduh~ gagal cek device-nya nih (T_T) coba lagi ya~')
    }
}

handler.help = ['isbot', 'cekdevice']
handler.tags = ['owner']
handler.command = /^(isbot|cekdevice|ckdv)$/i
handler.owner = true

module.exports = handler;
