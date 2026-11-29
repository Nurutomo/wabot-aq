// Shim database untuk plugin xorizn-bot (aurora) — Stage 15 Batch E (2026-11-29).
// Menggantikan src/engine/aurora/src/lib/database.js asli (class Database +
// initDatabase sendiri, store terpisah). Shim ini meneruskan getDatabase ke
// shim nimbus (src/engine/nimbus/src/lib/xorizn-database.js) yang memetakan
// API yang sama ke global.db (lowdb target, database.json), supaya data grup
// menyatu dengan bot target (getGroup/setGroup/save).
export { getDatabase } from '../../../nimbus/src/lib/xorizn-database.js'
export { default } from '../../../nimbus/src/lib/xorizn-database.js'
