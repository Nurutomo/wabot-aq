// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/zenith/src/lib/zenith-error.js -> lib/xorizn/zenith-error.js.
// Format sumber: export-other; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// Shim minimal te() untuk tod.js (Stage 10 Batch A).
// Aslinya mengimpor ../../config.js (rantai config zenith) hanya untuk errorTemplate;
// template default di-inline di sini, sama seperti shim xorizn-error.js Stage 9.
function te(prefix, command, pushName) {
    const tpl = `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`{prefix}{command}\`\n> Silahkan coba lagi nanti, {pushName}\n\n_Jika masalah berlanjut, hubungi owner_`
    return tpl
        .replace(/\{prefix\}/g, prefix || '.')
        .replace(/\{command\}/g, command || '?')
        .replace(/\{pushName\}/g, pushName || 'User')
}
// Default berupa objek (bukan fungsi) supaya adapter TIDAK memuat shim ini sebagai plugin semu.

module.exports = { te };
module.exports.te = te;
