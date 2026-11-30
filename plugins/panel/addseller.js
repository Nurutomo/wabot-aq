// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/panel/addseller.js -> plugins/panel/addseller.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 11 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber:
// src/engine/zenith/plugins/panel/addseller.js.
// Dipasang via adapter ESM (lib/plugin-compat.js); isOwner: true pada config
// dipetakan adapter menjadi wrapped.owner = true, ditegakkan dispatcher
// lewat lib/permission.js (checkAccess).
// Patch lokal:
// - hapus `import config from '../../config.js'` (config xorizn; sinkronisasi
//   config.pterodactyl dibuang — tidak ada konsumen panel di target, dan
//   kredensial panel TIDAK BOLEH ditulis ke file);
// - hapus `import { getDatabase }` (hasilnya tidak dipakai) dan
//   `import { getGroupMode }` (tidak dipakai);
// - handler memakai `command` + `isOwner` dari ctx dispatcher (m.command /
//   m.isOwner TIDAK ADA di m target, lib/wa/normalize.js);
// - m.react -> m.react?.(...) (tidak ada di smsg target);
// - isOwner config false -> true: hanya owner bot yang boleh kelola seller
//   (akses "Owner Panel" tetap dicek lapis kedua di hasAccess, tapi daftar
//   ownerPanels target mulai kosong).
// Store: database/cpanel/legacy_sellers.json (baru, lokal; belum ada konsumen
// panel di target — daftar ini baru berguna bila plugin panel dipasang).
const fs = require('fs');
const path = require('path');
const { isLid, lidToJid } = require('../../lib/xorizn/zenith-lid.js');
const { cleanNumber } = require('../../lib/xorizn/zenith-roles-cpanel.js');
const pluginConfig = {
    name: 'addseller',
    alias: ['addreseller', 'delseller', 'delreseller', 'listseller', 'listreseller', 'ddsl', 'ddr', 'dlsl', 'dlr', 'lstr'],
    category: 'panel',
    description: 'Kelola seller/reseller panel',
    usage: '.addseller @user atau .delseller @user',
    example: '.addseller @user',
    isOwner: true,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

function cleanJid(jid) {
    if (!jid) return null
    if (isLid(jid)) jid = lidToJid(jid)
    return jid.includes('@') ? jid : jid + '@s.whatsapp.net'
}

function getNumber(jid) {
    return cleanNumber(cleanJid(jid))
}

function getLegacyData() {
    const p = path.join(process.cwd(), 'database', 'cpanel', 'legacy_sellers.json')
    if (fs.existsSync(p)) {
        try { const data = JSON.parse(fs.readFileSync(p, 'utf8')); return { sellers: Array.isArray(data?.sellers) ? data.sellers.map(cleanNumber).filter(Boolean) : [], ownerPanels: Array.isArray(data?.ownerPanels) ? data.ownerPanels.map(cleanNumber).filter(Boolean) : [] } } catch { return { sellers: [], ownerPanels: [] } }
    }
    return { sellers: [], ownerPanels: [] }
}

function saveLegacyData(data) {
    try {
        const dir = path.join(process.cwd(), 'database', 'cpanel')
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
        const p = path.join(dir, 'legacy_sellers.json')
        fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8')
        return true
    } catch (e) {
        console.error('[Panel] Failed to save legacy data:', e.message)
        return false
    }
}

function hasAccess(senderJid, isOwner, legacyData) {
    if (isOwner) return true
    const cleanSender = cleanJid(senderJid)?.split('@')[0]
    if (!cleanSender) return false
    const ownerPanels = (legacyData?.ownerPanels || []).map(cleanNumber).filter(Boolean)
    return ownerPanels.includes(cleanNumber(cleanSender))
}

function handler(m, { sock, isOwner, command }) {
    // [Fase 3 Fix-F 2026-11-29] normalisasi alias pendek -> kata asli (dispatcher)
    const _ALIASMAP = { 'ddr': 'addreseller', 'ddsl': 'addseller', 'dlr': 'delreseller', 'dlsl': 'delseller', 'lstr': 'listreseller' };
    command = _ALIASMAP[command] || command;
    const cmd = String(command || '').toLowerCase()

    let legacyData = getLegacyData()

    if (!hasAccess(m.sender, isOwner, legacyData)) {
        return m.reply(`❌ *ᴀᴋsᴇs ᴅɪᴛᴏʟᴀᴋ*\n\n> Fitur ini hanya untuk Owner atau Owner Panel.`)
    }

    if (!legacyData.sellers) {
        legacyData.sellers = []
    }

    const isAdd = ['addseller', 'addreseller'].includes(cmd)
    const isDel = ['delseller', 'delreseller'].includes(cmd)
    const isList = ['listseller', 'listreseller'].includes(cmd)

    if (isList) {
        if (legacyData.sellers.length === 0) {
            return m.reply(`📋 *ᴅᴀꜰᴛᴀʀ sᴇʟʟᴇʀ/ʀᴇsᴇʟʟᴇʀ*\n\n> Belum ada seller terdaftar.`)
        }

        let txt = `📋 *ᴅᴀꜰᴛᴀʀ sᴇʟʟᴇʀ/ʀᴇsᴇʟʟᴇʀ*\n\n`
        txt += `> Total: *${legacyData.sellers.length}* seller\n\n`
        legacyData.sellers.forEach((s, i) => {
            txt += `${i + 1}. \`${s}\`\n`
        })
        txt += `\n> _Seller bisa create server (1gb-10gb v1/v2/v3)_`
        return m.reply(txt)
    }

    let targetUser = null
    if (m.quoted?.sender) {
        targetUser = getNumber(m.quoted.sender)
    } else if (m.mentionedJid?.length > 0) {
        targetUser = getNumber(m.mentionedJid[0])
    } else if (m.text?.trim()) {
        targetUser = cleanNumber(m.text.trim().replace(/[^0-9]/g, ''))
    } else {
        targetUser = getNumber(m.sender)
    }

    if (!targetUser) {
        return m.reply(
            `⚠️ *ᴄᴀʀᴀ ᴘᴀᴋᴀɪ*\n\n` +
            `> \`${m.prefix}${cmd} @user\`\n` +
            `> \`${m.prefix}${cmd} 628xxx\`\n` +
            `> Reply pesan user`
        )
    }

    if (isAdd) {
        if (legacyData.sellers.includes(targetUser)) {
            return m.reply(`❌ \`${targetUser}\` sudah menjadi seller.`)
        }

        let roleChanged = ''
        const ownerIdx = (legacyData.ownerPanels || []).indexOf(targetUser)
        if (ownerIdx !== -1) {
            legacyData.ownerPanels.splice(ownerIdx, 1)
            roleChanged = `\n> ⚡ Auto-downgrade dari Owner Panel ke Seller`
        }

        legacyData.sellers.push(targetUser)

        if (saveLegacyData(legacyData)) {
            m.react?.('✅')
            return m.reply(
                `✅ *sᴇʟʟᴇʀ ᴅɪᴛᴀᴍʙᴀʜᴋᴀɴ*\n\n` +
                `╭┈┈⬡「 📋 *ᴅᴇᴛᴀɪʟ* 」\n` +
                `┃ 📱 ɴᴏᴍᴏʀ: \`${targetUser}\`\n` +
                `┃ 🏷️ sᴛᴀᴛᴜs: \`Seller/Reseller\`\n` +
                `┃ 🔓 ᴀᴋsᴇs: \`Create Server (1gb-10gb v1-v3)\`\n` +
                `┃ 📊 ᴛᴏᴛᴀʟ: \`${legacyData.sellers.length}\` seller\n` +
                `╰┈┈⬡${roleChanged}`
            )
        } else {
            return m.reply(`❌ Gagal menyimpan ke database`)
        }
    }

    if (isDel) {
        if (!legacyData.sellers.includes(targetUser)) {
            return m.reply(`❌ \`${targetUser}\` bukan seller.`)
        }

        legacyData.sellers = legacyData.sellers.filter(s => s !== targetUser)

        if (saveLegacyData(legacyData)) {
            m.react?.('✅')
            return m.reply(
                `✅ *sᴇʟʟᴇʀ ᴅɪʜᴀᴘᴜs*\n\n` +
                `> Nomor: \`${targetUser}\`\n` +
                `> Total: *${legacyData.sellers.length}* seller`
            )
        } else {
            return m.reply(`❌ Gagal menyimpan ke database`)
        }
    }
}

module.exports = wrapRichbot(pluginConfig, handler);
