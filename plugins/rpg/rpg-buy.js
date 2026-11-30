// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/rpg-buy.js -> plugins/rpg/rpg-buy.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: "buy-utama",
    alias: ["buyutama", "rpgbuy", "buyu", "byt"],
    category: "rpg",
    description: "Fitur RPG buy-utama",
    usage: ".buy-utama",
    example: ".buy-utama",
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { conn, args }) {
// [Batch D Stage 10] global.rpg tidak ada di target (wabot-aq); peta emoticon
// ini disalin dari richbot src/lib/system/elysia-engine.js (emoticon, ~84-99).
const emoticon = (k = '') => {
  k = String(k).toLowerCase()
  const map = {
    level: '\u{1F4CA}', limit: '\u{1F3AB}', health: '\u2764\uFE0F', stamina: '\u26A1', exp: '\u2728',
    money: '\u{1F4B0}', bank: '\u{1F3E6}', potion: '\u{1F9EA}', diamond: '\u{1F48E}', common: '\u{1F4E6}',
    uncommon: '\u{1F6CD}\uFE0F', mythic: '\u{1F381}', legendary: '\u{1F5C3}\uFE0F', superior: '\u{1F4BC}', pet: '\u{1F43E}',
    trash: '\u{1F5D1}\uFE0F', armor: '\u{1F6E1}\uFE0F', sword: '\u2694\uFE0F', pickaxe: '\u26CF\uFE0F', fishingrod: '\u{1F3A3}',
    wood: '\u{1FAB5}', rock: '\u{1FAA8}', string: '\u{1F578}\uFE0F', horse: '\u{1F434}', cat: '\u{1F431}',
    dog: '\u{1F436}', fox: '\u{1F98A}', petfood: '\u{1F356}', iron: '\u26D3\uFE0F', gold: '\u{1FA99}',
    emerald: '\u2747\uFE0F', upgrader: '\u{1F9F0}'
  }
  for (const [key, emo] of Object.entries(map)) {
    if (k.includes(key)) return emo
  }
  return '\u{1F539}'
}

    let user = global.db.data.users[m.sender]
    let e = emoticon

    let item = (args[0] || '').toLowerCase()
    let jumlah = Math.max(1, parseInt(args[1]) || 1)

    let shop = {
      potion: 5000,
      sword: 15000,
      pickaxe: 10000,
      fishingrod: 12000,
      armor: 20000,
      bait: 1000,
      fertilizer: 2500,
      limit: 25000,

      common: 10000,
      uncommon: 25000,
      mythic: 75000,
      legendary: 200000
    }

    if (!(item in shop))
      return conn.sendMessage(m.chat, {
        text: `
*${(global.namebot || 'BOT').toUpperCase()} RPG SHOP* ❀

${e('potion')} Potion : 5000
${e('sword')} Sword : 15000
${e('pickaxe')} Pickaxe : 10000
${e('fishingrod')} Fishing Rod : 12000
${e('armor')} Armor : 20000

🪱 Bait : 1000
🌱 Fertilizer : 2500
🎫 Limit : 25000

📦 Common : 10000
📦 Uncommon : 25000
🎁 Mythic : 75000
🗃️ Legendary : 200000

Gunakan:
.buy nama_item jumlah

Contoh:
.buy potion 2
.buy common 5
.buy mythic 1
`.trim()
      }, { quoted: m })

    const ev = global.economyHooks?.eventshop
    let diskon = ev?.diskonItem?.(item) || 0
    let total = (ev?.hargaDiskon ? ev.hargaDiskon(shop[item], item) : shop[item]) * jumlah

    if (user.money < total)
      return m.reply(`${e('money')} Money kamu tidak cukup!`)

    user.money -= total

    switch (item) {
      case 'limit':
        user.limit = (user.limit || 0) + jumlah
        break

      case 'common':
      case 'uncommon':
      case 'mythic':
      case 'legendary':
        user[item] = (user[item] || 0) + jumlah
        break

      default:
        user[item] = (user[item] || 0) + jumlah
    }

    await conn.sendMessage(m.chat, {
      text: `
❀ *PEMBELIAN BERHASIL* ❀

📦 Item : ${item}
🔢 Jumlah : ${jumlah}
💰 Total : ${total}${diskon ? `\n🏷️ Diskon event : ${diskon}%` : ''}

${e('money')} Sisa Money : ${user.money}
`.trim()
    }, { quoted: m })
  }
module.exports = wrapRichbot(pluginConfig, handler)