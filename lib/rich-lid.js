// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/core/lid.js -> lib/rich-lid.js.
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
// [Stage 11 Batch E] Shim MINIMAL getParticipantJids untuk htpremium.js.
// Aslinya (richbot src/lib/core/lid.js) mengimpor @rexxhayanasi/elaina-baileys
// (TIDAK terinstal di target) + cache LID persisten database/lid-cache.json.
// Shim ini hanya memetakan peserta target (legacyParticipants: { jid, ... })
// ke JID mention — cukup untuk hidetag; TANPA cache/persistensi LID.
function getMentionJid(p) {
  if (!p) return null
  if (typeof p === 'string') return p
  return p.jid || p.id || p.lid || null
}
function getParticipantJids(participants = []) {
  return (participants || []).map(getMentionJid).filter(Boolean)
}

module.exports = { getParticipantJids, getMentionJid }
module.exports.default = { getParticipantJids, getMentionJid }
