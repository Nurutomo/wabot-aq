// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/rpg/rpg-buyatm.js -> plugins/rpg/rpg-buyatm.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Adaptasi Stage 10 Batch C (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/lumen/plugins/rpg/rpg-buyatm.js. Dipasang via adapter ESM
// (lib/plugin-compat.js); impor database/level/context/config dipetakan ke
// shim target di plugins-foreign/xorizn-bot/src/engine/*/src/lib/ (+config).
// Patch lokal: hapus m.react tak-terjaga, perbaiki m.reply(teks,{opsi}),
// pangkas alias bentrok, branding xorizn-bot -> wabot-aq.
let handler = async (m, { conn }) => {
  let user = global.db.data.users[m.sender]

  if (user.atm) {
    return conn.reply(
      m.chat,
      '🌸 Kamu sudah memiliki ATM.',
      m
    )
  }

  const harga = 50000

  if (user.money < harga) {
    return conn.reply(
      m.chat,
      `🌸 Uang kamu kurang.\n\n💰 Harga ATM: ${harga}`,
      m
    )
  }

  user.money -= harga
  user.atm = true
  user.bank = 0
  user.fullatm = 1000

  conn.reply(
    m.chat,
    `
🌸 *wabot-aq ATM PURCHASE* ❀

╭──〔 ATM BERHASIL DIBELI 〕──╮
│ 💳 ATM : Aktif
│ 💰 Harga : ${harga}
│ 🏦 Kapasitas : 1000
╰────────────────────╯
`.trim(),
    m
  )
}

handler.help = ['buyatm']
handler.tags = ['rpg']
handler.command = /^buyatm$/i

module.exports = handler;
