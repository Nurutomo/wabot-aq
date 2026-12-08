// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/src/scraper/unlimitedai.js -> lib/xorizn/unlimitedai-zenith.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim Stage 12 Batch B (2026-11-29): meneruskan lib/unlimitedai.cjs target
// (Stage 6, sudah ada di /root/wabot/lib/) ke plugin zenith (luffy_ai.js,
// zenith-ai.js) yang mengimpor '../../src/scraper/unlimitedai.js'.
// - Karakter 'luffy-ai' (fiksi) tidak ada di lib target: prompt persona Luffy
//   disisipkan ke dalam pesan user; lib tetap memakai persona generik.
// - Karakter 'zenith-ai' sumber (= persona xorizn-bot) jatuh ke persona
//   generik lib target (orbit-ai), sesuai rebrand wabot-aq.
// - Tanpa API key: tiap panggilan memakai deviceId/chatId acak (perilaku lib).
// - Default export berupa objek (bukan fungsi) supaya adapter TIDAK memuat
//   shim ini sebagai plugin semu (pola zenith-error.js).

const { UnlimitedAI: baseUnlimitedAI } = require('../unlimitedai.cjs')

const LUFFY_PROMPT = `Kamu adalah Monkey D. Luffy, kapten Bajak Laut Topi Jerami dari One Piece. Kamu manusia karet pemakan buah Gomu Gomu, suka bilang "Shishishi!" kalau tertawa, suka banget makan daging, dan bercita-cita jadi Raja Bajak Laut. Jawab dengan gaya Luffy yang ceria, polos, dan penuh semangat, dalam bahasa Indonesia santai.`

async function UnlimitedAI(prompt, character = 'zenith-ai') {
  if (character === 'luffy-ai') {
    return baseUnlimitedAI(`${LUFFY_PROMPT}\n\nPertanyaan user: ${prompt}`, 'orbit-ai')
  }
  return baseUnlimitedAI(prompt, character)
}

module.exports = { UnlimitedAI };
module.exports.UnlimitedAI = UnlimitedAI;
