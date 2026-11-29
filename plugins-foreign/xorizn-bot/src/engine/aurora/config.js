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
export default config
