// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/plugins/rpg/rpg-inventory.js -> plugins/rpg/rpg-inventory.js. Wrapper richbot: lib/richbot-wrap.js (salinan normalizeRichbotModule).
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
    name: "inventory",
    alias: ["inven", "tas", "nvnt"],
    category: "rpg",
    description: "Fitur RPG inventory",
    usage: ".inventory",
    example: ".inventory",
    isOwner: false,
    isPremium: false,
    isGroup: true,
    isPrivate: false,
    isRegistered: true,
    cooldown: 5,
    energi: 0,
    isEnabled: true
}

  async function handler(m, { conn }) {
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
      // [Batch D Stage 10] skema target tidak punya field richbot (emerald/trash/sword/...)
      // -> nol-kan agar tampilan tidak mencetak "undefined"/NaN; health ditampilkan dari healt.
      for (const k of ['potion', 'diamond', 'emerald', 'trash', 'common', 'uncommon', 'mythic', 'legendary', 'sword', 'pickaxe', 'fishingrod', 'armor', 'banteng', 'harimau', 'gajah', 'kambing', 'panda', 'buaya', 'kerbau', 'sapi', 'monyet', 'babihutan', 'babi', 'ayam', 'ikan', 'lele', 'nila', 'bawal', 'udang', 'paus', 'kepiting', 'ayambakar', 'ayamgoreng', 'oporayam', 'gulaiayam', 'rendang', 'steak', 'babipanggang']) user[k] = Number(user[k]) || 0
      user.health = Number(user.healt) || 0
      user.stamina = Number(user.stamina) || 0
      user.bank = Number(user.bank) || 0
      let totalitem =
      user.potion +
      user.diamond +
      user.emerald +
      user.trash +
      user.common +
      user.uncommon +
      user.mythic +
      user.legendary

      let text = `
*${(global.namebot || 'BOT').toUpperCase()} RPG INVENTORY* ❀

━━━━━━━━━━━━━━
${e('health')} *Health* : ${user.health}
${e('stamina')} *Stamina* : ${user.stamina}
${e('exp')} *Exp* : ${user.exp}

${e('money')} *Money* : ${user.money}
${e('bank')} *Bank* : ${user.bank}

━━━━━━━━━━━━━━
📦 *ITEM STORAGE*

${e('potion')} Potion : ${user.potion}
${e('diamond')} Diamond : ${user.diamond}
${e('emerald')} Emerald : ${user.emerald}
${e('trash')} Trash : ${user.trash}

${e('common')} Common Crate : ${user.common}
${e('uncommon')} Uncommon Crate : ${user.uncommon}
${e('mythic')} Mythic Crate : ${user.mythic}
${e('legendary')} Legendary Crate : ${user.legendary}

━━━━━━━━━━━━━━
⚒️ *TOOLS*

${e('sword')} Sword : ${user.sword}
${e('pickaxe')} Pickaxe : ${user.pickaxe}
${e('fishingrod')} Fishing Rod : ${user.fishingrod}
${e('armor')} Armor : ${user.armor}

━━━━━━━━━━━━━━
🐾 *KANDANG*

🐃 Banteng : ${user.banteng}
🐅 Harimau : ${user.harimau}
🐘 Gajah : ${user.gajah}
🐐 Kambing : ${user.kambing}
🐼 Panda : ${user.panda}
🐊 Buaya : ${user.buaya}
🐃 Kerbau : ${user.kerbau}
🐄 Sapi : ${user.sapi}
🐒 Monyet : ${user.monyet}
🐗 Babi Hutan : ${user.babihutan}
🐖 Babi : ${user.babi}
🐓 Ayam : ${user.ayam}

━━━━━━━━━━━━━━
🐟 *IKAN*

🐟 Ikan : ${user.ikan}
🐟 Lele : ${user.lele}
🐟 Nila : ${user.nila}
🐟 Bawal : ${user.bawal}
🦐 Udang : ${user.udang}
🐋 Paus : ${user.paus}
🦀 Kepiting : ${user.kepiting}

━━━━━━━━━━━━━━
🍖 *MAKANAN*

🍗 Ayam Bakar : ${user.ayambakar}
🍗 Ayam Goreng : ${user.ayamgoreng}
🍲 Opor Ayam : ${user.oporayam}
🍲 Gulai Ayam : ${user.gulaiayam}
🥩 Rendang : ${user.rendang}
🥩 Steak : ${user.steak}
🍖 Babi Panggang : ${user.babipanggang}

━━━━━━━━━━━━━━
📊 *Total Item* : ${totalitem}

✦ ${global.namebot || 'Bot'} RPG System
`.trim()

      await conn.sendMessage(m.chat, {
          text: text
      }, { quoted: m })
  }
module.exports = wrapRichbot(pluginConfig, handler)