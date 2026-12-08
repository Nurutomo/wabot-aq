// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/plugins/group/intro.js -> plugins/group/intro.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// [Stage 15 Batch E 2026-11-29] adapter ESM dari xorizn-bot
// src/engine/nimbus/plugins/group/intro.js (ISC, atribusi dipertahankan).
// Perubahan dari sumber:
// - Perintah 'intro' DIPANGKAS: sudah dipakai plugins-foreign RYO setintro.js
//   (intro/setintro/delintro, store yang sama: chats[].intro). Plugin ini jadi
//   'perkenalan'/'selamatdatang' — menampilkan intro grup yang sama dengan
//   ekspansi placeholder; teks .setintro tetap milik RYO setintro.js.
// - m.groupMetadata tidak ada di m target -> groupMetadata dari ctx dispatcher.
// - m.reply(teks, {mentions}) SALAH di target (m.reply = teks, chatId, options)
//   -> m.reply(teks, m.chat, {mentions}).
const { getDatabase } = require('../../lib/xorizn/xorizn-database.js');
const config = require('../../lib/xorizn/nimbus-config.js');
const moment = require('moment-timezone');
const pluginConfig = {
    name: 'perkenalan',
    alias: ['selamatdatang', 'perk', 'sela'],
    category: 'group',
    description: 'Tampilkan pesan intro grup',
    usage: '.perkenalan',
    example: '.perkenalan',
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    cooldown: 10,
    energi: 0,
    isEnabled: true
}

const DEFAULT_INTRO = `halo kak @user 🖐

Kenalan dulu yukk
- Nama : 
- Umur : 
- Asal : 
- Hobi : 
- Status : 

Semoga betah yahh, di grup @group

> Untuk Owner:
ganti intro bawaan dengan .setintro <text>`
 function parsePlaceholders(text, m, groupMeta) {
    const now = moment().tz('Asia/Jakarta')
    const dateStr = now.format('D MMMM YYYY')
    const timeStr = now.format('HH:mm')

    return text
        .replace(/@user/gi, `@${m.sender.split('@')[0]}`)
        .replace(/@group/gi, groupMeta?.subject || 'Grup')
        .replace(/@count/gi, groupMeta?.participants?.length || '0')
        .replace(/@date/gi, dateStr)
        .replace(/@time/gi, timeStr)
        .replace(/@desc/gi, groupMeta?.desc || 'Tidak ada deskripsi')
        .replace(/@botname/gi, config.bot?.name || 'xorizn-bot')
}

async function handler(m, { sock, groupMetadata }) {
    const db = getDatabase()
    const groupData = db.getGroup(m.chat) || db.setGroup(m.chat)
    const groupMeta = groupMetadata || m.groupMetadata

    const introText = groupData.intro || DEFAULT_INTRO
    const parsed = parsePlaceholders(introText, m, groupMeta)

    await m.reply(parsed, m.chat, { mentions: [m.sender] })
}

module.exports = wrapRichbot(pluginConfig, handler);
module.exports.parsePlaceholders = parsePlaceholders;
module.exports.DEFAULT_INTRO = DEFAULT_INTRO;
