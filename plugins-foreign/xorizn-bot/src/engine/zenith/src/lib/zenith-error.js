// Shim minimal te() untuk tod.js (Stage 10 Batch A).
// Aslinya mengimpor ../../config.js (rantai config zenith) hanya untuk errorTemplate;
// template default di-inline di sini, sama seperti shim xorizn-error.js Stage 9.
export function te(prefix, command, pushName) {
    const tpl = `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`{prefix}{command}\`\n> Silahkan coba lagi nanti, {pushName}\n\n_Jika masalah berlanjut, hubungi owner_`
    return tpl
        .replace(/\{prefix\}/g, prefix || '.')
        .replace(/\{command\}/g, command || '?')
        .replace(/\{pushName\}/g, pushName || 'User')
}
// Default berupa objek (bukan fungsi) supaya adapter TIDAK memuat shim ini sebagai plugin semu.
export default { te }
