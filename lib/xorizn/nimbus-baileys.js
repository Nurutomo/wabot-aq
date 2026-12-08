// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/nimbus/src/lib/baileys.js -> lib/xorizn/nimbus-baileys.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Fase 6 HOLD-key re-run 2026-11-29] Shim src/engine/nimbus/src/lib/baileys.js.
// Upstream: re-export paket Baileys fork xorizn; di target teruskan ke 'baileys' 7.0.0-rc14.
// Dipakai tiktokfoto.js (generateWAMessage, generateWAMessageFromContent, jidNormalizedUser).
const { generateWAMessage } = require('baileys');
const { generateWAMessageFromContent } = require('baileys');
const { jidNormalizedUser } = require('baileys');

module.exports = { generateWAMessage, generateWAMessageFromContent, jidNormalizedUser };
