// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/rpg-bank.js -> plugins/rpg/rpg-bank.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: "bank-utama",
    alias: ["rpgbank", "bankrpg", "bnkt", "rpgb", "bnkr"],
    category: "rpg",
    description: "Cek saldo Bank RPG Utama (Money, Bank, ATM)",
    usage: ".bank-utama",
    example: ".bank-utama",
    isOwner: false,
    isPremium: false,
    isGroup: false,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

async function handler(m) {
  const store = (global.db ||= { data: { users: {} } })
  store.data ||= { users: {} }
  store.data.users ||= {}
  const user = (store.data.users[m.sender] ||= { money: 0, bank: 0, atm: 0, fullatm: 1000000 })
  const fmt = (n) => (Number(n) || 0).toLocaleString('id-ID')

  const text = [
    `✦「 🏦 *RPG BANK UTAMA* 」`,
    `   ✧ Dompet  : 💰 Rp ${fmt(user.money)}`,
    `   ✧ Bank    : 🏦 Rp ${fmt(user.bank)}`,
    `   ✧ ATM     : 💳 ${Number(user.atm) > 0 ? `Level ${user.atm} ✅` : 'Belum Punya ❌'}`,
    // [Batch D Stage 10] seksi PERINTAH TERKAIT dihapus: .deposit/.withdraw/.buyatm/.bank tidak ada di target.
  ].join('\n')

  await m.reply(text) // [Batch D Stage 10] reply bukan field ctx target
}
module.exports = wrapRichbot(pluginConfig, handler)