// [Stage 16 Batch G 2026-11-29] Shim baru untuk ytpost.js.
// Menggantikan src/lib/baileys-compat.js xorizn-bot (yang mengimpor ulang
// helper Baileys): teruskan ke paket baileys yang sudah terinstall di target.
export { generateWAMessage, generateWAMessageFromContent, jidNormalizedUser } from 'baileys'
