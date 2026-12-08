// [Migrasi RTXZY-MD 2026-11-30] ESM -> CJS (plugins-foreign/RTXZY-MD -> plugins/).
// [Stage 14 Batch B 2026-11-29] Adaptasi ke wabot-aq (lihat implementation-stage14-batchB.md).
// Teks ditulis ulang: harga + metode bayar + nomor author sumber DIBUANG (bukan data target); hanya arahkan ke nomor owner target (config.js). Tanpa harga — ketentuan sewa/premium perlu diisi owner.
let handler = async (m, { conn, command }) => {
    const ownerNumber = (global.owner && global.owner[0]) || ''
    let txt = `*[ Sewa Bot & Premium ]*

Untuk info sewa bot / premium, hubungi owner:
wa.me/${ownerNumber}

_Harga & ketentuan sewa/premium diatur owner — chat owner untuk detailnya._`;

    try {
        await m.reply(txt)
    } catch (error) {
        console.error(error);
    }
};

handler.help = ['sewabot'];
handler.tags = ['main'];
handler.command = /^(sewa|sewabot)$|^swb$/i;

module.exports = handler;
