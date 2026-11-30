// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/plugins/group/listadmin.js -> plugins/group/listadmin.js.
// Format sumber: pluginConfig; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
const { wrapRichbot } = require('../../lib/richbot-wrap.js')
// Batch B Stage 9 (2026-11-29): adaptasi dari xorizn-bot
// src/plugins/group/listadmin.js (CJS, kontrak { name, command, run }).
// ADAPTASI (lokal, sebelum disalin):
// - Kontrak diubah ke ESM { config, handler } supaya adapter
//   (lib/plugin-compat.js normalizeRichbotModule) mengenalinya.
// - require('../../lib/utils') dihapus; userOf di-inline (1 baris).
// - Alias 'tagadmin' DIBUANG: sudah dipakai Batch D paralel
//   (plugins-foreign/RYO-YAMADA-MD/plugins/group/tagadmin.js, 2026-11-28
//   20:24) — guard adapter akan melewati plugin ini bila alias itu ada.
// - Kirim via m.reply(text, chat, { mentions }) supaya quote + mention
//   lolos LegacyClient.sendMessage (lihat catatan adapter di laporan).
const userOf = (jid) => String(jid || '').split('@')[0].split(':')[0]

const pluginConfig = {
  name: 'listadmin',
  alias: ['admins'],
  category: 'group',
  description: 'Daftar & tag admin grup',
  usage: '.listadmin [teks]',
  example: '.listadmin',
  isOwner: false,
  isPremium: false,
  isGroup: true,
  isPrivate: false,
  isAdmin: false,
  isBotAdmin: false,
  cooldown: 5,
  energi: 0,
  isEnabled: true,
}

async function handler(m, { sock }) {
  const meta = await sock.groupMetadata(m.chat)
  const admins = meta.participants.filter((p) => p.admin)
  const ids = admins.map((p) => p.id)
  const list = admins.map((p, i) => `${i + 1}. @${userOf(p.id)}${p.admin === 'superadmin' ? ' 👑' : ''}`).join('\n')
  const text = m.text || ''
  await m.reply(`*ADMIN ${meta.subject}*${text ? `\n${text}` : ''}\n\n${list}`, m.chat, { mentions: ids })
}

module.exports = wrapRichbot(pluginConfig, handler);
