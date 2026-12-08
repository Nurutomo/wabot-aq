// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/bankcek.js -> plugins/rpg/bankcek.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
/**
———–·「 Information 」·–———
✧ bot name: elysia assistant
✧ getsc & website: arthazyspace.my.id
✧ creator/dev: arthazy
✧ channel: https://whatsapp.com/channel/0029Vb8kDyn4Crfg144efj1O
————–· 「 YT: ARTHAZYY 」·–————
 */
const { ElysiaRuntime } = require('../../lib/rich-bridge')

const { wrapRichbot } = require('../../lib/richbot-wrap')
const pluginConfig = {
    name: "bankcek",
    alias: ["cekbank", "bnk", "ckbn"],
    category: "rpg",
    description: "Cek rincian rekening bank, ATM, dan aset RPG",
    usage: ".bankcek [@user]",
    example: ".bankcek",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

const fmt = (n) => (Number(n) || 0).toLocaleString('id-ID')

async function handler(m) {
  const who = m.mentionedJid?.[0] || m.quoted?.sender || m.sender
  const store = (global.db ||= { data: { users: {} } })
  store.data ||= { users: {} }
  store.data.users ||= {}
  // [Batch D Stage 10] hanya-baca: jangan membuat stub user 'registered: true'
  // untuk orang yang belum pernah memakai bot (skema user target dilengkapi handler.js).
  const user = store.data.users[who] || { name: m.pushName || who.split('@')[0], money: 0, bank: 0, atm: 0, fullatm: 1000000, chip: 0, robo: 0 }

  const text = [
    `✦「 💳 *DETAIL REKENING BANK* 」`,
    `   ✧ Pemilik   : *${user.name || m.pushName || who.split('@')[0]}*`,
    `   ✧ Target    : @${who.split('@')[0]}`,
    `   ✧ Kartu ATM : ${Number(user.atm) > 0 ? `Level ${fmt(user.atm)} ✅` : 'Belum Punya ❌'}`,
    `   ✧ Saldo Bank: 🏦 Rp ${fmt(user.bank)} / Rp ${fmt(user.fullatm || 1000000)}`,
    `   ✧ Dompet    : 💰 Rp ${fmt(user.money)}`,
    `   ✧ Chip      : 🪙 ${fmt(user.chip)}`,
    `   ✧ Robo      : 🤖 ${Number(user.robo) > 0 ? `Level ${user.robo}` : 'Tidak Ada'}`,
  ].join('\n')

  await m.reply(text, m.chat, { mentions: [who] }) // [Batch D Stage 10] reply bukan field ctx target
}
module.exports = wrapRichbot(pluginConfig, handler)