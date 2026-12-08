// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/aurora/src/lib/database.js -> lib/xorizn/aurora-database.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim database untuk plugin xorizn-bot (aurora) — Stage 15 Batch E (2026-11-29).
// Menggantikan src/engine/aurora/src/lib/database.js asli (class Database +
// initDatabase sendiri, store terpisah). Shim ini meneruskan getDatabase ke
// shim nimbus (src/engine/nimbus/src/lib/xorizn-database.js) yang memetakan
// API yang sama ke global.db (lowdb target, database.json), supaya data grup
// menyatu dengan bot target (getGroup/setGroup/save).
const { getDatabase } = require('./xorizn-database.js');

module.exports = require('./xorizn-database.js');
module.exports.getDatabase = getDatabase;
