// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/lib/baileys-compat.js -> lib/xorizn/baileys-compat.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch G 2026-11-29] Shim baru untuk ytpost.js.
// Menggantikan src/lib/baileys-compat.js xorizn-bot (yang mengimpor ulang
// helper Baileys): teruskan ke paket baileys yang sudah terinstall di target.
const { generateWAMessage } = require('baileys');
const { generateWAMessageFromContent } = require('baileys');
const { jidNormalizedUser } = require('baileys');

module.exports = { generateWAMessage, generateWAMessageFromContent, jidNormalizedUser };
