// [Migrasi richbot 2026-11-30] ESM -> CJS; richbot/src/lib/core/error.js -> lib/rich-error.js.
// [Stage 11 Batch E 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage11-batchE.md).
// [Stage 11 Batch E] Shim MINIMAL te() untuk htpremium.js.
// Aslinya mengimpor ../../../config.js richbot (rantai config sumber);
// template default di-inline di sini, sama seperti shim xorizn-error.js.
// Default berupa objek (bukan fungsi) supaya adapter TIDAK memuat shim ini
// sebagai plugin semu; htpremium memakai named import { te }.
function te(prefix, command, pushName) {
    const tpl = `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`{prefix}{command}\`\n> Silahkan coba lagi nanti, {pushName}\n\n_Jika masalah berlanjut, hubungi owner_`
    return tpl
        .replace(/\{prefix\}/g, prefix || '.')
        .replace(/\{command\}/g, command || '?')
        .replace(/\{pushName\}/g, pushName || 'User')
}

module.exports = { te }
module.exports.default = { te }
