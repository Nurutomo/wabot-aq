// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/lib/canvas-fun.js -> lib/xorizn/lumen-canvas-fun.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim canvas-fun untuk keluarga cek* lumen (Stage 10 Batch A).
// Aslinya memakai sharp + kyzz-canvas + ./canvas-totalchat.js untuk menggambar kartu.
// sharp (native) dan kyzz-canvas TIDAK terpasang di VPS (tanpa npm install di batch ini),
// jadi kartu gambar tidak bisa dibuat.
//  - generateFunCard(): pemanggil (fun-cekwatak/cekbucin/ceksetia/ceksial) sudah punya
//    fallback teks bila null -> kembalikan null.
//  - renderCekCanvas()/getAvatarBuffer(): pemanggil (fun-cekalim/cekbego/cekharam/cekstres)
//    di-patch di batch ini dengan fallback teks bila canvasBuffer null.
// Bila sharp/kyzz-canvas dipasang suatu hari, ganti file ini dengan canvas-fun.js asli.
async function generateFunCard() {
  return null
}
async function renderCekCanvas() {
  return null
}
async function getAvatarBuffer() {
  return null
}

module.exports = { generateFunCard, renderCekCanvas, getAvatarBuffer };
module.exports.generateFunCard = generateFunCard;
module.exports.renderCekCanvas = renderCekCanvas;
module.exports.getAvatarBuffer = getAvatarBuffer;
