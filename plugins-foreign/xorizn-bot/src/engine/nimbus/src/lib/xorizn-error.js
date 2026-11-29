// Shim minimal te() untuk plugin xorizn-bot di wabot-aq (Stage 9 Batch A).
// Aslinya: src/lib/xorizn-error.js mengimpor ../../config.js (rantai config
// xorizn: root config + owners + pulse-owner) hanya untuk membaca
// config.errorTemplate. Template default di-inline di sini; perilaku sama.
function te(prefix, command, pushName) {
    const tpl = `☢ *ᴇʀʀᴏʀ*\n\n> Terjadi kesalahan pada command \`{prefix}{command}\`\n> Silahkan coba lagi nanti, {pushName}\n\n_Jika masalah berlanjut, hubungi owner_`
    return tpl
        .replace(/\{prefix\}/g, prefix || '.')
        .replace(/\{command\}/g, command || '?')
        .replace(/\{pushName\}/g, pushName || 'User')
}

export default te
