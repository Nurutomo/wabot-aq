// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/plugins/main/order2.js -> plugins/main/order2.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Adaptasi Stage 12 Batch B (2026-11-29) dari xorizn-bot (ISC) untuk wabot-aq
// (Baileys 7 + lowdb target). Sumber: src/engine/zenith/plugins/main/order2.js. Dipasang via adapter ESM
// (lib/plugin-compat.js).
// Patch lokal: kirim ke owner via sock.sendMessage 2-arg {text} mengirim teks
// kosong lewat LegacyClient (buildContent tanpa type) -> diganti sock.reply
// (LegacyClient.reply, teks biasa); branding MEGAMI MD -> wabot-aq.
const orders = {
'3': { name: '3 Day Premium', price: 'Rp. 3.000' },
'7': { name: '7 Day Premium', price: 'Rp. 10.000' },
'30': { name: '30 Day Premium', price: 'Rp. 15.000' },
'60': { name: '60 Day Premium', price: 'Rp. 30.000' },
'90': { name: '90 Day Premium', price: 'Rp. 40.000' },
'365': { name: '365 Day Premium', price: 'Rp. 115.000' },
'G7': { name: '7 Day Join Group', price: 'Rp. 2.000' },
'G30': { name: '30 Day Join Group', price: 'Rp. 5.000' },
'G365': { name: '365 Day Join Group', price: 'Rp. 80.000' }
}

let handler = async (m, { sock, text }) => {
if (!text) {
  return m.reply(
    `🌷 *PREMIUM & SEWA BOT*\n\n` +
    `❏ 3 → 3 Day Premium — Rp. 3.000\n` +
    `❏ 7 → 7 Day Premium — Rp. 10.000\n` +
    `❏ 30 → 30 Day Premium — Rp. 15.000\n` +
    `❏ 60 → 60 Day Premium — Rp. 30.000\n` +
    `❏ 90 → 90 Day Premium — Rp. 40.000\n` +
    `❏ 365 → 365 Day Premium — Rp. 115.000\n\n` +
    `❏ G7 → 7 Day Join Group — Rp. 2.000\n` +
    `❏ G30 → 30 Day Join Group — Rp. 5.000\n` +
    `❏ G365 → 365 Day Join Group — Rp. 80.000\n\n` +
    `Cara order: .sewa2 <kode>\n` +
    `Contoh: .sewa2 30`
  )
}

let code = text.trim().toUpperCase()

if (!orders[code]) {
return m.reply('🌷 Kode paket tidak ditemukan.\n\n❏ Ketik .sewa2 untuk melihat daftar paket.')
}

let paket = orders[code]

let orderMsg = `🌷 Pesanan Baru

❏ Nama : ${m.pushName}
❏ Paket : ${paket.name}
❏ Harga : ${paket.price}
❏ Waktu : ${new Date().toLocaleString('id-ID')}

✨ wabot-aq`

await m.reply(`🌷 Pesanan Berhasil Dibuat

❏ Paket : ${paket.name}
❏ Harga : ${paket.price}

❏ Pesanan telah dikirim ke Owner.
❏ Silakan tunggu konfirmasi ya.

✨ Terima kasih telah memesan.`)

let owner = Array.isArray(global.owner)
? global.owner[0]
: global.owner

owner = owner.toString().replace(/[^0-9]/g, '')

await sock.reply(owner + '@s.whatsapp.net', orderMsg)
}
const pluginConfig = {
  name: 'sewa2',
  alias: ['premium2', 'pr2'],
  category: 'main',
  description: 'Varian paket sewa/premium dari Tensura.',
  usage: '.sewa2 <kode>',
  example: '.sewa2 <kode>',
  isOwner: false,
  isPremium: false,
  isGroup: false,
  isPrivate: false,
  cooldown: 5,
  energi: 1,
  isEnabled: true,
};

module.exports = wrapRichbot(pluginConfig, handler);
