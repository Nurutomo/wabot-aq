// Shim Stage 12 Batch C: re-export UnlimitedAI dari lib bersama target
// (lib/unlimitedai.cjs, Stage 6) supaya impor relatif sumber
// `../../src/scraper/unlimitedai.js` (dari orbit/plugins/ai/) tetap
// ter-resolve tanpa menduplikasi klien. Tanpa API key (deviceId/chatId acak
// per panggilan, seperti lib aslinya). Deploy file ini DULU sebelum
// orbit-ai.js (pelajaran Stage 6 §5: watcher bisa me-require plugin
// sebelum lib-nya tiba).
import pkg from '../../../../../../../lib/unlimitedai.cjs'

export const UnlimitedAI = pkg.UnlimitedAI
