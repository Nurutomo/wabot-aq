// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/pulse/lib/canvas/fun.js -> lib/xorizn/pulse-canvas-fun.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim generateFunCard() untuk keluarga cek* pulse (Stage 10 Batch A).
// Aslinya memakai @napi-rs/canvas + ./font.js untuk menggambar kartu skor.
// @napi-rs/canvas TIDAK terpasang di VPS (tanpa npm install di batch ini),
// jadi kartu gambar tidak bisa dibuat. Seluruh pemanggil sudah punya jalur
// fallback teks (cardBuffer null -> kirim caption teks), jadi shim ini
// sengaja mengembalikan null agar fitur tetap jalan sebagai teks.
// Bila @napi-rs/canvas dipasang suatu hari, ganti file ini dengan fun.js asli.
async function generateFunCard() {
  return null
}

module.exports = { generateFunCard };
module.exports.generateFunCard = generateFunCard;
