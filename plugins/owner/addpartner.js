// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/owner/addpartner.js -> plugins/owner/addpartner.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/nimbus/plugins/owner/addpartner.js.
// Dipasang via adapter ESM (lib/plugin-compat.js). Impor dipertahankan pada
// jalur yang sama supaya shim target tetap ter-resolve:
//   ../../config.js -> plugins-foreign/xorizn-bot/src/engine/nimbus/config.js
//   ../../src/lib/xorizn-database.js -> shim getDatabase() ke global.db.
// Patch lokal:
// - m.command TIDAK disediakan adapter (lib/plugin-compat.js hanya memasok
//   body/text/prefix/args pada m) -> perintah dibaca dari ctx.command;
// - m.reply(teks, { mentions }) TIDAK sesuai signature target
//   (m.reply(teks, chatId, options)) -> pakai sock.reply(m.chat, teks, m,
//   { mentions }) sesuai LegacyClient.reply;
// - m.quoted.pushName tidak ada di smsg target -> fallback ke m.pushName.
// Daftar partner tinggal di global.db.data.partner (disimpan db.save());
// tidak ada konsumen lain yang membaca daftar ini di target (config shim
// isPartner selalu false) — fitur ini murni daftar kelola owner.
const config = require('../../lib/xorizn/nimbus-config.js');
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const pluginConfig = {
    name: 'addpartner',
    alias: ['delpartner', 'listpartner', 'adr', 'delr', 'lisr'],
    category: 'owner',
    description: 'Kelola daftar partner bot',
    usage: '.addpartner <nomor/@tag> [hari]\n.delpartner <nomor/@tag>\n.listpartner\n.cekpartner <nomor/@tag>',
    example: '.addpartner 6281234567890 30',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 3,
    energi: 0,
    isEnabled: true
}

function extractNumber(m) {
    if (m.mentionedJid?.length) return m.mentionedJid[0]
    if (m.quoted?.sender) return m.quoted.sender

    const text = m.args?.join(' ')?.trim() || ''
    const match = text.match(/(\d{10,15})/)
    if (match) return `${match[1]}@s.whatsapp.net`

    return null
}

async function handler(m, { sock, command }) {
    // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
    const _ALIASMAP = { 'adr': 'addpartner', 'delr': 'delpartner', 'lisr': 'listpartner' };
    command = _ALIASMAP[command] || command;
    const db = getDatabase()
    const cmd = String(command || '').toLowerCase()
    if (!db.data.partner) db.data.partner = []
    if (cmd === 'addpartner') {
        const target = await extractNumber(m)
        if (!target) {
            return m.reply(
                `🤝 *ᴀᴅᴅ ᴘᴀʀᴛɴᴇʀ*\n\n` +
                `> Cara pakai:\n` +
                `> \`${m.prefix}addpartner @tag [hari]\`\n` +
                `> \`${m.prefix}addpartner 6281xxx 30\`\n\n` +
                `> Default: 30 hari`
            )
        }
        let targetNumber = target.replace(/@.+/g, '')
        if (targetNumber.startsWith('08')) {
            targetNumber = '62' + targetNumber.slice(1)
        }
        if (config.isOwner(targetNumber)) {
            return sock.reply(m.chat, `⚠️ @${targetNumber} sudah menjadi owner!`, m, { mentions: [target] })
        }
        const existingIndex = db.data.partner.findIndex(p => p.id === targetNumber)
        const days = parseInt(m.args?.find(a => /^\d+$/.test(a) && a.length <= 4)) || 30
        const pushName = m.quoted?.pushName || m.pushName || 'Unknown'
        const now = Date.now()
        let newExpired
        if (existingIndex !== -1) {
            const currentExpired = db.data.partner[existingIndex].expired || now
            const baseTime = currentExpired > now ? currentExpired : now
            newExpired = baseTime + (days * 24 * 60 * 60 * 1000)

            db.data.partner[existingIndex].expired = newExpired
            db.data.partner[existingIndex].name = pushName
        } else {
            newExpired = now + (days * 24 * 60 * 60 * 1000)
            db.data.partner.push({
                id: targetNumber,
                expired: newExpired,
                name: pushName,
                addedAt: now
            })
        }

        db.save()

        const expDate = new Date(newExpired).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

        await sock.reply(
            m.chat,
            `✅ Berhasil ${existingIndex !== -1 ? 'memperpanjang' : 'menambahkan'} partner @${targetNumber} selama *${days} hari*\nExpired: *${expDate}*`,
            m,
            { mentions: [target] }
        )
        return
    }

    if (cmd === 'delpartner') {
        const target = await extractNumber(m)
        if (!target) {
            return m.reply(`⚠️ Tag atau reply user yang ingin dihapus dari partner.`)
        }
        let targetNumber = target.replace(/@.+/g, '')
        if (targetNumber.startsWith('08')) {
            targetNumber = '62' + targetNumber.slice(1)
        }

        const initialLength = db.data.partner.length
        db.data.partner = db.data.partner.filter(p => p.id !== targetNumber)

        if (db.data.partner.length < initialLength) {
            db.save()
            await sock.reply(m.chat, `✅ Berhasil menghapus @${targetNumber} dari partner`, m, { mentions: [target] })
        } else {
            return m.reply(`⚠️ User tersebut bukan partner.`)
        }
        return
    }

    if (cmd === 'listpartner') {
        const partners = db.data.partner
        if (!partners.length) {
            return m.reply(`🤝 *ᴅᴀꜰᴛᴀʀ ᴘᴀʀᴛɴᴇʀ*\n\n> Belum ada partner.`)
        }

        let txt = `🤝 *DAFTAR PARTNER*\n\n`
        const mentions = []
        partners.forEach((p, i) => {
            const num = p.id
            const expDate = new Date(p.expired).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
            const remaining = Math.ceil((p.expired - Date.now()) / (1000 * 60 * 60 * 24))
            txt += `${i + 1}. @${num} — ${expDate} (${remaining > 0 ? remaining + 'd' : 'Expired'})\n`
            mentions.push(`${num}@s.whatsapp.net`)
        })
        txt += `\nTotal: *${partners.length}* partner`
        await sock.reply(m.chat, txt, m, { mentions })
        return
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
