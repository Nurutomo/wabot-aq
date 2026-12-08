// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/orbit/src/scraper/unlimitedai.js -> lib/xorizn/unlimitedai-orbit.js.
// Format sumber: lib/other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim Stage 12 Batch C: re-export UnlimitedAI dari lib bersama target
// (lib/unlimitedai.cjs, Stage 6) supaya impor relatif sumber
// `../../src/scraper/unlimitedai.js` (dari orbit/plugins/ai/) tetap
// ter-resolve tanpa menduplikasi klien. Tanpa API key (deviceId/chatId acak
// per panggilan, seperti lib aslinya). Deploy file ini DULU sebelum
// orbit-ai.js (pelajaran Stage 6 §5: watcher bisa me-require plugin
// sebelum lib-nya tiba).
const pkg = require('../unlimitedai.cjs');

const UnlimitedAI = pkg.UnlimitedAI

module.exports = { UnlimitedAI };
