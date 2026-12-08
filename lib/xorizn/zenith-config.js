// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/config.js -> lib/xorizn/zenith-config.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim config minimal untuk plugin xorizn-bot (engine zenith) — Stage 12 Batch B
// (2026-11-29). Salinan shim src/engine/nimbus/config.js (Stage 10 Batch C)
// yang sudah ada: menggantikan src/engine/zenith/config.js asli, yang menarik
// rantai config sumber (root config + lib/owners + API key + tautan saluran
// sumber). Dipakai tqto2.js (hanya membaca config.bot?.name). Nilai aman:
// tidak ada nomor owner, tidak ada API key, tidak ada tautan saluran, prefix '.'.
const config = {
  bot: { name: 'wabot-aq', developer: 'Azaelve', number: '', version: '3.4' },
  owner: { name: 'Azaelve', number: [] },
  mode: 'public',
  command: { prefix: '.' },
  energi: { enabled: true, default: 25, premium: 99999999, owner: -1 },
  limits: { default: 99999, premium: 99999999 },
  registration: { enabled: false, rewards: { koin: 30000, energi: 300, exp: 300000 } },
  features: { antiCall: false, blockIfCall: false, autoTyping: true, autoRead: true, logMessage: true, dailyLimitReset: true, smartTriggers: false },
  welcome: { defaultEnabled: false },
  goodbye: { defaultEnabled: false },
  ui: { menuVariant: 1, allmenuVariant: 2, replyVariant: 1 },
  payment: {},
  donasi: {},
  store: { payment: [] },
  pterodactyl: { ownerPanels: [], sellers: [] },
  errorTemplate: '☢ Kayaknya command `{prefix}{command}` lagi ada kendala\nSilahkan coba lagi nanti, {pushName}\n\n_Jika masalah berlanjut, silahkan hubungi owner bot_',
  messages: {
    wait: '🕕 *Proses...* Mohon tunggu sebentar ya.',
    success: '✅ *Berhasil!* Permintaan kamu sudah selesai.',
    error: '❌ *Error!* Ada masalah pada sistem, coba lagi nanti.',
    ownerOnly: '*Akses Ditolak!* Fitur ini khusus untuk Owner bot.',
    premiumOnly: '💎 *Premium Only!* Fitur ini khusus member Premium.',
    groupOnly: '👥 *Group Only!* Fitur ini hanya bisa digunakan di dalam grup.',
    privateOnly: '🔒 *Private Only!* Fitur ini hanya bisa digunakan di chat pribadi bot.',
    adminOnly: '🛡️ *Admin Only!* Kamu harus jadi Admin grup untuk pakai fitur ini.',
    botAdminOnly: '🤖 *Bot Bukan Admin!* Jadikan bot sebagai Admin grup dulu biar bisa kerja.',
    cooldown: '🕕 *Tunggu Dulu!* Kamu masih dalam cooldown. Tunggu %time% detik lagi ya.',
    energiExceeded: '⚡ *Energi Habis!* Energi kamu sudah habis.',
    limitDeducted: '🔋 Limit kau berkurang sebanyak {amount}. Sisa limit: {sisa}',
    banned: '🚫 *Kamu Dibanned!* Kamu tidak bisa menggunakan bot ini.',
  },
  sticker: { packname: 'wabot-aq', author: 'wabot-aq' },
  saluran: { id: '', name: 'wabot-aq', link: '' },
  info: { website: '' },
  assets: {},
}
config.isOwner = () => false
config.isPremium = () => false
config.isPartner = () => false
config.isBanned = () => false
config.isSelf = () => false

module.exports = config;
