// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/aurora/config.js -> lib/xorizn/aurora-config.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim config minimal untuk plugin xorizn-bot (aurora) — Stage 15 Batch E (2026-11-29).
// Menggantikan src/engine/aurora/config.js asli (rantai config sumber berisi
// nomor owner, API key, dan tautan saluran sumber). Shim ini hanya menyediakan
// field yang benar-benar dibaca plugin batch ini:
// - cidukdelmsg.js: config.messages.ownerOnly
// Nilai aman: tidak ada nomor owner, tidak ada API key, tidak ada tautan saluran.
const config = {
  bot: { name: 'wabot-aq', developer: 'Azaelve', number: '', version: '3.4' },
  owner: { name: 'Azaelve', number: [] },
  mode: 'public',
  command: { prefix: '.' },
  messages: {
    ownerOnly: '*Akses Ditolak!* Fitur ini khusus untuk Owner bot.',
  },
  saluran: { id: '', name: 'wabot-aq', link: '' },
}

module.exports = config;
