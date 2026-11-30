// [Migrasi xorizn 2026-11-30] ESM -> CJS; src/engine/lumen/plugins/sticker/sticker-reaksi.js -> plugins/sticker/sticker-reaksi.js.
// Format sumber: handler.command; wrapper richbot (lib/richbot-wrap.js) bila pluginConfig.
// [Stage 16 Batch B 2026-11-29] plugins-foreign/xorizn-bot/src/engine/lumen/plugins/sticker/sticker-reaksi.js — Port xorizn-bot src/engine/lumen/plugins/sticker/sticker-reaksi.js (ISC).
// Adaptasi target (wabot-aq, Baileys 7 + LegacyClient): template di-fetch dulu jadi Buffer; conn.sendSticker (tidak ada di LegacyClient) -> wa-sticker-formatter + raw sock.
const { createCanvas, loadImage } = require('@napi-rs/canvas');

const { Sticker, StickerTypes } = require('wa-sticker-formatter');
const rawSock = (conn) => (conn && conn.sock) || conn
async function react(conn, m, emoji) {
  try { await rawSock(conn).sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}
async function sendStickerBuf(conn, m, buffer, opts = {}) {
  const sticker = await new Sticker(buffer, { pack: opts.pack || global.packname || 'wabot-aq', author: opts.author || global.author || 'Nurutomo', type: StickerTypes.FULL, quality: 80 }).toBuffer()
  await rawSock(conn).sendMessage(m.chat, { sticker }, { quoted: m })
}
async function ppUrl(conn, jid) {
  try { return await conn.getProfilePicture(jid) } catch { return await rawSock(conn).profilePictureUrl(jid, 'image') }
}

let handler = async (m, { conn, text }) => {
    if (!text) return m.reply('Masukkan namanya, bub! Contoh: .reaksi RIN IMUP');
    
    try {
        const imageUrl = "https://raw.githubusercontent.com/ryyntwx/allimagerin/refs/heads/main/IMG-20260626-WA0295.jpg";
        const tplRes = await fetch(imageUrl)
        if (!tplRes.ok) throw new Error(`Gagal fetch template: ${tplRes.status}`)
        const templateImg = await loadImage(Buffer.from(await tplRes.arrayBuffer()));
        
        const canvas = createCanvas(templateImg.width, templateImg.height);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(templateImg, 0, 0, canvas.width, canvas.height);
        
        ctx.font = 'bold 56px Arial, sans-serif';
        ctx.fillStyle = '#000000'; // Warna hitam
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const teksLengkap = `REAKSI ${text.trim().toUpperCase()}`;
        ctx.fillText(teksLengkap, 251, 80);
        
        const canvasBuffer = canvas.toBuffer('image/png');
        await sendStickerBuf(conn, m, canvasBuffer, { pack: 'RIN', author: 'MD' });

    } catch (e) {
        console.error(e);
        m.reply('Gagal membuat Reaksi.');
    }
};

handler.help = ['reaksi'];
handler.tags = ['sticker'];
handler.command = /^(reaksi)$/i;
handler.register = true;

module.exports = handler;
