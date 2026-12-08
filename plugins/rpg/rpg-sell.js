// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/rpg-sell.js -> plugins/rpg/rpg-sell.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: "sell-utama",
    alias: ["sellutama", "rpgsell", "sell", "sllt", "rpl"],
    category: "rpg",
    description: "Fitur RPG sell-utama",
    usage: ".sell-utama",
    example: ".sell-utama",
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { args }) {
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
      let jumlah = parseInt(args[1]) || 1

      let harga = {
          trash: 50,

          ikan: 1500,
          lele: 2000,
          nila: 2000,
          bawal: 2500,
          udang: 3000,
          kepiting: 3500,
          paus: 10000,

          ayam: 5000,
          kambing: 8000,
          sapi: 12000,
          babi: 10000,
          banteng: 15000,

          diamond: 9000,
          emerald: 7000
      }

      if (!item) {
          throw `
*${(global.namebot || 'BOT').toUpperCase()} RPG SELL* ❀

📦 Item yang bisa dijual

🗑 Trash
🐟 Ikan / Lele / Nila / Bawal
🦐 Udang
🦀 Kepiting
🐋 Paus

🐓 Ayam
🐐 Kambing
🐄 Sapi
🐖 Babi
🐃 Banteng

💎 Diamond
❇️ Emerald

Contoh:
.sell ikan 5
.sell ayam 2
.sell diamond
`
      }

      if (!(item in harga)) throw `Item tidak bisa dijual`

      // [Batch D Stage 10] guard: undefined < jumlah bernilai false, jadi tanpa guard ini barang yang tidak dimiliki bisa 'dijual' (cetak money).
      if (!Number.isFinite(Number(user[item])) || Number(user[item]) < jumlah) throw `Item tidak cukup`

      let total = harga[item] * jumlah

      user[item] -= jumlah
      user.money += total

      m.reply(`
❀ *BERHASIL MENJUAL* ❀

Item : ${item}
Jumlah : ${jumlah}

${e('money')} +${total}
`.trim())
  }
module.exports = wrapRichbot(pluginConfig, handler)